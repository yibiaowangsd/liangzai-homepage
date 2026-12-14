// Only public algorithm identifiers belong in an experiment link. Do not
// serialize any session fields, credentials, messages, or incoming query.
const families = { 'ml-kem': 'mlkem', 'ml-dsa': 'mldsa', 'slh-dsa': 'slhdsa' };

export function readSelection(search) {
  const params = new URLSearchParams(search);
  const algorithm = params.get('algorithm')?.toLowerCase() ?? '';
  const candidate = /^(kem|sign|kex|hash)-\d{2}$/.test(algorithm);
  const family = candidate ? algorithm : Object.hasOwn(families, algorithm) ? families[algorithm] : '';
  return {
    candidate, family,
    variant: params.get('variant')?.toLowerCase() ?? '',
    hash: params.get('hash')?.toLowerCase() ?? '',
  };
}

export function experimentLink({ family, variant, hash }) {
  const algorithm = Object.keys(families).find(key => families[key] === family) ?? family;
  const params = new URLSearchParams({ algorithm, variant });
  if (family === 'slhdsa') params.set('hash', hash);
  return '/pqc-practice/index.html?' + params;
}

export function searchKey(value) {
  return value.normalize('NFKC').toLowerCase().replace(/[\s_‐‑–—-]+/gu, '');
}
