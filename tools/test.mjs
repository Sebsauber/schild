import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
const ctx = await chromium.launchPersistentContext(profile, {
  channel: 'chromium',
  headless: !flag('--show'),
  ignoreDefaultArgs: ['--disable-popup-blocking'],
  args: flag('--bare') ? [] : [`--disable-extensions-except=${at('../dist')}`, `--load-extension=${at('../dist')}`],
});
const sw = flag('--bare') ? null : ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker');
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

const opt = sw && await fresh();
if (sw) {
  await opt.goto(`chrome-extension://${new URL(sw.url()).host}/app/options.html`);
  await opt.locator('label', { hasText: 'Benachrichtigungen sperren' }).click();
  await opt.waitForTimeout(800);
  const { setting } = await sw.evaluate(() => chrome.contentSettings.notifications.get({ primaryUrl: 'https://example.com/' }));
  rows.push({ id: 'mitteilungen', ok: setting === 'block' ? 'ja' : `NEIN (${setting})` });
}
if (sw) try {
  register();
  const step = async (id, act, want) => {
    await act();
    await opt.waitForTimeout(1500);
    rows.push({ id, ok: policy() === want ? 'ja' : `NEIN (${policy() || 'leer'})` });
  };
  await opt.reload();
  await opt.waitForTimeout(1500);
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

await fresh('ads.html');
// the count is read 2.5 s after the load event, as in a store build
await new Promise(r => setTimeout(r, 4500));
const stats = sw && await sw.evaluate(async () => {
  const [t] = await chrome.tabs.query({ url: '*://a.localhost/ads.html' });
  const { schildTabs = {} } = await chrome.storage.session.get('schildTabs');
  return { tab: schildTabs[t?.id], scripts: (await chrome.scripting.getRegisteredContentScripts()).map(s => s.id) };
});
rows.push({ id: 'werbezähler', ok: stats?.tab?.ads > 0 ? 'ja' : 'NEIN' });

console.table(rows.map(r => ({ ...r, ok: r.ok ?? (r.alive === r.want && !r.moved && (r.want || !r.created) ? 'ja' : 'NEIN') })));
console.log(JSON.stringify(stats));
if (errors.length) console.log('Fehler:', errors);
await ctx.close();
server.close();
