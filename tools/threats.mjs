// Builds the hourly threat lists the extension downloads (branch "threats", served by raw.githubusercontent.com):
//   phish.bin   - phishing addresses reported in the last 14 days (OpenPhish, Phishing.Database)
//   malware.bin - addresses serving malware right now (URLhaus by abuse.ch, through malware-filter)
//   meta.json   - counts and build time; state.json - when each phishing entry was first seen
// Hosts that honest people share with crooks (known sites, drive.google.com) go in by path, never as a whole.
// Run: node tools/threats.mjs [out dir]   (the hourly GitHub Action runs it)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SHARED, isKnown, setData, siteOf } from '../src/app/twin.js';
import { entryKey, pack } from '../src/app/threats.js';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const out = process.argv[2] ?? at('.cache/threats');
mkdirSync(out, { recursive: true });
const KEEP = 14 * 864e5, now = Date.now();

const d = JSON.parse(readFileSync(at('src/app/data/brands.json'), 'utf8'));
const k = readFileSync(at('src/app/data/known.bin'));
const D = setData({ ...d, known: new Uint32Array(k.buffer, k.byteOffset, k.length / 4) });
const own = new Set(D.targets.flatMap(b => [...b.own]));

const text = async url => {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'schild-threats (+https://github.com/Sebsauber/schild)' } });
      if (r.ok) return await r.text();
      console.log(url, r.status);
    } catch (e) { console.log(url, e.message); }
    await new Promise(r => setTimeout(r, 5000));
  }
  return null;
};
const lines = t => (t ?? '').split('\n').map(s => s.trim()).filter(s => s && !/^[!#]/.test(s));

// whole host or by path: see the header
const keyOf = raw => {
  let host;
  try { host = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`).hostname.toLowerCase().replace(/^www\./, ''); } catch { return null; }
  if (/^[\d.]+$/.test(host)) return entryKey(raw, false);
  const reg = siteOf(host);
  if (!reg) return null;                                   // a bare public suffix
  const brand = D.real.has(reg) || own.has(reg), byPath = SHARED.has(host) || isKnown(reg) || brand;
  // a bare subdomain of a known host (one rented server at a cloud provider) goes in as a whole, never one of a brand
  return entryKey(raw, byPath) ?? (byPath && host !== reg && !SHARED.has(host) && !brand ? entryKey(raw, false) : null);
};

// phishing: remember when each entry turned up, keep two weeks
const statePath = `${out}/state.json`;
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { phish: {} };
const feeds = {
  openphish: await text('https://openphish.com/feed.txt'),
  pdbLinks: await text('https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-links-NEW-today.txt'),
  pdbDomains: await text('https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-NEW-today.txt'),
};
const fresh = {};
for (const [name, t] of Object.entries(feeds)) {
  let n = 0;
  for (const raw of lines(t)) {
    const key = keyOf(raw);
    if (!key) continue;
    state.phish[key] ??= now;
    n++;
  }
  fresh[name] = t === null ? 'failed' : n;
}
for (const [key, t] of Object.entries(state.phish)) if (now - t > KEEP) delete state.phish[key];

// malware: what URLhaus sees online right now (adblock syntax: ||host/path^$all, or a bare host).
// About 1 MB, so it is rebuilt every six hours only; the hourly runs keep the last one.
const metaPath = `${out}/meta.json`;
const last = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
const due = !existsSync(`${out}/malware.bin`) || now - Date.parse(last.malwareBuilt ?? 0) > 5.5 * 36e5;
const urlhaus = due ? await text('https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-online.txt') : null;
const malware = [];
for (const l of lines(urlhaus)) {
  const key = keyOf(l.replace(/^\|\|/, '').replace(/\^(\$.*)?$/, '').replace(/&amp;/g, '&'));
  if (key) malware.push(key);
}

// keep the old malware list when the feed failed or was not due, rather than shipping an empty one
const phish = pack(Object.keys(state.phish));
writeFileSync(`${out}/phish.bin`, Buffer.from(phish.buffer));
const mal = urlhaus !== null && malware.length > 1000 ? pack(malware) : null;
if (mal) writeFileSync(`${out}/malware.bin`, Buffer.from(mal.buffer));
writeFileSync(statePath, JSON.stringify(state));
const meta = {
  built: new Date(now).toISOString(), phish: phish.length / 2, fresh,
  malware: mal ? mal.length / 2 : last.malware ?? 0, malwareBuilt: mal ? new Date(now).toISOString() : last.malwareBuilt,
};
writeFileSync(metaPath, JSON.stringify(meta, null, 1));
console.log(JSON.stringify(meta));
