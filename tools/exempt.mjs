// Daily crawl of real sites for the exception lists (branch "exempt"): which long established sites show a phishing
// kit sign or a fake shop sign (src/app/signals.js, shop signs as "shop-noimprint" ...) for honest reasons.
// On such a site that sign never counts.
//   exempt.json - per sign the sites that showed it, with the day first seen; grows with every run
//   exempt.bin  - "sign:site" as sorted hash pairs, minus every site that turned up on a phishing list
//   meta.json   - counts and where the crawl stands
// Each run takes the next slice of the Tranco list past the top 100 000 (those count as known as a whole already),
// plus the next slice of its German-speaking domains (.de .at .ch), opens each home page and its login page, and
// reads the page and its script files. Shared hosts never get in: anyone can open a page on github.io or weebly.
// A run stops taking new sites after [minutes] and moves the cursors only past what it checked, so it always gets to
// publish (a hosted runner was shut down after about 80 minutes, halfway through a full slice). Chromium is started
// fresh every BATCH sites, its memory grows over thousands of pages.
// Run: node tools/exempt.mjs [out dir] [sites] [parallel] [German-speaking sites] [minutes]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { SHARED, hosted, setData, shopVerdict } from '../src/app/twin.js';
import { pack } from '../src/app/threats.js';
import '../src/app/signals.js';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const [out = at('.cache/exempt'), count = '12000', parallel = '10', shops = '4000', minutes = '60'] = process.argv.slice(2);
const until = Date.now() + +minutes * 6e4, BATCH = 1000, SITE = 120000;
const cache = at('.cache/exempt-src');
for (const d of [out, cache]) mkdirSync(d, { recursive: true });
const KIT = readFileSync(at('src/app/signals.js'), 'utf8'), { scan } = globalThis.schildKit;
const PAST = 100000, day = Math.floor(Date.now() / 864e5);

const d = JSON.parse(readFileSync(at('src/app/data/brands.json'), 'utf8'));
const k = readFileSync(at('src/app/data/known.bin'));
const D = setData({ ...d, known: new Uint32Array(k.buffer, k.byteOffset, k.length / 4) });

const fetchTo = async (url, file) => {
  const r = await fetch(url, { headers: { 'user-agent': 'schild-exempt (+https://github.com/Sebsauber/schild)' } });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  writeFileSync(`${cache}/${file}`, Buffer.from(await r.arrayBuffer()));
  return `${cache}/${file}`;
};
const lines = t => t.split('\n').map(s => s.trim()).filter(s => s && !/^[!#]/.test(s));
const hostOf = u => { try { return new URL(/^[a-z]+:\/\//i.test(u) ? u : `http://${u}`).hostname.toLowerCase().replace(/^www\./, ''); } catch { return ''; } };
const regOf = h => h && !/^[\d.]+$/.test(h) ? D.registrable(h) : null;
// a site where anyone can put a page, or not a site at all
const open = reg => !reg || SHARED.has(reg) || hosted(reg) || D.free.has(reg.slice(reg.indexOf('.') + 1)) || hosted(reg.slice(reg.indexOf('.') + 1));

// Tranco, unpacked by unzip (Linux) or the bsdtar in Windows
const zip = await fetchTo('https://tranco-list.eu/top-1m.csv.zip', 'tranco.zip');
if (process.platform === 'win32') execFileSync(`${process.env.SystemRoot}/System32/tar.exe`, ['-xf', zip, '-C', cache]);
else execFileSync('unzip', ['-oq', zip, '-d', cache]);
const tranco = readFileSync(`${cache}/top-1m.csv`, 'utf8').split('\n').map(l => l.split(',')[1]?.trim().toLowerCase()).filter(Boolean).slice(PAST);

// phishing lists (CERT Polska also names fake shops): a site on one never gets an exception, whatever it showed
const phish = new Set();
for (const url of ['https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE.txt', 'https://openphish.com/feed.txt',
  'https://malware-filter.gitlab.io/malware-filter/phishing-filter-domains.txt', 'https://hole.cert.pl/domains/v2/domains.txt']) {
  try { for (const l of lines(readFileSync(await fetchTo(url, 'phish.txt'), 'utf8'))) { const r = regOf(hostOf(l)); if (r) phish.add(r); } } catch (e) { console.log(e.message); }
}

const statePath = `${out}/exempt.json`;
const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { cursor: 0, checked: 0, signs: {} };
const start = state.cursor % tranco.length, slice = [];
for (let i = 0; i < +count; i++) slice.push(tranco[(start + i) % tranco.length]);
// German-speaking domains get their own, faster pass: the fake shop signs only count on German shops, so their
// exceptions should be complete first (about 34 000 such domains past the top 100 000)
const dach = tranco.filter(d => /\.(de|at|ch)$/.test(d)), shopStart = (state.shopCursor ?? 0) % dach.length, shopSlice = [];
for (let i = 0; i < Math.min(+shops, dach.length); i++) shopSlice.push(dach[(shopStart + i) % dach.length]);

const LOGIN = /\b(log\s?in|sign\s?in|anmelden|einloggen|login|my\s?account|mein\s?konto|connexion|se connecter|iniciar sesi[oó]n|accedi|inloggen|zaloguj|entrar|giriş|войти|ログイン|登录|로그인)\b/i;
const visit = async (ctx, url) => {
  const p = await ctx.newPage(), bodies = [], signs = new Set();
  p.on('response', r => { if (r.request().resourceType() === 'script' && bodies.length < 30) bodies.push(r.text().then(t => t.slice(0, 3e6), () => '')); });
  let ok = true;
  try { await p.goto(url, { waitUntil: 'load', timeout: 20000 }); } catch { ok = !p.url().startsWith('chrome-error:') && p.url() !== 'about:blank'; }
  let r = null;
  if (ok) {
    await p.waitForTimeout(1500);
    await p.evaluate(KIT).catch(() => {});
    r = await p.evaluate(re => {
      const k = globalThis.schildKit?.dom();
      const a = [...document.links].find(l => new RegExp(re, 'i').test(`${l.textContent} ${l.getAttribute('aria-label') ?? ''}`) && /^https?:$/.test(l.protocol));
      return k && { ...k, login: a?.href ?? '', shop: globalThis.schildKit.shop() };
    }, LOGIN.source).catch(() => null);
    // a shop without an imprint at first look: like a visitor scroll down (late footers), then like the extension ask
    // the shop's own server (signals.js imprintProbe)
    if (r?.shop?.shop && r.shop.german && !r.shop.imprint) {
      await p.mouse.move(400, 300).catch(() => {});
      for (let i = 0; i < 15; i++) { await p.mouse.wheel(0, 1500).catch(() => {}); await p.waitForTimeout(250); }
      await p.waitForTimeout(2000);
      r.shop = await p.evaluate(async () => {
        const s = globalThis.schildKit.shop();
        if (s && !s.imprint) s.imprint = await globalThis.schildKit.imprintProbe();
        return s;
      }).catch(() => r.shop);
    }
  }
  for (const s of r?.signs ?? []) signs.add(s);
  // a real shop that shows a fake shop sign: the same decision the extension makes, without the exceptions
  for (const s of (r?.shop && shopVerdict(hostOf(p.url()), r.shop)?.signs) || []) signs.add(`shop-${s}`);
  for (const t of await Promise.all(bodies)) for (const s of scan(t)) signs.add(s);
  const final = p.url();
  await p.close().catch(() => {});
  return { ok: !!r, signs, login: r?.login ?? '', final };
};

let done = 0, reached = 0, found = 0;
const queue = [...new Set([...slice, ...shopSlice])], taken = new Set();
while (queue.length && Date.now() < until) {
  const batch = queue.splice(0, BATCH), browser = await chromium.launch();
  await Promise.all(Array.from({ length: +parallel }, async () => {
    for (let site; Date.now() < until && (site = batch.shift());) {
      taken.add(site);
      const reg = regOf(site);
      if (open(reg) || phish.has(reg)) { done++; continue; }
      const ctx = await browser.newContext({ acceptDownloads: false, ignoreHTTPSErrors: false });
      ctx.setDefaultTimeout(20000);
      // a site may hang a step that has no timeout of its own (page.evaluate, a script response that never ends):
      // after SITE ms the context is closed, which ends every pending step, so a worker never stalls the run
      let timer;
      const work = (async () => {
        let v = await visit(ctx, `https://${site}/`);
        if (!v.ok) v = await visit(ctx, `http://${site}/`);
        // only what the site itself serves: a redirect elsewhere (a parked or sold domain) proves nothing for it
        if (v.ok && regOf(hostOf(v.final)) === reg) {
          reached++;
          const signs = new Set(v.signs);
          if (v.login && regOf(hostOf(v.login)) === reg && v.login !== v.final) {
            const w = await visit(ctx, v.login);
            if (w.ok && regOf(hostOf(w.final)) === reg) for (const s of w.signs) signs.add(s);
          }
          for (const s of signs) { (state.signs[s] ??= {})[reg] ??= day; found++; }
        }
      })();
      work.catch(() => {});
      await Promise.race([work, new Promise(res => { timer = setTimeout(res, SITE); })]).catch(() => {});
      clearTimeout(timer);
      await Promise.race([ctx.close().catch(() => {}), new Promise(res => setTimeout(res, 10000))]);
      if (++done % 500 === 0) console.log(done, 'von', queue.length + batch.length + done, 'erreicht', reached, 'Merkmale', found);
    }
  }));
  await Promise.race([browser.close().catch(() => {}), new Promise(res => setTimeout(res, 30000))]);
}
// the cursors move past the leading part of each slice that was checked; the rest comes first next time
const lead = list => { let n = 0; while (n < list.length && taken.has(list[n])) n++; return n; };
const sliceDone = lead(slice), shopDone = lead(shopSlice);
if (sliceDone < slice.length || shopDone < shopSlice.length) console.log('Zeit um nach', done, 'Seiten');

state.cursor = (start + sliceDone) % tranco.length;
state.shopCursor = (shopStart + shopDone) % dach.length;
state.checked += reached;
// once on a phishing list, out for good
for (const sites of Object.values(state.signs)) for (const r of Object.keys(sites)) if (phish.has(r)) delete sites[r];
writeFileSync(statePath, JSON.stringify(state));
const keys = Object.entries(state.signs).flatMap(([s, sites]) => Object.keys(sites).map(r => `${s}:${r}`));
// every established German-speaking domain (Tranco past the top 100 000) is an exception for all shop signs at once:
// measured on live shops, 1 in 122 fake shops was on it, but all real shops without an imprint
const shopSites = [...new Set(dach.map(regOf))].filter(r => r && !open(r) && !phish.has(r));
keys.push(...shopSites.map(r => `shop:${r}`));
writeFileSync(`${out}/exempt.bin`, pack(keys));
const meta = { built: new Date().toISOString(), cursor: state.cursor, shopCursor: state.shopCursor, checked: state.checked, shopSites: shopSites.length, run: { sites: done, reached },
  signs: Object.fromEntries(Object.entries(state.signs).map(([s, sites]) => [s, Object.keys(sites).length])) };
writeFileSync(`${out}/meta.json`, JSON.stringify(meta, null, 1));
console.log(JSON.stringify(meta));
