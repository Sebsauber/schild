// Fresh lists of known phishing and malware addresses, built every hour from public feeds (tools/threats.mjs).
// They travel as sorted pairs of 32 bit FNV hashes, so the check runs on this computer and no address leaves it.
import { fnv } from './twin.js';

const clean = h => h.toLowerCase().replace(/\.$/, '').replace(/^www\./, '');
const isIp = h => /^[\d.]+$/.test(h) || h.startsWith('[');
const segments = p => p.toLowerCase().split('/').filter(Boolean).slice(0, 8);
const query = u => u.search.length > 1 ? `?${u.search.slice(1).toLowerCase()}` : '';

// Key of a feed entry: the whole host (an IP with its port, if given), or host plus path (and query) where honest
// people share the host with the crook (drive.google.com, a known site that was hacked).
export function entryKey(raw, byPath) {
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`); } catch { return null; }
  const host = clean(u.hostname);
  if (!host) return null;
  if (!byPath) return isIp(host) && u.port ? `${host}:${u.port}` : host;
  const s = segments(u.pathname);
  return s.length ? `${host}/${s.join('/')}${query(u)}` : null;
}

// Keys a visited address matches: host with and without port, the parent domains, host plus each leading part
// of the path, and the full path with its query.
export function lookupKeys(url) {
  const u = new URL(url), host = clean(u.hostname);
  const keys = u.port ? [`${host}:${u.port}`] : [];
  if (isIp(host)) keys.push(host);
  else { const l = host.split('.'); for (let i = 0; i < l.length - 1; i++) keys.push(l.slice(i).join('.')); }
  const s = segments(u.pathname);
  for (let i = 1; i <= s.length; i++) keys.push(`${host}/${s.slice(0, i).join('/')}`);
  if (s.length && query(u)) keys.push(`${host}/${s.join('/')}${query(u)}`);
  return keys;
}

export const pair = s => [fnv(s), fnv(`#${s}`)];

// Binary search in [h1, h2, h1, h2, ...], sorted by h1 then h2.
export function has(list, key) {
  const [a, b] = pair(key);
  let lo = 0, hi = list.length / 2 - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1, x = list[2 * mid], y = list[2 * mid + 1];
    if (x === a && y === b) return true;
    if (x < a || x === a && y < b) lo = mid + 1; else hi = mid - 1;
  }
  return false;
}

// The build side: unique pairs, sorted.
export function pack(keys) {
  const seen = new Set(), pairs = [];
  for (const k of keys) {
    const p = pair(k), id = `${p[0]}:${p[1]}`;
    if (!seen.has(id)) { seen.add(id); pairs.push(p); }
  }
  pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return Uint32Array.from(pairs.flat());
}
