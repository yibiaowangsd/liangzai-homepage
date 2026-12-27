const $ = selector => document.querySelector(selector);
const fields = {
  'kem-public': 'pk', 'kem-private': 'sk', 'kem-alice-public': 'pk', 'kem-cipher': 'out', 'kem-bob-cipher': 'out',
  'sig-public': 'pk', 'sig-private': 'sk', 'signature': 'out', 'sig-verifier-public': 'pk', 'verify-signature': 'out',
};
const routes = {
  'kem-route-pk': ['kem-public', 'kem-alice-public'],
  'kem-route-ct': ['kem-cipher', 'kem-bob-cipher'],
  'sig-route-pk': ['sig-public', 'sig-verifier-public'],
  'sig-route-bundle': ['signature', 'verify-signature'],
};
const receipts = new Map();
const timers = new Map();
const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
const value = id => $('#' + id).value.trim();
const messageValue = id => $('#' + id).value;
const short = text => text.length > 42 ? text.slice(0, 22) + ' … ' + text.slice(-12) : text;
const steps = {
  kem: ['准备密钥', '发布公钥', '封装', '返回密文', '解封装'],
  sig: ['准备密钥', '发布公钥', '签名', '发送签名', '验签'],
};
let visibleKind = '';

export function resetTransfers() {
  receipts.clear();
  for (const [id, timer] of timers) { clearTimeout(timer); $('#' + id)?.classList.remove('sending'); }
  timers.clear();
  document.querySelectorAll('.material.incoming').forEach(item => item.classList.remove('incoming'));
  document.querySelectorAll('.packet-details').forEach(item => { item.open = false; });
}

export function animateTransfer(id, targets) {
  const [source, destination] = routes[id];
  receipts.set(id, {
    source: value(source), destination: value(destination),
    message: id === 'sig-route-bundle' ? messageValue('sign-message') : null,
  });
  const route = $('#' + id);
  clearTimeout(timers.get(id));
  route.classList.remove('sending');
  void route.offsetWidth;
  route.classList.add('sending');
  targets.forEach(target => $('#material-' + target)?.classList.add('incoming'));
  timers.set(id, setTimeout(() => {
    route.classList.remove('sending');
    targets.forEach(target => $('#material-' + target)?.classList.remove('incoming'));
    timers.delete(id);
  }, 1100));
}

function measure(raw) {
  const compact = raw.trim().replace(/\b0x/gi, '').replace(/[\s:,]/g, '');
  if (/^[a-f\d]+$/i.test(compact) && compact.length % 2 === 0) return compact.length / 2;
  try {
    const b64 = raw.replace(/\s/g, '');
    return atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '=')).length;
  } catch { return null; }
}

function drawRoute(id, materials, state) {
  const route = $('#' + id), [source, destination] = routes[id];
  const bytes = materials[source], receipt = receipts.get(id);
  const bundle = id === 'sig-route-bundle';
  const received = !!bytes && receipt?.source === value(source) && receipt?.destination === value(destination)
    && (!bundle || (receipt.message === messageValue('sign-message') && receipt.message === messageValue('verify-message') && state.messageFormat('sign') === state.messageFormat('verify')));
  const modified = !!bytes && receipt?.source === value(source) && !received;
  route.dataset.state = received ? 'delivered' : modified ? 'modified' : bytes ? 'ready' : 'empty';
  route.querySelector('.route-state').textContent = received ? '已送达' : modified ? '接收端已改' : bytes ? '待发送' : '等待生成';
  const message = bundle ? messageValue('sign-message') : '';
  const binary = bundle && state.messageFormat('sign') === 'hex';
  const messageBytes = bundle && bytes ? state.readMessage('sign').length : 0;
  route.querySelector('.packet-size').textContent = bytes ? (bytes.length + (bundle ? messageBytes : 0)) + ' B' : '';
  route.querySelector('.packet-preview').classList.toggle('hidden', !bytes);
  route.querySelector('.packet-details').classList.toggle('hidden', !bytes);
  const normalized = bytes ? hex(bytes) : '';
  route.querySelector('.packet-preview').textContent = bytes
    ? bundle ? 'm: ' + (message ? short(message) : '〈空消息〉') + '\nσ: ' + short(normalized) : short(normalized)
    : bundle ? '等待消息与签名' : '等待数据';
  route.querySelector('.packet-data').textContent = bytes
    ? bundle ? '消息 · ' + (binary ? 'HEX' : 'UTF-8') + ' · ' + messageBytes + ' B\n' + message + '\n\n签名 · HEX · ' + bytes.length + ' B\n' + normalized
      : 'HEX · ' + bytes.length + ' B\n\n' + normalized
    : '尚无数据';
  route.querySelector('.send-button').disabled = state.busy || !state.ready || !bytes;
}

export function renderDialogue(state) {
  const materials = {};
  for (const [id, sizeKey] of Object.entries(fields)) {
    const input = $('#' + id), expected = state.sizes?.[sizeKey];
    if (!input) continue;
    const raw = input.value.trim();
    const variable = state.ngccSig && sizeKey === 'out' && (id === 'signature' || id === 'verify-signature');
    if (raw && expected) {
      try { materials[id] = state.decode(raw, variable ? { min: 1, max: expected } : expected, '输入'); }
      catch { /* Guidance does not block editing. */ }
    }
    const bytes = materials[id], count = bytes?.length ?? (raw ? measure(raw) : null);
    $('#size-' + id).textContent = expected ? (raw ? (count ?? '?') + ' / ' : '') + (variable ? '≤ ' : '') + expected + ' B' : '— B';
    $('#material-' + id).classList.toggle('has-data', !!bytes);
    const invalid = Boolean(raw && expected && !bytes);
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    $('#material-' + id).classList.toggle('invalid', invalid);
    if (invalid) $('#size-' + id).textContent = (count == null ? '格式有误 · ' : '长度有误 · ') + $('#size-' + id).textContent;
  }
  Object.keys(routes).forEach(id => drawRoute(id, materials, state));
  const has = id => !!materials[id];
  const messageOK = side => {
    const field = $('#' + side + '-message');
    try {
      state.readMessage(side);
      field.removeAttribute('aria-invalid');
      field.setCustomValidity('');
      return true;
    } catch (error) {
      field.setAttribute('aria-invalid', 'true');
      field.setCustomValidity(error.message);
      return false;
    }
  };
  const canSign = messageOK('sign'), canVerify = messageOK('verify');
  const prerequisites = {
    'kem-encapsulate': has('kem-alice-public'), 'kem-decapsulate': has('kem-private') && has('kem-bob-cipher'),
    'sign-button': canSign && has('sig-private'), 'verify-button': canVerify && has('sig-verifier-public') && has('verify-signature'),
  };
  for (const [id, available] of Object.entries(prerequisites)) $('#' + id).disabled = state.busy || !state.ready || !available;
  const passed = state.outcome === 'pass', failed = state.outcome === 'fail';
  $('#guide').dataset.result = state.outcome || '';
  let stage;
  if (state.kem) {
    stage = passed ? 5 : has('kem-bob-cipher') ? 4 : has('kem-cipher') ? 3 : has('kem-alice-public') ? 2 : has('kem-public') ? 1 : 0;
  } else {
    stage = passed ? 5 : has('sig-public') && !has('sig-verifier-public') ? 1
      : has('verify-signature') ? 4 : has('signature') ? 3 : has('sig-private') || has('sig-public') ? 2
        : has('sig-verifier-public') || messageValue('verify-message') ? 4 : 0;
  }
  const kind = state.kem ? 'kem' : 'sig';
  if (visibleKind !== kind) {
    $('#step-list').replaceChildren(...steps[kind].map((label, index) => {
      const li = document.createElement('li'), dot = document.createElement('span'), text = document.createElement('span');
      dot.className = 'step-dot'; dot.textContent = String(index + 1).padStart(2, '0');
      text.textContent = label; li.append(dot, text); return li;
    }));
    visibleKind = kind;
  }
  // Imported material can skip earlier actions. Don't mark unperformed steps as done.
  const completed = state.kem
    ? [has('kem-public') && has('kem-private'), has('kem-alice-public'), has('kem-cipher'), has('kem-bob-cipher'), passed]
    : [has('sig-public') && has('sig-private'), has('sig-verifier-public'), has('signature'), has('verify-signature'), passed];
  Array.from($('#step-list').children).forEach((li, index) => {
    li.classList.toggle('current', index === stage);
    li.classList.toggle('complete', completed[index] && index < stage);
    if (index === stage) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    li.querySelector('.step-dot').textContent = completed[index] && index < stage ? '✓' : String(index + 1).padStart(2, '0');
  });
  const guidance = state.kem ? [
    ['准备 Bob 的密钥', '生成测试密钥对，或在 Bob 端粘贴或导入测试公钥和私钥。'],
    ['把公钥发给 Alice', '点击传输区的“发送公钥”。只有公钥会到达另一端。'],
    ['Alice 可以开始封装', '确认收到的公钥，生成密文和 Alice 的本地共享密钥。'],
    ['把密文送回 Bob', '点击第二条通道的“发送密文”。共享密钥保留在 Alice 端。'],
    [has('kem-private') ? '轮到 Bob 解封装' : '补入 Bob 的本地私钥', has('kem-private') ? '使用本地私钥处理收到的密文，再逐字节比较双方结果。' : '密文已经就绪；粘贴或导入配套私钥后，即可解封装。'],
    ['双方已建立相同的共享密钥', `两端的 ${state.sizes?.ss ?? 32} 字节完全一致。公钥 ${state.sizes?.pk} B，密文 ${state.sizes?.out} B。共享密钥留在各自本地。`],
  ] : [
    ['准备 Alice 的密钥', '生成测试密钥对，或在 Alice 端粘贴或导入测试密钥。'],
    ['让 Bob 收到公钥', '点击传输区的“发送公钥”，为另一端验签做好准备。'],
    ['Alice 可以签署消息', '填写待签名消息，再使用 Alice 的本地私钥生成签名。'],
    ['把原文和签名一起发送', '点击“发送消息与签名”，把对应的数据放入 Bob 的收件区。'],
    ['轮到 Bob 验证', '核对收到的公钥、消息和签名；也可以修改原文，观察结果变化。'],
    ['Bob 已验证这份签名', `签名 ${materials['verify-signature']?.length} B，与收到的公钥和消息匹配。修改 Bob 收到的消息后可以再次验签。`],
  ];
  let [title, detail] = guidance[stage];
  if (failed) {
    title = state.kem ? '双方的共享密钥不一致' : '这份签名未通过验证';
    detail = state.kem ? '检查私钥与密文是否配套，并确认双方使用相同的算法、参数和哈希。' : '检查公钥、消息与签名的对应关系；修改原文也会使验签失败。';
  } else if (state.outcome === 'partial') {
    title = 'Bob 已完成解封装';
    detail = '本地共享密钥已生成；当前没有 Alice 的封装结果，暂时无法比较。';
  }
  $('#guide-number').textContent = passed ? '✓' : String(Math.min(stage + 1, 5)).padStart(2, '0');
  $('#guide-title').textContent = title;
  $('#guide-detail').textContent = detail;
  const activeActor = state.kem ? stage === 2 || stage === 3 ? 'kem-alice' : 'kem-bob' : stage < 4 ? 'sig-alice' : 'sig-bob';
  for (const id of ['kem-bob', 'kem-alice', 'sig-alice', 'sig-bob']) {
    const current = id === activeActor || (state.kem && passed && id.startsWith('kem-'));
    $('#' + id).classList.toggle('is-active', current);
    $('#' + id + '-status').textContent = current ? state.busy ? '正在计算' : passed ? '已完成' : '当前步骤' : '等待对方';
  }
  // Only clear the active flow. A hash or KEX operation owns its own buttons.
  document.querySelectorAll('.dialogue .is-next').forEach(button => button.classList.remove('is-next'));
  const guide = $('#guide-action');
  let target = $('#manual-result');
  let label = '查看结果与耗时';
  if (!passed) {
    const next = state.kem ? ['kem-generate', 'kem-send-public', 'kem-encapsulate', 'kem-send-cipher', 'kem-decapsulate']
      : ['sig-generate', 'sig-send-public', 'sign-button', 'sig-send-result', 'verify-button'];
    target = $('#' + next[stage]);
    label = target.textContent.trim();
    if (state.outcome) {
      target = $('#manual-result');
      label = '查看本次结果';
    } else if (stage === 4 && target.disabled && !state.busy && state.ready) {
      const missing = state.kem ? 'kem-private' : has('sig-verifier-public') ? 'verify-signature' : 'sig-verifier-public';
      target = $('#' + missing);
      label = state.kem ? '补入私钥' : has('sig-verifier-public') ? '补入签名' : '补入公钥';
      $('#guide-title').textContent = '还需' + label;
      $('#guide-detail').textContent = '请在对应输入框粘贴或导入配套的测试数据。';
    }
    const invalid = document.querySelector(state.kem ? '#kem-flow [aria-invalid=true]' : '#sig-flow [aria-invalid=true]');
    if (invalid) {
      target = invalid;
      label = '检查输入';
      $('#guide-title').textContent = '有一项输入需要修正';
      $('#guide-detail').textContent = invalid.validationMessage || '请核对标红的字节数，使用 HEX 或 Base64 格式。';
    } else if (!state.kem && stage === 2 && !has('sig-private')) {
      target = $('#sig-private');
      label = '补入私钥';
      $('#guide-title').textContent = '还需 Alice 的私钥';
      $('#guide-detail').textContent = '请导入配套的测试私钥以签名，或在 Bob 的收件区直接验签。';
    } else if (stage === 0 && state.kem && value('kem-private')) {
      target = $('#kem-public');
      label = '补入公钥';
      $('#guide-title').textContent = 'Bob 已有私钥';
      $('#guide-detail').textContent = '请补入配套公钥，或直接在收件区导入密文。';
    }
  }
  if (target.matches('button:enabled')) target.classList.add('is-next');
  guide.dataset.target = target.id;
  guide.textContent = state.busy ? '计算中…' : label;
  guide.disabled = !state.ready || !state.sizes || (!state.busy && Boolean(target.disabled));
  guide.setAttribute('aria-disabled', String(state.busy || guide.disabled));
  for (const id of ['kem-bob-secret', 'kem-alice-secret']) {
    const sharedSize = state.sizes?.ss ?? 32;
    const present = new RegExp(`^[a-f0-9]{${sharedSize * 2}}$`, 'i').test($('#' + id).textContent.trim());
    $('#box-' + id).classList.toggle('has-secret', present);
    $('#box-' + id).classList.toggle('matched', present && passed && state.kem);
    $('#box-' + id).classList.toggle('mismatched', present && failed && state.kem);
    $('#state-' + id).textContent = !present ? `尚未建立 · ${sharedSize} B` : passed && state.kem
      ? `已对齐 · ${sharedSize} / ${sharedSize} 字节一致` : failed && state.kem ? '对照失败 · 共享密钥不同' : '已建立 · 等待对照';
  }
  const verdict = $('#signature-verdict');
  verdict.classList.toggle('pass', !state.kem && passed);
  verdict.classList.toggle('fail', !state.kem && failed);
  $('#signature-verdict-title').textContent = !state.kem && passed ? '签名有效' : !state.kem && failed ? '签名无效' : '等待验证';
  $('#signature-verdict-detail').textContent = !state.kem && passed ? '公钥、消息与签名匹配。' : !state.kem && failed ? '原文、签名或公钥不匹配。' : '公钥、消息和签名就绪后，即可核对。';
  for (const [id, sizeKey] of Object.entries(fields)) {
    if (sizeKey === 'sk') materials[id]?.fill(0);
  }
}
