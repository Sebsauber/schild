// Builds the data behind the lookalike check, from public lists only (no AI, no tokens):
//   known   - long established domains (Tranco top list, 30 day average of several traffic sources),
//             minus anything on a phishing list and minus anything that itself looks like a bigger brand
//   targets - brands that phishers really go after: names that keep turning up in active phishing domains
//   psl     - the Public Suffix List, so x.pages.dev counts as its own site and not as pages.dev
// Run: npm run brands   (the daily GitHub Action runs it too)
import tls from 'node:tls';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { domainToUnicode, fileURLToPath } from 'node:url';
import { CURATED, DATA_FORMAT, LURE, fnv, listsData, makeRegistrable, restOk, setData, twin, unicodeHost } from '../src/app/twin.js';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const cache = at('.cache/brands');
mkdirSync(cache, { recursive: true });
const tar = (...a) => execFileSync(process.platform === 'win32' ? `${process.env.SystemRoot}/System32/tar.exe` : 'tar', a);

const KNOWN = 100000, TARGET_POOL = 20000, LOOK_POOL = 10000, MIN_HITS = 5;

const get = async (url, file) => {
  const p = `${cache}/${file}`;
  if (!existsSync(p) || Date.now() - statSync(p).mtimeMs > 20 * 3600e3) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    writeFileSync(p, Buffer.from(await res.arrayBuffer()));
  }
  return p;
};

// Public Suffix List
const psl = { icann: [], priv: [] };
let priv = false;
for (const raw of readFileSync(await get('https://publicsuffix.org/list/public_suffix_list.dat', 'psl.dat'), 'utf8').split('\n')) {
  const line = raw.trim();
  if (line.includes('===BEGIN PRIVATE DOMAINS===')) priv = true;
  if (!line || line.startsWith('//')) continue;
  (priv ? psl.priv : psl.icann).push(line.split(/\s/)[0]);
}
const registrable = makeRegistrable(psl);

// phishing feeds: Phishing.Database (active domains, from its own mirror phish.co.za; the GitHub raw file is gone), the CERT Polska warning list and OpenPhish (current URLs)
const lines = p => readFileSync(p, 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
const phishHosts = new Set([
  ...lines(await get('https://phish.co.za/latest/phishing-domains-ACTIVE.txt', 'pdb.txt')),
  ...lines(await get('https://hole.cert.pl/domains/v2/domains.txt', 'certpl.txt')),
  ...lines(await get('https://openphish.com/feed.txt', 'openphish.txt')).map(u => { try { return new URL(u).hostname; } catch { return ''; } }),
].filter(Boolean).map(h => unicodeHost(h.toLowerCase().replace(/^www\./, ''))));

// Tranco top list
const zip = await get('https://tranco-list.eu/top-1m.csv.zip', 'tranco.zip');
if (!existsSync(`${cache}/top-1m.csv`) || statSync(`${cache}/top-1m.csv`).mtimeMs < statSync(zip).mtimeMs) tar('-xf', zip, '-C', cache);
const all = [], seen = new Set();
for (const line of readFileSync(`${cache}/top-1m.csv`, 'utf8').split('\n')) {
  const d = line.split(',')[1]?.trim().toLowerCase();
  if (!d) continue;
  const host = domainToUnicode(d) || d, reg = registrable(host);
  if (!reg || seen.has(reg)) continue;   // a bare suffix like pages.dev is never a site of its own
  seen.add(reg);
  all.push(reg);
}
const ranked = all.slice(0, KNOWN);
const labelOf = reg => reg.split('.')[0];
const rank = new Map(all.map((d, i) => [d, i + 1]));

// targets: brand names that appear in phishing hostnames (as a word, or glued into one)
// tools/words.txt: google-10000-english (github.com/first20hours/google-10000-english), ordered by frequency.
// The word list is ordered by frequency: the most common words are no brand, rarer ones (chase, steam) are brands that need care.
const wordList = lines(at('tools/words.txt')), common = new Set(wordList.slice(0, 5000)), words = new Set(wordList);
// hosting platforms (pages.dev, weebly.com ...) are where phishing lives, not what it imitates
const hosters = new Set(psl.priv.flatMap(r => r.replace(/^[*!]\./, '').split('.')));
const pool = new Map();
for (const reg of ranked.slice(0, TARGET_POOL)) {
  const l = labelOf(reg);
  if (l.length >= 5 && !LURE.has(l) && !common.has(l) && !hosters.has(l) && !/^\d+$/.test(l) && !pool.has(l)) pool.set(l, reg);
}
// glued names count only when the rest is bait or digits: "coinbasewalletsupport" yes, "client" for "clien" no
const hits = new Map();
for (const h of phishHosts) {
  const reg = registrable(h);
  if (!reg) continue;
  // on an established site (x.weebly.com, a hacked shop) only the part in front of it was chosen by the phisher
  const own = rank.has(reg) ? h.slice(0, -reg.length - 1) : h.slice(0, h.length - reg.length + reg.indexOf('.'));
  const found = new Set();
  for (const tok of own.split(/[.-]/)) {
    if (pool.has(tok)) { found.add(tok); continue; }
    for (let i = 0; i < tok.length; i++) for (let n = 5; n <= 14 && i + n <= tok.length; n++) {
      const s = tok.slice(i, i + n);
      if (pool.has(s) && restOk(tok.slice(0, i)) && restOk(tok.slice(i + n))) found.add(s);
    }
  }
  for (const l of found) hits.set(l, (hits.get(l) ?? 0) + 1);
}
const curatedLabels = new Set(CURATED.map(b => b[1].split('.')[0]));
const auto = [...hits].filter(([l, n]) => n >= MIN_HITS && !curatedLabels.has(l)).sort((a, b) => b[1] - a[1]);

// own domains: every established domain with the brand's label (amazon.de, amazon.co.uk ...)
const byLabel = new Map();
for (const reg of ranked) { const l = labelOf(reg); if (!byLabel.has(l)) byLabel.set(l, []); byLabel.get(l).push(reg); }

const targets = [
  ...CURATED.map(([name, home, also]) => {
    if (!rank.has(home)) console.warn(`check: ${home} (${name}) is not in the Tranco top ${KNOWN}`);
    return [name, home, [...new Set([...also.split(' ').filter(Boolean), ...(byLabel.get(home.split('.')[0]) ?? [])])].filter(d => d !== home).join(' '), 0];
  }),
  ...auto.map(([l]) => [l[0].toUpperCase() + l.slice(1), pool.get(l), (byLabel.get(l) ?? []).filter(d => d !== pool.get(l)).join(' '), words.has(l) ? 1 : 0]),
];

// lookalike names: famous sites an address may imitate letter for letter (rn for m, Cyrillic a ...)
const look = ranked.slice(0, LOOK_POOL).filter(reg => { const l = labelOf(reg); return l.length >= 5 && !/^\d+$/.test(l) && !hosters.has(l); });

// every word of the list, not just the most common: "cloud" and "inform" are words, no typo of iCloud or Informa
const commonWords = wordList.filter(w => w.length >= 4);
const data = { psl, targets, look, common: commonWords, real: [], known: new Uint32Array(0) };
setData(data);

// "looks fake, is real": every domain of the whole top list that the rules would flag gets its certificate checked.
// If the certificate also covers the brand's own domain, or names the same company as the brand's certificate,
// the brand runs it (adobelogin.com, googletagservices.com). Hand checked entries (user reports) come from tools/exceptions.txt.
// Only a certificate with a valid chain counts: a server that shows Meta's real certificate holds Meta's key, even when the
// name on it is facebook.com and not the typo domain Meta bought (lnstagram-help.com). A self-made certificate can claim any company.
// Certificates are kept a week, so the daily run only knocks on new doors.
const certFile = `${cache}/certs.json`, certs = existsSync(certFile) ? JSON.parse(readFileSync(certFile, 'utf8')) : {};
const cert = host => {
  const kept = certs[host];
  if (kept && Date.now() - kept.t < 7 * 86400e3) return Promise.resolve(kept.c);
  return new Promise(done => {
    const s = tls.connect({ host, servername: host, port: 443, rejectUnauthorized: false, timeout: 6000 }, () => {
      const c = s.getPeerCertificate(), chain = s.authorized || s.authorizationError === 'ERR_TLS_CERT_ALTNAME_INVALID';
      s.end();
      done(chain ? { san: (c.subjectaltname ?? '').split(/,\s*/).map(x => x.replace(/^DNS:/, '').toLowerCase()), org: c.subject?.O ?? '' } : null);
    });
    s.on('error', () => done(null)).on('timeout', () => { s.destroy(); done(null); });
  }).then(c => (certs[host] = { t: Date.now(), c }, c));
};
const covers = (san, d) => san.some(n => n === d || n === `*.${d}` || n.endsWith(`.${d}`));
const manual = lines(at('tools/exceptions.txt')).filter(l => !l.startsWith('#')).map(l => l.split(/\s/)[0]);
console.time('rules over the whole top list');
const candidates = all.map(reg => [reg, twin(reg, { ignoreKnown: true })]).filter(([reg, hit]) => hit && !phishHosts.has(reg) && !manual.includes(reg));
console.timeEnd('rules over the whole top list');
console.time('certificates');
const brandCert = new Map(), real = new Set(manual), unproven = [];
const pool2 = [...candidates];
await Promise.all(Array.from({ length: 32 }, async () => {
  for (let job; (job = pool2.shift());) {
    const [reg, hit] = job, b = data.targets?.find?.(t => t[1] === hit.home);
    if (!brandCert.has(hit.home)) brandCert.set(hit.home, cert(`www.${hit.home}`).then(c => c ?? cert(hit.home)));
    const [mine, theirs] = await Promise.all([cert(`www.${reg}`).then(c => c ?? cert(reg)), brandCert.get(hit.home)]);
    const ownDomains = [hit.home, ...(b?.[2]?.split(' ').filter(Boolean) ?? [])];
    const proven = mine && (ownDomains.some(d => covers(mine.san, d)) || mine.org && theirs?.org && mine.org === theirs.org);
    if (proven) real.add(reg); else unproven.push(`${reg} (${hit.why}, ${hit.home}, Rang ${rank.get(reg)})`);
  }
}));
data.real = [...real];
setData(data);
writeFileSync(certFile, JSON.stringify(certs));
console.timeEnd('certificates');

// counter check: an "established" domain that is on a phishing list or imitates a bigger brand is not trusted
const dropped = [];
// Big platforms land on phishing lists because they get abused, so a list entry only counts below the top 20 000.
// Brand plus word (adobelogin.com) in the top list is almost always the brand's own; faked letters never are.
const known = ranked.filter(reg => {
  if (phishHosts.has(reg) && rank.get(reg) > 20000 && !real.has(reg)) return dropped.push(`${reg} (Phishing-Liste)`), false;
  const hit = twin(reg, { ignoreKnown: true });
  // faked letters (go0gles, googll.store) are never trusted; a plain one letter difference on .com (hoteis.com) often belongs to the brand
  const fakeLetters = hit && (/look|script/.test(hit.why) || hit.why === 'typo' && !/\.(com|de|net|org)$/.test(reg));
  if (fakeLetters && rank.get(hit.home) < rank.get(reg) && !real.has(reg)) return dropped.push(`${reg} (sieht aus wie ${hit.home})`), false;
  return true;
});
const hashes = Uint32Array.from(new Set(known.map(fnv))).sort();

// hosters: established domains that hand out subdomains to anyone (000webhostapp.com, tw1.ru, mybluehost.me ...), found by
// the feeds themselves: three or more different phishing subdomains under one established domain. Their subdomains count
// as sites of their own, so the parent being established says nothing about them. Brands' own domains stay out.
// The list only grows: a domain that once handed out subdomains to crooks does not become careful by itself.
const knownSet = new Set(known), ownDomains = new Set(setData(data).targets.flatMap(b => [...b.own])), subs = new Map();
for (const h of phishHosts) {
  const reg = registrable(h);
  if (reg && reg !== h && knownSet.has(reg) && !ownDomains.has(reg) && !real.has(reg)) (subs.get(reg) ?? subs.set(reg, new Set()).get(reg)).add(h);
}
const before = existsSync(at('src/app/data/brands.json')) ? JSON.parse(readFileSync(at('src/app/data/brands.json'), 'utf8')).hosts ?? [] : [];
const hosts = [...new Set([...before, ...[...subs].filter(([, s]) => s.size >= 3).map(([r]) => r)])].filter(r => !ownDomains.has(r) && !real.has(r)).sort();

mkdirSync(at('src/app/data'), { recursive: true });
writeFileSync(at('src/app/data/brands.json'), JSON.stringify({ format: DATA_FORMAT, updated: new Date().toISOString().slice(0, 10), knownCount: hashes.length, lists: listsData(), psl, targets, look, common: commonWords, real: data.real, hosts }));
writeFileSync(`${cache}/review.txt`, unproven.join('\n') + '\n');
writeFileSync(at('src/app/data/known.bin'), Buffer.from(hashes.buffer));
console.log(`targets ${targets.length} (curated ${CURATED.length}, from phishing feeds ${auto.length}), lookalike names ${look.length}, known ${hashes.length}, dropped ${dropped.length}, hosters ${hosts.length}`);
console.log('top new targets:', auto.slice(0, 40).map(([l, n]) => `${l}:${n}`).join(' '));
console.log('dropped:', dropped.slice(0, 40).join(', '));
console.log(`looks fake, is real: ${real.size} (${manual.length} by hand, ${real.size - manual.length} proven by certificate), unproven ${unproven.length}`);
console.log('proven:', [...real].slice(0, 40).join(' '));
