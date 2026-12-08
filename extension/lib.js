// Shared by the service worker and the settings page. No dependencies.

export const enc = new TextEncoder();

export function toB64(buf) {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

const INVALID_MESSAGE = 'Not a valid entry.';
const INVALID = (raw) => ({ type: 'invalid', raw, error: INVALID_MESSAGE });

/** Quote user text in a message, shortened in the middle so the message stays readable. */
const q = (s, max = 24) => `"${s.length <= max ? s : `${s.slice(0, 11)}…${s.slice(-10)}`}"`;

/**
 * One list line -> parsed entry, or null for blank lines / # comments.
 *   example.com, *.example.com, https://example.com  -> the domain and all its subdomains
 *   example.com/private                              -> that path (and below) on the domain and its subdomains
 *   a leading "*." or a trailing "*" is accepted and changes nothing
 * `key` is the canonical text that gets hashed: "host" or "host/seg1/seg2".
 */
export function parseEntry(line) {
  const raw = String(line).trim();
  if (!raw || raw.startsWith('#')) return null;

  const s = raw
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '') // scheme
    .replace(/^\*\./, '')                     // leading wildcard
    .replace(/[?#].*$/, '')                   // query, hash
    .replace(/[/*]+$/, '');                   // trailing slash / wildcard
  if (s.includes('*')) return INVALID(raw);   // wildcards anywhere else can't be matched
  const [, hostPart, path] = /^([^/]*)(.*)$/.exec(s);
  const host = hostPart.replace(/^.*@/, '').replace(/:\d+$/, '').replace(/\.$/, '');
  if (!host || /[^\p{L}\p{N}.-]/u.test(host)) return INVALID(raw);

  let u;
  try {
    u = new URL('http://' + host + (path || '/')); // lowercases host, punycode, %-encodes path
  } catch {
    return INVALID(raw);
  }
  if (!validHost(u.hostname)) return INVALID(raw);
  const segs = u.pathname.split('/').filter(Boolean);
  return { type: 'site', raw, key: [u.hostname, ...segs].join('/'), depth: segs.length };
}

/** At least two labels (so "com" can't match every .com site), each 1–63 chars, no edge hyphens. */
function validHost(h) {
  if (h === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return true; // URL() already range-checks IPv4
  if (h.length > 253) return false;
  const labels = h.split('.');
  return labels.length >= 2 && labels.every((l) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l));
}

/**
 * Trim, drop blank lines, and drop entries whose normalised form is already listed
 * (example.com = Example.com = *.example.com = https://example.com/). The first one wins.
 * Comments are kept as written.
 */
export function normalizeList(lines) {
  const out = [];
  const seen = new Set();
  for (const l of lines) {
    const s = String(l).trim();
    if (!s) continue;
    const p = parseEntry(s);
    if (p?.type === 'site') {
      if (seen.has(p.key)) continue;
      seen.add(p.key);
    }
    out.push(s);
  }
  return out;
}

export const countEntries = (lines) => lines.reduce((n, l) => n + (parseEntry(l)?.type === 'site' ? 1 : 0), 0);

/**
 * Sort entries A–Z by their normalised form. Comments, blank and invalid lines stay
 * where they are and act as section breaks: each section is sorted on its own.
 */
export function sortList(lines) {
  const out = [];
  let run = [];
  const flush = () => {
    run.sort((a, b) => a.key.localeCompare(b.key, undefined, { numeric: true }) || a.line.localeCompare(b.line));
    for (const r of run) out.push(r.line);
    run = [];
  };
  for (const line of lines) {
    const p = parseEntry(line);
    if (p?.type === 'site') run.push({ line, key: p.key });
    else { flush(); out.push(line); }
  }
  flush();
  return out;
}

/** Every key a URL could match: each domain level, each with path prefixes up to `depth` segments. */
export function candidates(url, depth) {
  let u;
  try { u = new URL(url); } catch { return []; }
  const segs = depth ? u.pathname.split('/').filter(Boolean).slice(0, depth) : [];
  const out = [];
  let h = u.hostname;
  for (;;) {
    out.push(h);
    let p = h;
    for (const s of segs) out.push((p += '/' + s));
    const i = h.indexOf('.');
    if (i < 0) return out;
    h = h.slice(i + 1);
  }
}

/** Notices for lines that are duplicates of, or already covered by, another entry. */
export function redundancies(lines) {
  const first = new Map(); // key -> line number
  const parsed = lines.map((l, i) => [i + 1, parseEntry(l)]).filter(([, p]) => p?.type === 'site');
  for (const [n, p] of parsed) if (!first.has(p.key)) first.set(p.key, n);
  const out = [];
  for (const [n, p] of parsed) {
    if (first.get(p.key) !== n) { out.push({ line: n, text: `Same as line ${first.get(p.key)}` }); continue; }
    const cover = candidates('http://' + p.key, p.depth).find((c) => c !== p.key && first.has(c));
    if (cover) out.push({ line: n, text: `Already covered by line ${first.get(cover)}: ${q(cover)}` });
  }
  return out;
}

/** Plaintext matcher (settings page only, while unlocked). */
export function compileKeys(entries) {
  const keys = new Set();
  let depth = 0;
  for (const e of entries) {
    const p = parseEntry(e);
    if (p?.type === 'site') { keys.add(p.key); depth = Math.max(depth, p.depth); }
  }
  return { keys, depth };
}

export const matchesKeys = (m, url) => m.keys.size > 0 && candidates(url, m.depth).some((c) => m.keys.has(c));

// ---- hashing: HMAC-SHA-256 with a random per-install key, truncated to 128 bits ----

export const importHashKey = (b64) =>
  crypto.subtle.importKey('raw', fromB64(b64), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

export async function hashOf(key, text) {
  return toB64(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)), 0, 16));
}
