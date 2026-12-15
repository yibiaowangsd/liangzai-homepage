import { sha256Bytes } from './browser-compat.js';

export const MAX_MESSAGE = 65536;
export const MAX_CASE = 160 * 1024;
export const IMPLEMENTATION = 'PQMagic@b9ea5ce134966b8f90d637bab97178a92ae130f3';
const FORMAT = 'ml-dsa-replay/v1';
const lengths = { '44': [1312, 2420], '65': [1952, 3309], '87': [2592, 4627] };
const keys = ['schema', 'algorithm', 'mode', 'contextHex', 'implementation', 'publicKeyHex', 'messageHex', 'signatureHex', 'expectedValid'];

export const toHex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
export function summarize(bytes) {
  return `${bytes.length} B · ${toHex(sha256Bytes(bytes))}`;
}

function fromHex(value, label, size) {
  if (typeof value !== 'string' || value.length % 2 || /[^a-f0-9]/i.test(value)) {
    throw new Error(`${label}必须由完整的 HEX 字节组成。`);
  }
  if (size !== undefined && value.length !== size * 2) throw new Error(`${label}应为 ${size} 字节。`);
  if (value.length > MAX_MESSAGE * 2) throw new Error('消息不能超过 64 KiB。');
  return Uint8Array.from(value.match(/../g) || [], pair => parseInt(pair, 16));
}

export function messageBytes(text, format) {
  if (format === 'hex') return fromHex(text.replace(/\s/g, ''), '消息');
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > MAX_MESSAGE) throw new Error('消息不能超过 64 KiB。');
  return bytes;
}

// Never serialize a form, URL or worker response. Build the case from public fields only.
export function exportCase({ variant, publicKey, message, signature, expectedValid }) {
  const json = JSON.stringify({
    schema: FORMAT, algorithm: 'ML-DSA-' + variant, mode: 'pure', contextHex: '',
    implementation: IMPLEMENTATION, publicKeyHex: toHex(publicKey),
    messageHex: toHex(message), signatureHex: toHex(signature), expectedValid,
  }, null, 2);
  importCase(json, variant);
  return json;
}

export function importCase(text, selectedVariant) {
  if (typeof text !== 'string' || text.length > MAX_CASE) throw new Error('用例不得超过 160 KiB。');
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('无法解析 JSON 用例。'); }
  // v1 is flat. Count field declarations too, so repeated fields cannot silently override a value.
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
    Object.keys(data).length !== keys.length || keys.some(key => !Object.hasOwn(data, key)) ||
    text.match(/"\s*:/g)?.length !== keys.length) {
    throw new Error('字段不匹配。只接受本站的公开验签用例，禁止附加私钥或其他字段。');
  }
  if (data.schema !== FORMAT || data.mode !== 'pure' || data.contextHex !== '' ||
    typeof data.expectedValid !== 'boolean' || typeof data.implementation !== 'string' ||
    !/^PQMagic@[0-9a-f]{40}$/.test(data.implementation)) {
    throw new Error('请使用普通消息、空上下文的 ML-DSA 公开验签用例。');
  }
  const variant = /^ML-DSA-(44|65|87)$/.exec(data.algorithm)?.[1];
  if (!variant || typeof data.algorithm !== 'string') throw new Error('用例中的算法不受支持。');
  if (selectedVariant !== variant) throw new Error(`请先切换到 ML-DSA-${variant} 再导入此用例。`);
  const [pk, sig] = lengths[variant];
  return {
    variant, implementation: data.implementation, expectedValid: data.expectedValid,
    publicKey: fromHex(data.publicKeyHex, '公钥', pk),
    signature: fromHex(data.signatureHex, '签名', sig), message: fromHex(data.messageHex, '消息'),
  };
}
