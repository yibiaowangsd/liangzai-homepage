// The trusted batch publisher may include first-page thumbnails keyed by slug.
// Keep these off the news hot path. No external URLs are fetched by this Worker.
const prefix = 'https://api.wangyibiao.com/api/news/previews/';
const maxBytes = 65536;

async function decodePreview(encoded) {
  if (typeof encoded !== 'string' || encoded.length > 4 * Math.ceil(maxBytes / 3)) return null;
  let raw;
  try { raw = atob(encoded); } catch { return null; }
  if (raw.length < 64 || raw.length > maxBytes ||
      !raw.startsWith('\xff\xd8\xff') || !raw.endsWith('\xff\xd9')) return null;
  const bytes = Uint8Array.from(raw, char => char.charCodeAt(0));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const digest = Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('');
  return { digest, bytes };
}

export async function attachPreviews(env, items, previews) {
  if (!previews || typeof previews !== 'object' || Array.isArray(previews)) return 0;
  const pending = [];
  const blobs = new Map();
  for (const item of items) {
    if (!Object.hasOwn(previews, item.slug) || item.category === 'flash') continue;
    const data = await decodePreview(previews[item.slug]);
    if (!data) continue;
    blobs.set(data.digest, data.bytes);
    pending.push([item, data.digest]);
  }
  if (!pending.length) return 0;
  // Persist immutable thumbnails first. An outage here must not suppress text.
  try {
    await env.DB.batch([...blobs].map(([digest, bytes]) =>
      env.DB.prepare('INSERT OR IGNORE INTO news_previews (digest, jpeg) VALUES (?, ?)')
        .bind(digest, bytes.buffer)));
  } catch {
    console.warn('news_preview_storage_unavailable');
    return 0;
  }
  for (const [item, digest] of pending) item.cover_image = prefix + digest + '.jpg';
  return pending.length;
}

export async function servePreview(request, env, ctx) {
  const url = new URL(request.url);
  const digest = /^\/api\/news\/previews\/([0-9a-f]{64})\.jpg$/.exec(url.pathname)?.[1];
  const missing = () => new Response(null, { status: 404 });
  if (!digest) return missing();
  const cache = typeof caches === 'undefined' ? null : caches.default;
  const key = new Request(prefix + digest + '.jpg');
  if (cache) {
    try {
      const cached = await cache.match(key);
      if (cached) return cached;
    } catch { /* D1 remains authoritative. */ }
  }
  const identity = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (env.NEWS_READ_LIMITER && !(await env.NEWS_READ_LIMITER.limit({ key: identity })).success)
    return new Response(null, { status: 429, headers: { 'Retry-After': '60' } });
  const row = await env.DB.prepare('SELECT jpeg FROM news_previews WHERE digest = ?').bind(digest).first();
  if (!row) return missing();
  const response = new Response(new Uint8Array(row.jpeg), { headers: {
    'Content-Type': 'image/jpeg',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  } });
  if (cache) {
    const pending = cache.put(key, response.clone()).catch(() => console.warn('preview_cache_write_failed'));
    if (ctx) ctx.waitUntil(pending); else await pending;
  }
  return response;
}
