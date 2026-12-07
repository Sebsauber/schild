// Builds the threat lists the extension downloads (branch "threats", served by raw.githubusercontent.com), every 15 minutes:
//   phish.bin   - phishing addresses, rebuilt twice a day: OpenPhish and Phishing.Database (reported in the last 14 days),
//                 the CERT Polska warning list and phishing-filter (both as they stand now)
//   fresh.bin   - what turned up since the last two builds of phish.bin; small, so the extension fetches it every 15 minutes
//   before.bin  - the build of phish.bin before the current one (for fresh.bin)
//   malware.bin - addresses serving malware right now (URLhaus by abuse.ch, through malware-filter), every six hours
//   meta.json   - counts and build times; state.json - when each reported entry was first seen
// The phishing lists combine phishing-filter (CC BY-SA 4.0, malware-filter, curben), so they are CC BY-SA 4.0 as well.
// Exceptions, so an honest site is never blocked as a whole: hosts it shares with crooks (known sites, drive.google.com,
// a brand's own domains) and every established site (Tranco top million) reported with a path go in by that path only.
// A list that names the domain itself (CERT Polska checks each by hand) still blocks it.
// Run: node tools/threats.mjs [out dir]   (the GitHub Action runs it)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SHARED, isKnown, setData, siteOf } from '../src/app/twin.js';
import { entryKey, has, pack } from '../src/app/threats.js';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const out = process.argv[2] ?? at('.cache/threats'), cache = at('.cache/tranco');
for (const dir of [out, cache]) mkdirSync(dir, { recursive: true });
const KEEP = 14 * 864e5, BASE = 11.5 * 36e5, now = Date.now();

const d = JSON.parse(readFileSync(at('src/app/data/brands.json'), 'utf8'));
const k = readFileSync(at('src/app/data/known.bin'));
const D = setData({ ...d, known: new Uint32Array(k.buffer, k.byteOffset, k.length / 4) });
const own = new Set(D.targets.flatMap(b => [...b.own]));

const get = async (url, binary) => {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'schild-threats (+https://github.com/Sebsauber/schild)' }, signal: AbortSignal.timeout(120000) });
      if (r.ok) return binary ? Buffer.from(await r.arrayBuffer()) : await r.text();
      console.log(url, r.status);
    } catch (e) { console.log(url, e.message); }
    await new Promise(r => setTimeout(r, 5000));
  }
  return null;
};
const lines = t => (t ?? '').split('\n').map(s => s.trim()).filter(s => s && !/^[!#[]/.test(s));

// established sites: Tranco top million, fetched once a day (the Action keeps .cache/tranco between runs)
const csv = `${cache}/top-1m.csv`;
if (!existsSync(csv) || now - statSync(csv).mtimeMs > 864e5) {
  const zip = await get('https://tranco-list.eu/top-1m.csv.zip', true);
  if (zip) {
    writeFileSync(`${cache}/tranco.zip`, zip);
    if (process.platform === 'win32') execFileSync(`${process.env.SystemRoot}/System32/tar.exe`, ['-xf', `${cache}/tranco.zip`, '-C', cache]);
    else execFileSync('unzip', ['-oq', `${cache}/tranco.zip`, '-d', cache]);
  }
}
const established = new Set(existsSync(csv) ? readFileSync(csv, 'utf8').split('\n').map(l => l.split(',')[1]?.trim().toLowerCase()).filter(Boolean) : []);

// whole host or by path: see the header. checked: the source checks each entry by hand (CERT Polska), so a domain
// it names goes in as a whole even when it is established; an automatic feed names an established domain by path only.
const keyOf = (raw, checked = false) => {
  let u;
  try { u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `http://${raw}`); } catch { return null; }
  const host = u.hostname.toLowerCase().replace(/^www\./, '');
  if (/^[\d.]+$/.test(host)) return entryKey(raw, false);
  const reg = siteOf(host);
  if (!reg) return null;                                   // a bare public suffix
  const brand = D.real.has(reg) || own.has(reg), deep = u.pathname.replace(/\/+$/, '') !== '' || u.search.length > 1;
  const byPath = SHARED.has(host) || isKnown(reg) || brand || ((deep || !checked) && established.has(reg));
  // a bare subdomain of a known host (one rented server at a cloud provider) goes in as a whole, never one of a brand
  return entryKey(raw, byPath) ?? (byPath && host !== reg && !SHARED.has(host) && !brand ? entryKey(raw, false) : null);
};

// reported feeds: remember when each address turned up, keep two weeks. The addresses are kept as reported and keyed
// at every run, so a change to the rules above applies to them at once.
const statePath = `${out}/state.json`, metaPath = `${out}/meta.json`;
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { phish: {} };
const last = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
const reported = {
  openphish: await get('https://openphish.com/feed.txt'),
  pdbLinks: await get('https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-links-NEW-today.txt'),
  pdbDomains: await get('https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-NEW-today.txt'),
};
const sources = {};
for (const [name, t] of Object.entries(reported)) {
  let n = 0;
  for (const raw of lines(t)) {
    if (!keyOf(raw)) continue;
    state.phish[raw] ??= now;
    n++;
  }
  sources[name] = t === null ? 'failed' : n;
}
for (const [raw, t] of Object.entries(state.phish)) if (now - t > KEEP) delete state.phish[raw];

// lists as they stand now: a domain they drop is dropped here at the next rebuild
const current = {
  certpl: await get('https://hole.cert.pl/domains/v2/domains.txt'),
  phishingFilter: await get('https://malware-filter.gitlab.io/malware-filter/phishing-filter.txt'),
};
const listed = new Set();
let complete = true;
for (const [name, t] of Object.entries(current)) {
  const keys = lines(t).map(l => keyOf(l.replace(/^\|\|/, '').replace(/\^(\$.*)?$/, '').replace(/&amp;/g, '&'), name === 'certpl')).filter(Boolean);
  // a failed or cut short download must not empty the list: then the old base stays
  if (t === null || keys.length < 0.5 * (last.sources?.[name] ?? 0)) { complete = false; sources[name] = 'failed'; continue; }
  for (const key of keys) listed.add(key);
  sources[name] = keys.length;
}
const all = new Set([...Object.keys(state.phish).map(raw => keyOf(raw)).filter(Boolean), ...listed]);

// base twice a day, fresh in between. The extension may still hold the base before the current one (it fetches the
// base every ten hours), so fresh carries whatever either of the last two bases lacks: no gap after a rebuild.
const read = name => { const b = readFileSync(`${out}/${name}`); return new Uint32Array(b.buffer, b.byteOffset, b.length / 4); };
const due = !existsSync(`${out}/phish.bin`) || now - Date.parse(last.phishBuilt ?? 0) > BASE;
let base, phishBuilt = last.phishBuilt;
if (due && complete) {
  if (existsSync(`${out}/phish.bin`)) writeFileSync(`${out}/before.bin`, readFileSync(`${out}/phish.bin`));
  base = pack(all);
  writeFileSync(`${out}/phish.bin`, Buffer.from(base.buffer));
  phishBuilt = new Date(now).toISOString();
} else base = read('phish.bin');
const before = existsSync(`${out}/before.bin`) ? read('before.bin') : base;
const fresh = pack([...all].filter(key => !has(base, key) || !has(before, key)));
writeFileSync(`${out}/fresh.bin`, Buffer.from(fresh.buffer));

// malware: what URLhaus sees online right now (adblock syntax: ||host/path^$all, or a bare host).
// About 1 MB, so it is rebuilt every six hours only; the runs in between keep the last one.
const malwareDue = !existsSync(`${out}/malware.bin`) || now - Date.parse(last.malwareBuilt ?? 0) > 5.5 * 36e5;
const urlhaus = malwareDue ? await get('https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-online.txt') : null;
const malware = [];
for (const l of lines(urlhaus)) {
  const key = keyOf(l.replace(/^\|\|/, '').replace(/\^(\$.*)?$/, '').replace(/&amp;/g, '&'));
  if (key) malware.push(key);
}
// keep the old malware list when the feed failed or was not due, rather than shipping an empty one
const mal = urlhaus !== null && malware.length > 1000 ? pack(malware) : null;
if (mal) writeFileSync(`${out}/malware.bin`, Buffer.from(mal.buffer));
writeFileSync(statePath, JSON.stringify(state));
const meta = {
  built: new Date(now).toISOString(), phish: base.length / 2, phishBuilt, fresh: fresh.length / 2, sources,
  malware: mal ? mal.length / 2 : last.malware ?? 0, malwareBuilt: mal ? new Date(now).toISOString() : last.malwareBuilt,
  established: established.size, license: 'phish.bin and fresh.bin: CC BY-SA 4.0 (contain phishing-filter by malware-filter, CC BY-SA 4.0)',
};
writeFileSync(metaPath, JSON.stringify(meta, null, 1));
console.log(JSON.stringify(meta));
