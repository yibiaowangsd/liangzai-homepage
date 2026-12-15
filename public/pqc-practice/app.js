import { exportCase, importCase, messageBytes, summarize, IMPLEMENTATION, MAX_CASE, MAX_MESSAGE } from './lab-replay.js';
import { readSelection, experimentLink, searchKey } from './lab-selection.js';
import { renderDialogue, animateTransfer, resetTransfers } from './dialogue.js?v=20261002-usability-20261215-replay';
import { copyText, missingBrowserFeatures } from './browser-compat.js';
import { ngccModule } from './ngcc-runtime.js';
import { candidateModule, setCandidateProvider, showCandidateWork, stopCandidateWork } from './candidate-workbench.js';
const $ = selector => document.querySelector(selector);
const VARIANTS = {
  mlkem: ['512', '768', '1024'],
  mldsa: ['44', '65', '87'],
  slhdsa: ['128f', '128s', '192f', '192s', '256f', '256s'],
};
const HASHES = { mlkem: ['shake'], mldsa: ['shake'], slhdsa: ['sha2', 'shake'] };
const DEFAULT_HASH = { mlkem: 'shake', mldsa: 'shake', slhdsa: 'sha2' };
const DEFAULT_VARIANT = { mlkem: '768', mldsa: '65', slhdsa: '128f' };
const NAMES = { mlkem: 'ML-KEM', mldsa: 'ML-DSA', slhdsa: 'SLH-DSA' };
const CATEGORIES = { kem: '密钥封装 · 41 项', sig: '数字签名 · 34 项', kex: '密钥交换 · 9 项', hash: '哈希算法 · 35 项' };
const REPORT_SEVERITY = { Critical: '严重', High: '高', Medium: '中', Low: '低', Info: '提示' };
const REPORT_STATUS = { Confirmed: '已确认', Probable: '缺陷已确认，攻击待推导', Lead: '线索待验证', 'Proof gap': '证明不足，非攻击', Withdrawn: '已撤回' };
const REPORT_SCOPE = { implementation: '实现', design: '设计', 'side-channel': '侧信道', evaluation: '评估' };
const FIPS = { mlkem: ['FIPS 203', 'https://csrc.nist.gov/pubs/fips/203/final'],
  mldsa: ['FIPS 204', 'https://csrc.nist.gov/pubs/fips/204/final'],
  slhdsa: ['FIPS 205', 'https://csrc.nist.gov/pubs/fips/205/final'] };
const FACTS = {
  PublicKeyBytes: '公钥', SecretKeyBytes: '私钥', CiphertextBytes: '密文', SharedSecretBytes: '共享密钥',
  SignatureBytes: '签名', Passes: '交互轮数', InitiatorStateBytes: '发起方状态',
  ResponderStateBytes: '响应方状态', TotalMessageBytes: '总消息', DigestBits: '摘要位数', DigestBytes: '摘要长度',
};
const FIELD_SIZES = {
  'kem-public': 'pk', 'kem-private': 'sk', 'kem-alice-public': 'pk', 'kem-cipher': 'out', 'kem-bob-cipher': 'out',
  'sig-public': 'pk', 'sig-private': 'sk', 'signature': 'out', 'sig-verifier-public': 'pk', 'verify-signature': 'out',
};
const isNgcc = () => $('#library').value === 'ngcc';
const selectedCandidate = () => catalog?.find(item => item.id === $('#family').value);
setCandidateProvider(selectedCandidate);
const isRunnable = () => !isNgcc() || !!ngccModule($('#family').value, $('#variant').value);
const isKem = () => isNgcc() ? selectedCandidate()?.type === 'kem' : $('#family').value === 'mlkem';
const name = () => isNgcc() ? `${selectedCandidate()?.name} / ${selectedCandidate()?.parameters[Number($('#variant').value)]?.name}`
  : $('#family').value === 'slhdsa' ? `SLH-DSA-${$('#hash').value.toUpperCase()}-${$('#variant').value.toUpperCase()}`
    : `${NAMES[$('#family').value]}-${$('#variant').value.toUpperCase()}`;
const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
const equal = (a, b) => a.length === b.length && a.every((value, index) => value === b[index]);
const elapsed = value => value == null ? '—' : `${value.toFixed(2)} ms`;
let worker, ready = false, busy = false, active = null, serial = 0, resetSerial = 0, sizes = null;
let catalog = null, catalogPromise = null, reportIndex = null, nistFamily = 'mlkem';
let aliceSecret = null, keyTime = null, actionTime = null;
let flowOutcome = null;
let completedCase = null;
let jumpToReplay = location.hash === '#replay';
const isMlDsa = () => !isNgcc() && $('#family').value === 'mldsa';
const messageFormat = side => isMlDsa() ? $(`#${side}-format`).value : 'text';
const readMessage = side => messageBytes($(`#${side}-message`).value, messageFormat(side));
function clearReplay() {
  completedCase = null;
  $('#replay-export').disabled = true;
  $('#replay-status').textContent = '';
  delete $('#replay-status').dataset.state;
  $('#replay-details').hidden = true;
  for (const item of document.querySelectorAll('#replay-details dd')) item.textContent = '';
}
function replayNote(text, state) {
  $('#replay-status').textContent = text;
  $('#replay-status').dataset.state = state;
}
function recordVerification(inputs, valid, previous) {
  completedCase = exportCase({ variant: $('#variant').value, ...inputs, expectedValid: valid });
  $('#replay-public').textContent = summarize(inputs.publicKey);
  $('#replay-message').textContent = summarize(inputs.message);
  $('#replay-signature').textContent = summarize(inputs.signature);
  $('#replay-version').textContent = previous && previous.implementation !== IMPLEMENTATION
    ? `用例 ${previous.implementation} · 当前 ${IMPLEMENTATION}` : IMPLEMENTATION;
  $('#replay-details').hidden = false;
  const verdict = value => value ? '通过' : '失败';
  if (previous) {
    const matched = valid === previous.expectedValid;
    replayNote(`重放${matched ? '符合预期' : '与预期不符'} · 预期验签${verdict(previous.expectedValid)}，实测验签${verdict(valid)}。`, matched ? 'match' : 'error');
  } else {
    replayNote(`本次验签${verdict(valid)}，可导出为预期${verdict(valid)}的用例。`, valid ? 'match' : 'error');
  }
}

let expandedLibrary = 'nist';

function renderSidebar() {
  const selectedLibrary = $('#library').value;
  const selectedFamily = $('#family').value;
  const query = searchKey($('#sidebar-search').value);
  const root = $('#library-list');
  const previousScroll = query ? 0 : root.scrollTop;
  const runnableOnly = $('#runnable-only').checked;
  const nistChoice = id => ({
    id, name: NAMES[id], ready: true, keywords: [FIPS[id][0], ...VARIANTS[id].map(v => NAMES[id] + v)],
  });
  const libraries = [
    { id: 'nist', label: 'NIST 标准算法', count: '3 种算法', groups: [
      ['kem', '密钥封装 · FIPS 203', ['mlkem'].map(nistChoice)],
      ['sig', '数字签名 · FIPS 204 / 205', ['mldsa', 'slhdsa'].map(nistChoice)],
    ] },
    { id: 'ngcc', label: '2026 国内征集', count: '119 个候选', groups: catalog
      ? Object.entries(CATEGORIES).map(([type, title]) => [type, title,
        catalog.filter(candidate => candidate.type === type).map(candidate => ({
          id: candidate.id, name: candidate.name, keywords: candidate.parameters.map(p => p.label),
          ready: candidate.parameters.some((_, index) =>
            ngccModule(candidate.id, index) || candidateModule(candidate, index)),
        }))]) : [] },
  ];
  root.replaceChildren(...libraries.map(library => {
    const section = document.createElement('section');
    section.className = 'library-section';
    const head = document.createElement('button');
    head.type = 'button'; head.className = 'library-pick';
    head.dataset.selectLibrary = library.id;
    head.disabled = busy;
    head.setAttribute('aria-expanded', String(expandedLibrary === library.id));
    if (selectedLibrary === library.id) head.setAttribute('aria-current', 'true');
    const label = document.createElement('strong'), count = document.createElement('small');
    label.textContent = library.label; count.textContent = library.count;
    head.append(label, count);
    head.addEventListener('click', async () => {
      if (busy) return;
      const switching = $('#library').value !== library.id;
      expandedLibrary = switching || expandedLibrary !== library.id ? library.id : null;
      if (switching) {
        $('#sidebar-search').value = '';
        root.scrollTop = 0;
        $('#library').value = library.id;
        await switchLibrary();
      } else renderSidebar();
    });
    section.append(head);
    if (expandedLibrary !== library.id) return section;
    const content = document.createElement('div');
    content.className = 'library-choices';
    if (library.id === 'ngcc' && !catalog) {
      const loading = document.createElement('p');
      loading.className = 'sidebar-empty'; loading.textContent = '正在读取征集目录…';
      content.append(loading);
    }
    let visible = 0;
    for (const [, title, algorithms] of library.groups) {
      const matches = algorithms.filter(algorithm =>
        (!runnableOnly || algorithm.ready) &&
        [algorithm.name, algorithm.id, title.split(' · ')[0], ...algorithm.keywords].some(text => searchKey(text).includes(query)));
      if (!matches.length) continue;
      visible += matches.length;
      const group = document.createElement('details');
      group.className = 'algorithm-category';
      group.open = library.id === 'nist' || Boolean(query) || (selectedLibrary === library.id &&
        matches.some(algorithm => algorithm.id === selectedFamily));
      const summary = document.createElement('summary');
      summary.textContent = title.split(' · ')[0];
      const count = document.createElement('small');
      count.textContent = `${matches.length}`;
      summary.append(count); group.append(summary);
      for (const algorithm of matches) {
        const choice = document.createElement('button');
        choice.type = 'button'; choice.className = 'algorithm-choice';
        choice.dataset.selectFamily = algorithm.id;
        choice.disabled = busy;
        if (selectedLibrary === library.id && selectedFamily === algorithm.id)
          choice.setAttribute('aria-current', 'true');
        const name = document.createElement('span'), state = document.createElement('small');
        name.textContent = algorithm.name;
        state.textContent = library.id === 'nist' ? FIPS[algorithm.id][0]
          : `${algorithm.id} · ${algorithm.ready ? '可运行' : '仅资料'}`;
        choice.append(name, state);
        choice.addEventListener('click', () => {
          if (busy) return;
          if ($('#family').value !== algorithm.id) {
            $('#family').value = algorithm.id;
            $('#family').dispatchEvent(new Event('change'));
          }
          if (window.matchMedia('(max-width: 900px)').matches) {
            setSidebarCollapsed(true);
            $('#flow-title').focus({ preventScroll: true });
            $('#flow-title').scrollIntoView({ block: 'start' });
            return;
          }
          root.querySelector('[aria-current="true"][data-select-family]')?.focus({ preventScroll: true });
        });
        group.append(choice);
      }
      content.append(group);
    }
    if (!visible && (catalog || library.id === 'nist')) {
      const empty = document.createElement('p');
      empty.className = 'sidebar-empty'; empty.textContent = '当前算法库中没有匹配项，请调整筛选或切换算法库。';
      content.append(empty);
    }
    section.append(content);
    return section;
  }));
  root.scrollTop = previousScroll;
  document.querySelectorAll('[data-library-shortcut]').forEach(button => {
    button.disabled = busy;
    button.classList.toggle('is-selected', selectedLibrary === button.dataset.libraryShortcut);
  });
}

function setSidebarCollapsed(collapsed, focusSearch = false) {
  $('#practice-layout').classList.toggle('is-collapsed', collapsed);
  $('#sidebar-toggle').setAttribute('aria-expanded', String(!collapsed));
  $('#sidebar-toggle').setAttribute('aria-label', collapsed ? '展开算法栏' : '收起算法栏');
  $('#sidebar-toggle').firstElementChild.textContent = collapsed ? '›' : '‹';
  if (!collapsed && focusSearch) $('#sidebar-search').focus({ preventScroll: true });
}

// Start mobile sessions at the workspace; an explicit toggle always wins after load.
if (window.matchMedia('(max-width: 900px)').matches) setSidebarCollapsed(true);
$('#sidebar-search').addEventListener('input', renderSidebar);
$('#runnable-only').addEventListener('change', renderSidebar);
$('#sidebar-toggle').addEventListener('click', () => {
  setSidebarCollapsed(!$('#practice-layout').classList.contains('is-collapsed'), true);
});
document.querySelectorAll('[data-library-shortcut]').forEach(button => button.addEventListener('click', async () => {
  if (busy) return;
  setSidebarCollapsed(false);
  const library = button.dataset.libraryShortcut;
  expandedLibrary = library;
  if ($('#library').value !== library) {
    $('#sidebar-search').value = '';
    $('#library-list').scrollTop = 0;
    $('#library').value = library;
    await switchLibrary();
  } else renderSidebar();
}));

function refresh() {
  const local = isMlDsa() && !!sizes && ready;
  $('#replay').hidden = !local;
  if (local && jumpToReplay) {
    jumpToReplay = false;
    $('#replay').scrollIntoView({ block: 'start' });
  }
  $('#replay-export').disabled = busy || !local || !completedCase;
  $('#replay-import').disabled = busy || !local;
  for (const controls of document.querySelectorAll('.binary-controls')) controls.hidden = !local;
  for (const button of document.querySelectorAll('.binary-controls button')) button.disabled = busy || !local;
  renderDialogue({ kem: isKem(), sizes, busy, ready: ready && isRunnable(), messageFormat, readMessage,
    ngccSig: isNgcc() && !isKem(), outcome: flowOutcome, decode: decodeInput });
}
function status(value, kind = '') { $('#message').textContent = value; $('#message').className = `message ${kind}`; refresh(); }
function runtime(value, kind = '') { $('#runtime').className = `runtime ${kind}`; $('#runtime').lastElementChild.textContent = value; }
function setBusy(value) {
  busy = value;
  document.querySelectorAll('[data-work]').forEach(control => { control.disabled = value || !ready || !sizes || !isRunnable(); });
  document.querySelectorAll('select, [data-field], [data-import], [data-copy], .message-input').forEach(control => { control.disabled = value; });
  $('#clear-all').disabled = value;
  document.querySelectorAll('.library-sidebar [data-select-library], .library-sidebar [data-select-family], .library-sidebar [data-library-shortcut]')
    .forEach(control => { control.disabled = value; });
  refresh();
}
function request(type, payload = {}) {
  if (!isRunnable() || !ready || busy || active) throw new Error('当前配置没有可运行的浏览器实现，或任务仍在执行');
  const requestId = ++serial;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (active?.requestId !== requestId) return;
      active = null;
      worker?.terminate(); ready = false;
      reject(new Error('该参考实现运行超过 45 秒，已停止；正在重新加载工作线程'));
      startWorker();
    }, 45000);
    active = { requestId, resolve, reject, timer };
    try { worker.postMessage({ type, requestId, library: $('#library').value,
      family: $('#family').value, variant: $('#variant').value, hash: $('#hash').value, ...payload }); }
    catch (error) { clearTimeout(timer); active = null; reject(error); }
  });
}
function startWorker() {
  try {
    worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.type === 'ready') {
        ready = true;
        if (isRunnable()) { runtime(isNgcc() ? '征集实现 · 本地运行' : '本地运行', 'ready'); configureVariant(); }
      } else if (data.type === 'error' && !ready && !active) {
        runtime('加载失败', 'error'); status(data.message, 'error');
      } else if ((data.type === 'result' || data.type === 'error') && data.requestId === active?.requestId) {
        const pending = active;
        active = null;
        clearTimeout(pending.timer);
        if (data.type === 'error') pending.reject(new Error(data.message));
        else pending.resolve(data.result);
      }
    };
    worker.onerror = event => {
      ready = false;
      const pending = active; active = null;
      clearTimeout(pending?.timer);
      pending?.reject(new Error(event.message || '工作线程失败'));
      runtime('WASM 加载失败', 'error');
      status(event.message || 'WASM 工作线程失败', 'error');
      setBusy(false);
    };
    worker.postMessage({ type: 'init' });
  } catch (error) { runtime('浏览器环境不可用', 'error'); status(error.message, 'error'); }
}
function decodeInput(input, expected, label) {
  const raw = input.trim();
  if (!raw) throw new Error(`${label}为空`);
  if (/-----BEGIN\s/i.test(raw)) throw new Error(`${label}需为原始字节，不支持 PEM / DER`);
  const compact = raw.replace(/\b0x/gi, '').replace(/[\s:,]/g, '');
  const candidates = [];
  if (/^[\da-f]+$/i.test(compact) && compact.length % 2 === 0) candidates.push(Uint8Array.from(compact.match(/../g), pair => parseInt(pair, 16)));
  const base64 = raw.replace(/\s/g, '');
  if (/^[A-Za-z\d+/]*={0,2}$/.test(base64) && base64.length % 4 !== 1) {
    try { candidates.push(Uint8Array.from(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')), char => char.charCodeAt(0))); }
    catch { /* Not Base64. */ }
  }
  const match = candidates.find(bytes => typeof expected === 'number' ? bytes.length === expected
    : bytes.length >= expected.min && bytes.length <= expected.max);
  if (match) return match;
  if (candidates.length) throw new Error(`${label}长度应为 ${typeof expected === 'number' ? expected : `${expected.min} 至 ${expected.max}`} 字节，当前为 ${candidates.map(bytes => bytes.length).join(' 或 ')} 字节`);
  throw new Error(`${label}格式无效：请使用 HEX 或 Base64`);
}
function expectedSize(id) {
  const size = sizes[FIELD_SIZES[id]];
  return isNgcc() && !isKem() && (id === 'signature' || id === 'verify-signature')
    ? { min: 1, max: size } : size;
}
function read(id) {
  const input = $(`#${id}`);
  try {
    const bytes = decodeInput(input.value, expectedSize(id), input.labels?.[0]?.textContent || '输入');
    input.removeAttribute('aria-invalid');
    return bytes;
  } catch (error) { input.setAttribute('aria-invalid', 'true'); input.focus(); throw error; }
}
function write(id, bytes) { $(`#${id}`).value = hex(bytes); $(`#${id}`).removeAttribute('aria-invalid'); }
function result(label = '等待双方操作') {
  flowOutcome = null;
  clearReplay();
  // A verdict only applies to the exact inputs used in that calculation.
  // Every reset/edit clears both the result card and the live status above it.
  $('#message').textContent = label;
  $('#message').className = 'message';
  $('#manual-result').classList.remove('pass', 'fail');
  $('#manual-summary').textContent = label;
  $('#fact-one').textContent = '待检查'; $('#fact-one').className = '';
  $('#fact-two').textContent = '待比较'; $('#fact-two').className = '';
  $('#fact-time').textContent = '—';
  refresh();
}
function resetKem() {
  aliceSecret?.fill(0); aliceSecret = null; actionTime = null;
  $('#kem-cipher').value = ''; $('#kem-alice-secret').textContent = '等待封装';
  $('#kem-bob-cipher').value = '';
  $('#kem-bob-secret').textContent = '等待解封装'; result();
}
function resetSig() { $('#verify-format').value = 'text'; actionTime = null; $('#signature').value = ''; $('#verify-signature').value = ''; $('#verify-message').value = ''; result(); }
function resetFields({ blankMessage = false } = {}) {
  resetSerial++;
  $('#sign-format').value = 'text';
  $('#link-feedback').textContent = '';
  resetTransfers();
  document.querySelectorAll('[data-field]').forEach(input => { input.value = ''; input.removeAttribute('aria-invalid'); });
  document.querySelectorAll('[data-import]').forEach(input => { input.value = ''; });
  $('#sign-message').value = blankMessage ? '' : '这是一条测试消息。'; $('#verify-message').value = '';
  keyTime = null; resetKem(); resetSig();
}
function showSizes() {
  for (const [id, key] of Object.entries(FIELD_SIZES)) $(`#size-${id}`).textContent = `${sizes[key]} B`;
  $('#kem-flow').classList.toggle('hidden', !isKem());
  $('#sig-flow').classList.toggle('hidden', isKem());
  $('#flow-title').textContent = isKem() ? '密钥封装' : '签名验证';
  $('#fact-one-label').textContent = isKem() ? (isNgcc() ? '密钥配套情况' : '公私钥对应关系') : '签名状态';
  $('#fact-two-label').textContent = isKem() ? '共享密钥逐字节比较' : '签名验证结果';
}
async function configureVariant() {
  updateAtlasLink();
  if (!isRunnable() || !ready) return;
  sizes = null; resetFields();
  try {
    const pending = request('describe');
    setBusy(true);
    const description = await pending;
    sizes = description.sizes;
    showSizes();
    status(isNgcc() ? '已载入征集参考实现；请使用与此参数实例配套的密钥。'
      : '请使用与当前算法、参数和哈希配套的密钥。');
  } catch (error) { status(error.message, 'error'); }
  finally { setBusy(false); }
}
async function operation(type, payload, onSuccess) {
  if (!isRunnable() || !ready || busy || !sizes) return;
  try {
    if (type === 'decapsulate' || type === 'verify') result('正在核对本次输入…');
    const pending = request(type, payload);
    setBusy(true);
    status(`正在执行 ${name()} ${({ generate: '密钥生成', encapsulate: '封装', decapsulate: '解封装', sign: '签名', verify: '验签' })[type]}…`);
    onSuccess(await pending);
  } catch (error) { status(error.message, 'error'); }
  finally { setBusy(false); }
}
function attempt(callback) { try { callback(); } catch (error) { status(error.message, 'error'); } }

function configureVariants(preferDefault = false) {
  const family = $('#family').value;
  const variants = VARIANTS[family];
  const previous = $('#variant').value;
  const selected = !preferDefault && variants.includes(previous) ? previous : DEFAULT_VARIANT[family];
  $('#variant').replaceChildren(...variants.map(variant => {
    const option = new Option(`${NAMES[family]}-${variant.toUpperCase()}`, variant);
    option.selected = variant === selected;
    return option;
  }));
}
async function loadCatalog() {
  if (!catalogPromise) catalogPromise = fetch('./ngcc-catalog.json').then(async response => {
    if (!response.ok) throw new Error(`无法载入候选目录（HTTP ${response.status}）`);
    const data = await response.json();
    if (!Array.isArray(data.candidates) || data.candidates.length !== 119) throw new Error('征集目录数据不完整');
    return data.candidates;
  }).catch(error => { catalogPromise = null; throw error; });
  catalog = await catalogPromise;
  if (!reportIndex) {
    try {
      const response = await fetch('./ngcc-reports-zh.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const index = await response.json();
      if (index.findings?.length !== 166 || index.active_findings !== 164 || index.findings.some(item => !item.title || !item.summary || !item.source_url)) throw new Error('报告快照数据不完整');
      reportIndex = index;
    } catch { reportIndex = { unavailable: true }; }
  }
}
function configureCatalogParameters(variant = '') {
  const candidate = catalog.find(item => item.id === $('#family').value);
  const available = index => ngccModule(candidate.id, index) || candidateModule(candidate, index);
  $('#variant').replaceChildren(...candidate.parameters.map((item, index) =>
    new Option(`${item.label} · ${available(index) ? '可运行' : '仅资料'}`, String(index))));
  // Prefer a working parameter on first visit. Explicit links may point to
  // documentation-only instances, which must remain individually accessible.
  const preferred = candidate.parameters.findIndex((_, index) => String(index) === variant);
  const firstReady = candidate.parameters.findIndex((_, index) => available(index));
  $('#variant').selectedIndex = preferred >= 0 ? preferred : Math.max(0, firstReady);
}
function showReports(candidate) {
  const topic = ['kem-01', 'sign-01'].includes(candidate.id) ? 'aigis-plus' : candidate.id === 'kem-38' ? 'uvw-kem' : '';
  showTopicLink(topic, true);
  const list = $('#report-list');
  const reports = reportIndex?.findings?.filter(item => item.candidateId === candidate.id) || [];
  $('#report-title').textContent = `${candidate.name} · 中文安全报告摘要`;
  $('#report-index-link').href = reports.length ? `https://ngcc.dev/reports/${candidate.id}.html` : 'https://ngcc.dev/reports/index.html';
  $('#report-index-link').textContent = '查看 ngcc.dev 报告原文';
  $('#report-intro').textContent = reportIndex?.unavailable
    ? '报告目录暂时无法读取，请访问原站核对最新信息。浏览器功能验证不构成安全认证。'
    : `下方为 ngcc.dev 原报告的中文摘要（非全文翻译），核对日期 ${reportIndex.reviewed_utc}；原站更新 ${reportIndex.source_updated_utc} UTC。发现针对报告注明的提交版本，不等于本站二进制复测结论。点击每项标题可查看作者署名、完整论证和复现步骤。`;
  if (reportIndex?.unavailable) {
    list.replaceChildren(document.createElement('p'));
    list.firstChild.className = 'report-empty';
    list.firstChild.textContent = '可前往报告原站查看全部候选。';
    return;
  }
  if (!reports.length) {
    const empty = document.createElement('p');
    empty.className = 'report-empty';
    empty.textContent = '该报告源目前未列出此候选的主动发现；这不表示通过安全评估。可从上方查看报告索引与源码审查。';
    list.replaceChildren(empty);
    return;
  }
  const ul = document.createElement('ul'); ul.className = 'report-items';
  for (const finding of reports) {
    const li = document.createElement('li'), id = document.createElement('b'), link = document.createElement('a');
    id.textContent = finding.id;
    link.textContent = finding.title;
    link.href = finding.source_url;
    link.target = '_blank'; link.rel = 'noopener noreferrer';
    const note = document.createElement('span'); note.className = 'report-note';
    note.textContent = `${REPORT_SEVERITY[finding.severity]} · ${REPORT_STATUS[finding.status]} · ${REPORT_SCOPE[finding.scope]} · 更新 ${finding.updated}`;
    li.append(id, link, note);
    const detail = document.createElement('p');
    detail.className = 'report-detail';detail.textContent = finding.summary;li.append(detail);
    if (finding.status === 'Withdrawn') li.classList.add('report-withdrawn');
    ul.append(li);
  }
  list.replaceChildren(ul);
}
function updateAtlasLink() {
  const link = $('#atlas-link');
  const audit = $('#audit-link');
  const family = $('#family').value;
  if (isNgcc()) {
    link.href = '/pqc-arsenal';
    link.textContent = '算法图鉴';
    audit.href = selectedCandidate() ? './audit.html?algorithm=' + family : './audit.html';
    return;
  }
  audit.href = './audit.html';
  const params = new URLSearchParams({ algorithm: NAMES[family].toLowerCase(), variant: $('#variant').value });
  if (family === 'slhdsa') params.set('hash', $('#hash').value);
  link.href = '/pqc-arsenal?' + params + '#weapons';
  link.textContent = `${NAMES[family]} 原理`;
}
function showNistReports() {
  showTopicLink({ mlkem: 'ml-kem', mldsa: 'ml-dsa', slhdsa: 'slh-dsa' }[$('#family').value], false);
  const [label, url] = FIPS[$('#family').value];
  $('#report-panel').classList.remove('hidden');
  $('#report-title').textContent = '标准与实现评估';
  $('#report-index-link').href = url;
  $('#report-index-link').textContent = `查看 NIST ${label}`;
  $('#report-intro').textContent = '本站使用 PQMagic 源码构建的 WASM 模块。该模块未获得 FIPS 认证，暂无独立安全评估报告。';
  const link = document.createElement('a');
  link.href = 'https://github.com/pqcrypto-cn/PQMagic'; link.target = '_blank'; link.rel = 'noopener noreferrer';
  link.textContent = '查看 PQMagic 源码';
  $('#report-list').replaceChildren(link);
}
function showCatalog() {
  const candidate = catalog?.find(item => item.id === $('#family').value);
  const parameter = candidate?.parameters[Number($('#variant').value)];
  if (!candidate || !parameter) return;
  updateAtlasLink();
  $('#copy-experiment').disabled = false;
  sizes = null; resetFields();
  const special = candidate.type === 'kex' || candidate.type === 'hash';
  const runnable = special ? Boolean(candidateModule(candidate, Number($('#variant').value))) : isRunnable();
  $('#flow-title').textContent = candidate.type === 'hash' ? '哈希计算'
    : candidate.type === 'kex' ? '密钥交换' : candidate.type === 'sig' ? '签名验证' : '密钥封装';
  $('#catalog-name').textContent = candidate.name;
  $('#catalog-id').textContent = candidate.id;
  $('#catalog-type').textContent = CATEGORIES[candidate.type].split(' · ')[0];
  $('#catalog-notice').textContent = runnable
    ? '此参数已从提交源码编译为 WASM，可在浏览器运行。功能验证不构成安全认证。'
    : '此参数暂不支持在线运行。可查阅参数、团队信息、源码及安全报告。';
  $('#catalog-facts').replaceChildren(...Object.entries(parameter.sizes).map(([key, value]) => {
    const box = document.createElement('div'), label = document.createElement('dt'), size = document.createElement('dd');
    label.textContent = FACTS[key];
    size.textContent = `${value.toLocaleString('zh-CN')} ${key === 'Passes' ? '轮' : key === 'DigestBits' ? 'bit' : 'B'}`;
    box.append(label, size); return box;
  }));
  $('#catalog-team').textContent = candidate.team.join('、');
  $('#catalog-path').textContent = parameter.source;
  $('#catalog-official').href = candidate.page;
  $('#catalog-archive').href = candidate.archive;
  $('#report-panel').classList.remove('hidden');
  showReports(candidate);
  showCandidateWork(candidate, Number($('#variant').value));
  $('.journey').classList.toggle('hidden', !runnable || special);
  $('#manual-result').classList.toggle('hidden', !runnable || special);
  $('#clear-all').classList.toggle('hidden', !runnable || special);
  $('#kem-flow').classList.add('hidden');
  $('#sig-flow').classList.add('hidden');
  runtime(runnable ? '征集实现 · 本地运行' : '候选资料 · 未接入验证', runnable ? 'ready' : '');
  status(runnable ? `${candidate.name} / ${parameter.label}：正在载入 WASM…`
    : `${candidate.name} / ${parameter.label}：可查阅参数；暂无可运行的浏览器实现。`);
  setBusy(false);
  if (runnable && !special) configureVariant();
  else if (runnable) status(`${candidate.name} / ${parameter.label}：已接入，可在下方本地运行。`);
}
async function switchLibrary(selection = {}) {
  sizes = null; resetFields(); stopCandidateWork();
  const directory = isNgcc();
  $('#copy-experiment').disabled = directory;
  $('#catalog-detail').classList.toggle('hidden', !directory);
  $('#report-panel').classList.add('hidden');
  $('#candidate-workbench').classList.add('hidden');
  $('#hash-field').classList.toggle('hidden', directory);
  $('#clear-all').classList.toggle('hidden', directory);
  for (const selector of ['.journey', '#kem-flow', '#sig-flow', '#manual-result']) {
    $(selector).classList.toggle('hidden', directory);
  }
  if (directory) {
    $('#family').replaceChildren(new Option('正在加载征集目录…', ''));
    updateAtlasLink();
    $('#variant').replaceChildren();
    runtime('候选资料 · 加载中');
    status('正在加载 2026 年征集算法与参数…');
    renderSidebar();
    try {
      if (!catalog) await loadCatalog();
      if (!isNgcc()) return;
      $('#family').replaceChildren(...Object.entries(CATEGORIES).map(([type, title]) => {
        const group = document.createElement('optgroup'); group.label = title;
        group.append(...catalog.filter(item => item.type === type).map(item => new Option(
          `${item.parameters.some((_, index) => ngccModule(item.id, index) || candidateModule(item, index)) ? '● ' : ''}${item.name} (${item.id})`, item.id)));
        return group;
      }));
      if (catalog.some(candidate => candidate.id === selection.family)) $('#family').value = selection.family;
      configureCatalogParameters(selection.variant);
      showCatalog();
      renderSidebar();
    } catch (error) { status(error.message, 'error'); runtime('候选目录加载失败', 'error'); }
  } else {
    $('#family').replaceChildren(...[
      ['密钥封装', ['mlkem']], ['数字签名', ['mldsa', 'slhdsa']],
    ].map(([label, names]) => {
      const group = document.createElement('optgroup'); group.label = label;
      group.append(...names.map(value => new Option(NAMES[value], value)));
      return group;
    }));
    $('#family').value = nistFamily;
    $('#family').dispatchEvent(new Event('change'));
    runtime(ready ? '本地运行' : '正在加载…', ready ? 'ready' : '');
  }
}
$('#library').addEventListener('change', switchLibrary);
$('#family').addEventListener('change', () => {
  if (isNgcc()) { configureCatalogParameters(); showCatalog(); renderSidebar(); return; }
  const family = $('#family').value;
  nistFamily = family;
  $('#hash-field').classList.toggle('hidden', family !== 'slhdsa');
  $('#hash').replaceChildren(...HASHES[family].map(hash => {
    const option = new Option(hash === 'sha2' ? 'SHA2' : 'SHAKE', hash);
    option.selected = hash === DEFAULT_HASH[family];
    return option;
  }));
  configureVariants(true);
  configureVariant();
  showNistReports();
  renderSidebar();
});
$('#hash').addEventListener('change', () => { if (!isNgcc()) { configureVariants(); configureVariant(); } });
$('#variant').addEventListener('change', () => isNgcc() ? showCatalog() : configureVariant());
$('#clear-all').addEventListener('click', () => {
  if (busy || !isRunnable()) return;
  resetFields({ blankMessage: true });
  status('已清空所有输入与结果；算法库、算法和参数集保持当前选择。', 'success');
});
document.querySelectorAll('[data-field]').forEach(input => input.addEventListener('input', () => {
  input.removeAttribute('aria-invalid');
  if (input.id === 'kem-public') { keyTime = null; $('#kem-alice-public').value = ''; resetKem(); }
  else if (input.id === 'kem-alice-public') resetKem();
  else if (input.id === 'kem-private' || input.id === 'kem-bob-cipher') { keyTime = input.id === 'kem-private' ? null : keyTime; $('#kem-bob-secret').textContent = '等待解封装'; result(); }
  else if (input.id === 'sig-private') { keyTime = null; resetSig(); }
  else if (input.id === 'sig-public') { keyTime = null; $('#sig-verifier-public').value = ''; result(); }
  else if (input.id === 'sig-verifier-public' || input.id === 'verify-signature') result();
  else if (input.id.endsWith('-private') || input.id.endsWith('-public')) keyTime = null;
  refresh();
}));
$('#sign-message').addEventListener('input', resetSig);
$('#verify-message').addEventListener('input', () => result());

for (const [button, prefix] of [['kem-generate', 'kem'], ['sig-generate', 'sig']]) {
  $(`#${button}`).addEventListener('click', () => operation('generate', {}, generated => {
    resetTransfers();
    write(`${prefix}-public`, generated.publicKey); write(`${prefix}-private`, generated.privateKey);
    generated.privateKey.fill(0); keyTime = generated.ms;
    if (prefix === 'kem') {
      $('#kem-alice-public').value = ''; $('#kem-bob-cipher').value = ''; resetKem();
    } else {
      $('#sig-verifier-public').value = ''; $('#verify-signature').value = ''; resetSig();
    }
    status(`${name()} 密钥对已生成。`, 'success');
  }));
}
for (const [button, from, to, clear] of [
  ['kem-send-public', 'kem-public', 'kem-alice-public', resetKem],
  ['kem-send-cipher', 'kem-cipher', 'kem-bob-cipher', () => { $('#kem-bob-secret').textContent = '等待解封装'; result(); }],
  ['sig-send-public', 'sig-public', 'sig-verifier-public', () => result()],
]) {
  $(`#${button}`).addEventListener('click', () => attempt(() => {
    write(to, read(from)); clear();
    const route = { 'kem-send-public': 'kem-route-pk', 'kem-send-cipher': 'kem-route-ct', 'sig-send-public': 'sig-route-pk' }[button];
    animateTransfer(route, [to]);
    status(button === 'kem-send-cipher' ? 'Alice 的密文已送达 Bob。' : '公钥已送达另一端，私钥仍留在本地。', 'success');
  }));
}
$('#sig-send-result').addEventListener('click', () => attempt(() => {
  write('verify-signature', read('signature'));
  $('#verify-format').value = messageFormat('sign');
  $('#verify-message').value = $('#sign-message').value;
  result(); animateTransfer('sig-route-bundle', ['verify-signature']); status('消息与签名已送达 Bob。', 'success');
}));

$('#kem-encapsulate').addEventListener('click', () => attempt(() => {
  const publicKey = read('kem-alice-public');
  operation('encapsulate', { publicKey }, output => {
    resetKem(); write('kem-cipher', output.ciphertext);
    aliceSecret = output.sharedSecret; actionTime = output.ms;
    $('#kem-alice-secret').textContent = hex(aliceSecret);
    status('Alice 已生成密文与本地共享密钥。', 'success');
  });
}));
$('#kem-decapsulate').addEventListener('click', () => attempt(() => {
  const privateKey = read('kem-private'), ciphertext = read('kem-bob-cipher');
  const publicKey = $('#kem-alice-public').value.trim() ? read('kem-alice-public') : null;
  operation('decapsulate', { privateKey, ciphertext, publicKey }, output => {
    $('#kem-bob-secret').textContent = hex(output.sharedSecret);
    $('#fact-one').textContent = isNgcc() ? '未单独检查' : output.pairMatches === null
      ? '未提供甲方公钥' : output.pairMatches ? '关联一致' : '关联不一致';
    $('#fact-one').className = output.pairMatches === false ? 'bad' : output.pairMatches ? 'good' : '';
    if (aliceSecret) {
      const matches = equal(aliceSecret, output.sharedSecret);
      flowOutcome = matches ? 'pass' : 'fail';
      $('#manual-result').classList.remove('pass', 'fail');
      $('#manual-result').classList.add(matches ? 'pass' : 'fail');
      $('#manual-summary').textContent = matches ? '验证通过 · 双方得到相同的共享密钥' : '验证失败 · 双方共享密钥不同';
      $('#fact-two').textContent = matches ? `${sizes.ss} / ${sizes.ss} 字节一致` : '密钥不同';
      $('#fact-two').className = matches ? 'good' : 'bad';
      status($('#manual-summary').textContent, matches ? 'success' : 'error');
    } else {
      flowOutcome = 'partial';
      $('#manual-summary').textContent = 'Bob 已得到共享密钥，等待 Alice 的结果用于比较';
      $('#fact-two').textContent = '缺少甲方结果';
      status($('#manual-summary').textContent);
    }
    $('#fact-time').textContent = `生成 ${elapsed(keyTime)} · 封装 ${elapsed(actionTime)} · 解封装 ${elapsed(output.ms)}`;
    output.sharedSecret.fill(0);
  });
}));
$('#sign-button').addEventListener('click', () => attempt(() => {
  const message = readMessage('sign');
  const privateKey = read('sig-private');
  operation('sign', { privateKey, message }, output => {
    resetSig(); write('signature', output.signature); actionTime = output.ms;
    $('#fact-one').textContent = '已生成'; $('#fact-one').className = 'good';
    $('#manual-summary').textContent = '签名已生成，等待验证方验签';
    $('#fact-time').textContent = `生成 ${elapsed(keyTime)} · 签名 ${elapsed(output.ms)}`;
    status('签名已生成。将公钥、消息和签名交给验证方。', 'success');
  });
}));
function verifySignature(previous) {
  const publicKey = read('sig-verifier-public');
  const signature = read('verify-signature');
  const message = readMessage('verify');
  const inputs = { publicKey, signature, message };
  return operation('verify', inputs, output => {
    flowOutcome = output.valid ? 'pass' : 'fail';
    $('#manual-result').classList.remove('pass', 'fail');
    $('#manual-result').classList.add(output.valid ? 'pass' : 'fail');
    $('#manual-summary').textContent = output.valid ? '验证通过 · 签名与公钥、消息匹配' : '验证失败 · 签名与公钥或消息不匹配';
    if (isMlDsa()) recordVerification(inputs, output.valid, previous);
    $('#fact-one').textContent = previous ? 'JSON 重放' : $('#signature').value ? '本页或外部签名' : '外部签名';
    $('#fact-two').textContent = output.valid ? '有效' : '无效';
    $('#fact-two').className = output.valid ? 'good' : 'bad';
    $('#fact-time').textContent = previous ? `验签 ${elapsed(output.ms)}` : `生成 ${elapsed(keyTime)} · 签名 ${elapsed(actionTime)} · 验签 ${elapsed(output.ms)}`;
    status($('#manual-summary').textContent, output.valid ? 'success' : 'error');
  });
}
$('#verify-button').addEventListener('click', () => attempt(() => verifySignature()));

for (const side of ['sign', 'verify']) {
  const input = $(`#${side}-message`);
  const format = $(`#${side}-format`);
  const fileInput = $(`#${side}-file`);
  format.addEventListener('change', () => {
    input.value = '';
    input.dispatchEvent(new Event('input'));
    input.focus();
  });
  $(`#${side}-binary`).addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file || busy || !isMlDsa()) return;
    result('正在读取消息…');
    setBusy(true);
    try {
      if (file.size > MAX_MESSAGE) throw new Error('消息不能超过 64 KiB。');
      const bytes = new Uint8Array(await file.arrayBuffer());
      format.value = 'hex';
      input.value = hex(bytes);
      input.dispatchEvent(new Event('input'));
      status(`已读取 ${bytes.length} 字节的消息。请重新${side === 'sign' ? '签名' : '验签'}。`);
    } catch (error) {
      result('等待有效消息');
      status(error.message, 'error');
      replayNote(error.message, 'error');
    } finally { setBusy(false); }
  });
}
$('#replay-import').addEventListener('click', () => $('#replay-file').click());
$('#replay-file').addEventListener('change', async () => {
  const picker = $('#replay-file');
  const file = picker.files[0];
  picker.value = '';
  if (!file || busy || !isMlDsa()) return;
  result('正在检查验签用例…');
  setBusy(true);
  let data;
  try {
    if (file.size > MAX_CASE) throw new Error('用例不得超过 160 KiB。');
    data = importCase(await file.text(), $('#variant').value);
    write('sig-verifier-public', data.publicKey);
    write('verify-signature', data.signature);
    $('#verify-format').value = 'hex';
    $('#verify-message').value = hex(data.message);
  } catch (error) {
    result('等待有效用例');
    replayNote(error.message, 'error');
    return;
  } finally { setBusy(false); }
  await verifySignature(data);
  if (!completedCase) replayNote('验签未完成，请检查当前运行状态。', 'error');
});
$('#replay-export').addEventListener('click', () => {
  if (!completedCase || busy || !isMlDsa()) return;
  const url = URL.createObjectURL(new Blob([completedCase], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `ml-dsa-${$('#variant').value}-verify.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

document.querySelectorAll('[data-import]').forEach(input => input.addEventListener('change', async () => {
  const file = input.files?.[0]; if (!file) return;
  if (isMlDsa()) result('等待验证');
  const id = input.dataset.import, selected = `${$('#library').value}/${$('#family').value}/${$('#variant').value}/${$('#hash').value}`, currentReset = resetSerial;
  try {
    if (file.size > 256 * 1024) throw new Error('文件超过 256 KiB，请导入单个原始密钥或签名');
    const expected = expectedSize(id);
    let bytes;
    if (/\.bin$/i.test(file.name)) {
      bytes = new Uint8Array(await file.arrayBuffer());
      const valid = typeof expected === 'number' ? bytes.length === expected
        : bytes.length >= expected.min && bytes.length <= expected.max;
      if (!valid) throw new Error(`文件长度应为 ${typeof expected === 'number' ? expected : `${expected.min} 至 ${expected.max}`} 字节，当前为 ${bytes.length} 字节`);
    } else if (/\.(hex|txt|b64)$/i.test(file.name)) bytes = decodeInput(await file.text(), expected, file.name);
    else throw new Error('请选择 .bin、.hex、.txt 或 .b64 文件');
    if (busy || currentReset !== resetSerial || selected !== `${$('#library').value}/${$('#family').value}/${$('#variant').value}/${$('#hash').value}`) return;
    write(id, bytes); $(`#${id}`).dispatchEvent(new Event('input'));
    if (id.includes('private')) bytes.fill(0);
    status(`${file.name} 已导入。`, 'success');
  } catch (error) { status(error.message, 'error'); }
  finally { input.value = ''; }
}));
document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', async () => {
  const target = $(`#${button.dataset.copy}`);
  const value = (target.value ?? target.textContent).trim();
  if (!value || value.startsWith('等待')) return status('当前没有可复制的结果', 'error');
  try {
    await copyText(value);
    status('已复制到剪贴板。', 'success');
  }
  catch { status('复制失败：请检查浏览器剪贴板权限。', 'error'); }
}));
const missing = missingBrowserFeatures();
const requested = readSelection(location.search);
if (requested.family && !requested.candidate) {
  $('#family').value = requested.family;
  $('#family').dispatchEvent(new Event('change'));
  if (VARIANTS[requested.family].includes(requested.variant)) $('#variant').value = requested.variant;
  if (HASHES[requested.family].includes(requested.hash)) $('#hash').value = requested.hash;
}
if (missing.length) {
  runtime('浏览器环境不可用', 'error');
  status(`当前浏览器缺少 ${missing.join('、')}，请使用支持这些功能的浏览器。`, 'error');
} else startWorker();
renderSidebar();
showNistReports();
if (requested.candidate) {
  expandedLibrary = 'ngcc';
  $('#library').value = 'ngcc';
  // Choose the linked candidate before configuring the worker. Configuring
  // the first catalog entry first would race with the requested parameters.
  void switchLibrary(requested);
}

$('#copy-experiment').addEventListener('click', async () => {
  if (!$('#family').value || !$('#variant').value) return;
  const path = experimentLink({ family: $('#family').value, variant: $('#variant').value, hash: $('#hash').value });
  try {
    await copyText(new URL(path, location.origin).href);
    $('#link-feedback').textContent = '已复制实验链接，仅含算法和参数。';
  } catch {
    $('#link-feedback').textContent = '复制失败，请检查剪贴板权限。';
  }
});
$('#guide-action').addEventListener('click', () => {
  const action = $('#guide-action');
  if (busy || !ready || !sizes || !isRunnable()) return;
  const target = document.getElementById(action.dataset.target);
  if (target?.matches('button')) target.click();
  else if (target) {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center' });
  }
});

function showTopicLink(topic, snapshot) {
  const root = $('#report-topic');
  if (!root) return;
  const link = document.createElement('a');
  link.href = topic ? `/topics/${topic}` : '/topics';
  link.textContent = snapshot ? '在专题追踪中核对后续进展' : '查看相关报道、原始来源与后续进展';
  root.replaceChildren(link);
}
