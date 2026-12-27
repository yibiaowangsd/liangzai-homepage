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

// A precise query selects that parameter, even for documentation-only entries.
// A family name or a partial query leaves the current/default parameter alone.
export function parameterMatch(parameters, query) {
  const key = searchKey(query);
  if (!key) return;
  const exact = parameters.filter(p => p.labels.some(label => searchKey(label) === key));
  // A hash-less SLH-DSA name still identifies a variant. Use the first
  // (default) hash, but never guess between distinct parameter indices.
  if (exact.length && exact.every(p => p.variant === exact[0].variant)) return exact[0];
}

export function nistParameters(name, variants, hashes) {
  return variants.flatMap(variant => hashes.map(hash => {
    const labels = [name + '-' + variant, variant];
    if (hashes.length > 1) {
      labels.unshift([name, hash.toUpperCase(), variant].join('-'));
      labels.push(hash + '-' + variant, name + '-' + variant + '-' + hash);
    }
    return { variant, hash, labels, runnable: true };
  }));
}
