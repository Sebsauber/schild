import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { policy, register, unregister } from './host.mjs';

const at = p => fileURLToPath(new URL(p, import.meta.url));
const flag = f => process.argv.includes(f);
const BASE = 'http://a.localhost:8765/';

const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, BASE), f = at(`test${pathname}`);
  if (pathname.endsWith('.exe')) return res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment' }).end(Buffer.alloc(65536));
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(f.endsWith('.html') && existsSync(f) ? readFileSync(f) : `<!doctype html><title>${req.url}</title><p>${req.url}`);
}).listen(8765);

const profile = at('../.cache/profile');
for (const d of [profile, at('../.cache/dl')]) rmSync(d, { recursive: true, force: true });
mkdirSync(`${profile}/Default`, { recursive: true });
writeFileSync(`${profile}/Default/Preferences`, JSON.stringify({ download: { default_directory: at('../.cache/dl'), prompt_for_download: false } }));
// SHIELD_BROWSER: path to another Chromium-based browser (Opera, Opera GX) instead of Playwright's Chromium
const BROWSER = process.env.SHIELD_BROWSER;
// SHIELD_EXT: an unpacked package to load instead of dist, such as the extracted Opera zip
const EXT = process.env.SHIELD_EXT ?? at('../dist');
const ctx = await chromium.launchPersistentContext(profile, {
  ...BROWSER ? { executablePath: BROWSER } : { channel: 'chromium' },
  headless: !flag('--show'),
  ignoreDefaultArgs: ['--disable-popup-blocking'],
  args: flag('--bare') ? [] : [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
});
const sw = flag('--bare') ? null : ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker');
// Opera takes no DNS policy: there the DNS rows check the guide to Opera's own settings instead
const opera = !!sw && await sw.evaluate(() => !!navigator.userAgentData?.brands?.some(b => /^Opera/.test(b.brand)));
const errors = [];
ctx.on('weberror', e => errors.push(e.error().message));
let created = 0;
ctx.on('page', () => created++);
await new Promise(r => setTimeout(r, 1500));

const fresh = async url => {
  const keep = await ctx.newPage();
  for (const p of ctx.pages()) if (p !== keep) await p.close();
  if (url) await keep.goto(BASE + url);
  return keep;
};
const measure = async (page, act) => {
  const n = created, open = ctx.pages().length, url = page.url();
  await act();
  await page.waitForTimeout(1200);
  return { created: created - n, alive: ctx.pages().length - open, moved: page.url() !== url };
};

const rows = [];
const PLURAL_FORM = /^count[A-Z]\w*_(zero|one|two|few|many|other)$/, enText = JSON.parse(readFileSync(at('../i18n/en.json'), 'utf8'));
const slots = v => [...new Set(v.match(/\$\d/g))].sort().join();
const lacking = readdirSync(at('../i18n')).flatMap(f => {
  const s = JSON.parse(readFileSync(at(`../i18n/${f}`), 'utf8'));
  return [
    ...Object.keys(enText).filter(k => !PLURAL_FORM.test(k) && !(k in s)).map(k => `${f} ohne ${k}`),
    ...Object.keys(s).filter(k => !PLURAL_FORM.test(k) && !(k in enText)).map(k => `${f} mit ${k}, das en.json nicht hat`),
    ...Object.keys(s).filter(k => k in enText && !PLURAL_FORM.test(k) && slots(s[k]) !== slots(enText[k])).map(k => `${f} ${k} mit [${slots(s[k])}] statt [${slots(enText[k])}]`),
  ];
});
rows.push({ id: 'texte-vollständig', ok: lacking.length ? `NEIN (${lacking.length}: ${lacking.slice(0, 2).join('; ')})` : 'ja' });
for (const [id, want] of [['wopen', 0], ['aclick', 0], ['disp', 0], ['frame', 0], ['frames', 0], ['blank', 0], ['under', 0], ['login', 1], ['same', 1], ['link', 1]]) {
  const page = await fresh('popups.html');
  rows.push({ id, want, ...await measure(page, () => page.click(`#${id}`)) });
}

const trap = await fresh('trap.html');
rows.push({ id: 'trap', want: 0, ...await measure(trap, () => trap.mouse.click(360, 220)), toast: await trap.locator('schild-toast').count() });
await trap.screenshot({ path: at('../.cache/trap.png') });
rows.push({ id: 'trap2', want: 0, ...await measure(trap, () => trap.mouse.click(360, 220)) });

if (sw) for (const file of ['rechnung.pdf.exe', 'setup.exe']) {
  const page = await fresh('popups.html');
  await (await ctx.newCDPSession(page)).send('Browser.setDownloadBehavior', { behavior: 'default' });
  const prompt = ctx.waitForEvent('page', { predicate: p => p.url().includes('download.html'), timeout: 5000 }).catch(() => null);
  await page.evaluate(f => { location.href = `/${f}`; }, file);
  const win = await prompt;
  await win?.waitForTimeout(600);
  await win?.screenshot({ path: at(`../.cache/${file}.png`) });
  await win?.click('#drop');
  await page.waitForTimeout(800);
  const gone = !existsSync(at(`../.cache/dl/${file}`));
  rows.push({ id: file, prompt: !!win, gone, ok: win && gone ? 'ja' : 'NEIN' });
}

if (opera) {
  // first popup: the DNS panel opens by itself, a choice shows the address to paste into Opera
  const pop = await fresh();
  await pop.goto(`chrome-extension://${new URL(sw.url()).host}/app/popup.html`);
  await pop.waitForTimeout(2000);
  const intro = await pop.locator('#dnspanel').isVisible();
  await pop.screenshot({ path: at('../.cache/opera-popup-first.png') });
  await pop.locator('#dnspanel label', { hasText: 'Quad9' }).click();
  await pop.waitForTimeout(1000);
  const code = await pop.locator('#dnspanel .wait code').textContent().catch(() => '');
  await pop.screenshot({ path: at('../.cache/opera-popup.png') });
  rows.push({ id: 'popup-opera', ok: intro && code === 'https://dns.quad9.net/dns-query' ? 'ja' : `NEIN (${intro} | ${code})` });
}

const opt = sw && await fresh();
if (sw) {
  await opt.goto(`chrome-extension://${new URL(sw.url()).host}/app/options.html`);
  await opt.locator('label', { hasText: 'Benachrichtigungen sperren' }).click();
  await opt.waitForTimeout(800);
  const { setting } = await sw.evaluate(() => chrome.contentSettings.notifications.get({ primaryUrl: 'https://example.com/' }));
  rows.push({ id: 'mitteilungen', ok: setting === 'block' ? 'ja' : `NEIN (${setting})` });
}
if (sw && !opera) try {
  register();
  const step = async (id, act, want) => {
    await act();
    await opt.waitForTimeout(1500);
    rows.push({ id, ok: policy() === want ? 'ja' : `NEIN (${policy() || 'leer'})` });
  };
  await opt.reload();
  await opt.waitForTimeout(1500);
  rows.push({ id: 'ohne-opera-zeilen', ok: !await opt.locator('#safeOpera').isVisible() && !await opt.locator('.note.opera-only').isVisible() && await opt.locator('.note.chrome-only').isVisible() ? 'ja' : 'NEIN' });
  rows.push({ id: 'dns-helfer', ok: await opt.locator('#setup').isHidden() ? 'ja' : 'NEIN' });
  await step('dns-adguard', () => opt.locator('label', { hasText: 'AdGuard DNS' }).click(), 'https://dns.adguard-dns.com/dns-query');
  rows.push({ id: 'dns-hinweis', ok: await opt.locator('#apply').isVisible() ? 'ja' : 'NEIN' });
  await step('dns-eigen', () => opt.fill('[type=url]', 'https://dns.example.test/dns-query').then(() => opt.getByRole('button', { name: 'Nutzen' }).click()), 'https://dns.example.test/dns-query');
  await step('dns-aus', () => opt.locator('label', { hasText: 'DNS deines Internetanschlusses' }).click(), '');
} catch (e) {
  rows.push({ id: 'dns', ok: `übersprungen: ${e.message}` });
} finally {
  unregister();
}
if (opera) try {
  const ADG = 'https://dns.adguard-dns.com/dns-query';
  const vis = s => opt.locator(s).first().isVisible();
  const stored = () => sw.evaluate(async () => (await chrome.storage.local.get('schild')).schild?.dns);
  // a button that opens one of Opera's settings pages: the right page, with the right row on it
  const opens = async (act, path, text) => {
    const next = ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null);
    await act();
    const p = await next;
    await p?.waitForTimeout(2000);
    const body = p ? await p.evaluate(() => document.body.innerText).catch(() => '') : '';
    await p?.close();
    return p?.url().includes(path) && body.includes(text) ? 'ja' : `NEIN (${p?.url() ?? 'kein Tab'})`;
  };
  await opt.reload();
  await opt.waitForTimeout(1500);
  rows.push({ id: 'opera-ansicht', ok: !await vis('#setup') && await vis('#safeOpera') && !await vis('#safe') && !await vis('#safeOn') && await vis('.note.opera-only') && !await vis('.note.chrome-only') ? 'ja' : 'NEIN' });
  await opt.locator('label', { hasText: 'AdGuard DNS' }).click();
  await opt.waitForTimeout(1000);
  const code = await opt.locator('#operadns code').textContent().catch(() => '');
  rows.push({ id: 'dns-opera', ok: code === ADG && await stored() === ADG && policy() === '' ? 'ja' : `NEIN (${code} | ${await stored()} | ${policy()})` });
  await opt.locator('#operadns').scrollIntoViewIfNeeded();
  await opt.waitForTimeout(500);
  await opt.screenshot({ path: at('../.cache/opera-options.png') });
  rows.push({ id: 'dns-opera-seite', ok: await opens(() => opt.click('#operaopen'), 'settings/system', 'DNS-over-HTTPS') });
  rows.push({ id: 'schutz-opera-seite', ok: await opens(() => opt.click('#safeOpera'), 'settings/security', 'bösartigen Websites') });
  await opt.locator('label', { hasText: 'DNS deines Internetanschlusses' }).click();
  await opt.waitForTimeout(1000);
  const off = await opt.locator('#operahead').textContent();
  rows.push({ id: 'dns-opera-aus', ok: off === 'In Opera ausschalten' && await stored() === '' ? 'ja' : `NEIN (${off} | ${await stored()})` });
} catch (e) {
  rows.push({ id: 'opera', ok: `Fehler: ${e.message.split('\n')[0]}` });
}

await fresh('ads.html');
// the count is read 2.5 s after the load event, as in a store build
await new Promise(r => setTimeout(r, 4500));
const stats = sw && await sw.evaluate(async () => {
  const [t] = await chrome.tabs.query({ url: '*://a.localhost/ads.html' });
  const { schildTabs = {} } = await chrome.storage.session.get('schildTabs');
  return { tab: schildTabs[t?.id], scripts: (await chrome.scripting.getRegisteredContentScripts()).map(s => s.id) };
});
rows.push({ id: 'werbezähler', ok: stats?.tab?.ads > 0 ? 'ja' : 'NEIN' });

const COUNTED = ['Ads', 'Pops', 'Risks', 'Cookies', 'Links'];
const gaps = readdirSync(at('../i18n')).flatMap(f => {
  const s = JSON.parse(readFileSync(at(`../i18n/${f}`), 'utf8')), rule = new Intl.PluralRules(f.slice(0, -5).replace('_', '-'));
  const used = new Set([...Array.from({ length: 10001 }, (_, n) => rule.select(n)), 'other']), known = rule.resolvedOptions().pluralCategories;
  return [...COUNTED.flatMap(k => [
    ...[...used].filter(c => !s[`count${k}_${c}`]).map(c => `${f} count${k}_${c} fehlt`),
    ...Object.keys(s).filter(x => x.startsWith(`count${k}_`)).flatMap(x => {
      const c = x.slice(k.length + 6), n = s[x].split('$1').length - 1;
      return !known.includes(c) ? [`${f} ${x} ist keine Form der Sprache`] : n > 1 || (!n && !['zero', 'one', 'two'].includes(c)) ? [`${f} ${x} hat $1 ${n}-mal`] : [];
    }),
  ]), ...['cookies', 'links'].filter(k => k in s).map(k => `${f} ${k} ist übrig`), ...s.weekSplit.includes('$1') && s.weekSplit.includes('$2') ? [] : [`${f} weekSplit`]];
});
rows.push({ id: 'zählformen', ok: gaps.length ? `NEIN (${gaps.length}: ${gaps.slice(0, 2).join('; ')})` : 'ja' });

const FORMS = {
  en: [
    ['leiste-1', 'note', { ads: 1, cookies: 1, links: 1, pop: 1, risk: 1 }, 'Stopped: 1 ad or tracker · 1 cookie banner · 1 link tracker · 1 pop-up · 1 threat'],
    ['leiste-n', 'note', { ads: 47, cookies: 2, links: 3, pop: 2, risk: 5 }, 'Stopped: 47 ads and trackers · 2 cookie banners · 3 link trackers · 2 pop-ups · 5 threats'],
    ['popup-1', 'stats', { cookies: 1, links: 1 }, 'Also: 1 cookie banner · 1 link tracker'],
    ['popup-n', 'stats', { cookies: 2, links: 3 }, 'Also: 2 cookie banners · 3 link trackers'],
    ['woche', 'week', { pop: 1, risk: 2 }, 'including 1 pop-up and 2 threats'],
  ],
  ru: [
    ['leiste', 'note', { ads: 21, cookies: 2, links: 5, pop: 3, risk: 11 }, 'Остановлено: 21 реклама или трекер · 2 баннера cookie · 5 трекеров в ссылках · 3 всплывающих окна · 11 угроз'],
    ['popup', 'stats', { cookies: 1, links: 22 }, 'Ещё: 1 баннер cookie · 22 трекера в ссылках'],
    ['woche', 'week', { pop: 0, risk: 1 }, 'из них 0 всплывающих окон и 1 угроза'],
  ],
};
if (sw) for (const [lang, cases] of Object.entries(FORMS)) try {
  const dir = at(`../.cache/profile-${lang}`);
  rmSync(dir, { recursive: true, force: true });
  const c = await chromium.launchPersistentContext(dir, {
    ...BROWSER ? { executablePath: BROWSER } : { channel: 'chromium' }, headless: !flag('--show'), locale: lang,
    args: [`--lang=${lang}`, `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const w = c.serviceWorkers()[0] ?? await c.waitForEvent('serviceworker');
  const app = `chrome-extension://${new URL(w.url()).host}/app/`;
  const site = await c.newPage();
  await site.goto(`${BASE}plural.html`);
  const read = async (path, sel, stub, arg) => {
    const p = await c.newPage();
    await p.addInitScript(stub, arg);
    await p.goto(app + path);
    await p.waitForTimeout(1500);
    const text = await p.locator(sel).textContent();
    await p.close();
    return text;
  };
  const run = {
    note: async m => {
      await site.evaluate(() => document.querySelectorAll('schild-sum').forEach(e => e.remove()));
      await w.evaluate(m => chrome.tabs.query({ url: '*://a.localhost/plural.html' }).then(([t]) => chrome.tabs.sendMessage(t.id, m, { frameId: 0 })).catch(() => {}), { what: 'schild:sum', ...m });
      await site.waitForTimeout(400);
      const cdp = await c.newCDPSession(site);
      const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
      await cdp.detach();
      const find = n => n.localName === 'schild-sum' ? n : [...n.children ?? [], ...n.shadowRoots ?? []].map(find).find(Boolean);
      const text = n => n.nodeType === 3 ? n.nodeValue : n.localName === 'style' ? '' : [...n.shadowRoots ?? [], ...n.children ?? []].map(text).join('');
      const host = find(root);
      return host ? text(host) : 'keine Leiste';
    },
    stats: tab => read('popup.html', '#extra', tab => {
      const send = chrome.runtime.sendMessage.bind(chrome.runtime);
      chrome.runtime.sendMessage = (m, ...a) => m?.what === 'schild:stats' ? Promise.resolve({ tab, days: {} }) : send(m, ...a);
    }, tab),
    week: day => read('options.html', '#split', day => {
      const get = chrome.storage.local.get.bind(chrome.storage.local);
      chrome.storage.local.get = k => k === 'schildDays' ? Promise.resolve({ schildDays: { [new Date().toLocaleDateString('sv')]: day } }) : get(k);
    }, day),
  };
  for (const [id, kind, input, want] of cases) {
    const got = await run[kind](input);
    rows.push({ id: `${id}-${lang}`, ok: got === want ? 'ja' : `NEIN (${got})` });
  }
  await c.close();
} catch (e) {
  rows.push({ id: `formen-${lang}`, ok: `Fehler: ${e.message.split('\n')[0]}` });
}

console.table(rows.map(r => ({ ...r, ok: r.ok ?? (r.alive === r.want && !r.moved && (r.want || !r.created) ? 'ja' : 'NEIN') })));
console.log(JSON.stringify(stats));
if (errors.length) console.log('Fehler:', errors);
await ctx.close();
server.close();
