import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { register, unregister } from './host.mjs';

const at = p => fileURLToPath(new URL(p, import.meta.url));
const out = process.argv[2] ?? at('../docs/img');
const SCHEMES = ['light', 'dark'];
const server = createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://x'), f = at(`test${pathname}`);
  if (pathname.endsWith('.exe')) return res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment' }).end(Buffer.alloc(65536));
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  res.end(f.endsWith('.html') && existsSync(f) ? readFileSync(f) : '<!doctype html><title>x</title>');
}).listen(8765);

const profile = at('../.cache/shots');
rmSync(profile, { recursive: true, force: true });
mkdirSync(`${profile}/Default`, { recursive: true });
writeFileSync(`${profile}/Default/Preferences`, JSON.stringify({ download: { default_directory: at('../.cache/dl'), prompt_for_download: false } }));
mkdirSync(out, { recursive: true });
register();
const lang = process.argv[3] ?? 'de';
const ctx = await chromium.launchPersistentContext(profile, {
  channel: 'chromium', deviceScaleFactor: 2, locale: lang,
  args: [`--lang=${lang}`, '--host-resolver-rules=MAP filmabend.example 127.0.0.1:8765',`--disable-extensions-except=${at('../dist')}`, `--load-extension=${at('../dist')}`],
});
const sw = ctx.serviceWorkers()[0] ?? await ctx.waitForEvent('serviceworker');
const ext = `chrome-extension://${new URL(sw.url()).host}/`;
const snap = async (page, name, scheme, clip) => {
  const { width, height } = page.viewportSize();
  clip ??= { x: 0, y: 0, width, height: Math.min(height, Math.ceil(await page.evaluate(() => document.documentElement.getBoundingClientRect().height))) };
  await page.screenshot({ path: `${out}/${name}-${scheme}.png`, clip });
  console.log(name, scheme, Math.round(clip.width), Math.round(clip.height));
};

const site = await ctx.newPage();
await site.setViewportSize({ width: 480, height: 340 });
// the tracking parameters show the link cleaning in the popup
await site.goto('http://filmabend.example/trap.html?utm_source=newsletter&fbclid=IwAR0demo');
await site.waitForTimeout(1500);
await site.mouse.click(240, 140);
await site.waitForTimeout(700);
for (const s of SCHEMES) {
  await site.emulateMedia({ colorScheme: s });
  await site.waitForTimeout(300);
  await snap(site, 'trap', s, { x: 0, y: 0, width: 480, height: 340 });
}

const open = async (path, w, h, s, seed) => {
  const page = await ctx.newPage();
  await page.emulateMedia({ colorScheme: s });
  await page.setViewportSize({ width: w, height: h });
  await sw.evaluate(() => chrome.tabs.query({ url: 'http://filmabend.example/*' }).then(([t]) => chrome.tabs.update(t.id, { active: true })));
  await page.goto(ext + path);
  if (seed) await page.evaluate(v => { localStorage.seed = v; location.reload(); }, seed);
  await page.waitForTimeout(1500);
  return page;
};
for (const s of SCHEMES) {
  const opt = await open('app/options.html', 1100, 3000, s);
  const radio = opt.locator('label', { hasText: 'AdGuard DNS' });
  if (!await radio.locator('input').isChecked()) await radio.click().then(() => opt.waitForTimeout(1500));
  const box = await opt.locator('#dnslist').boundingBox(), end = await opt.locator('#dnslist > label').nth(4).boundingBox();
  await snap(opt, 'dns', s, { x: box.x - 16, y: box.y - 16, width: box.width + 32, height: end.y + end.height - box.y + 24 });
  await opt.close();
  for (const [name, seed] of [['popup'], ['popup-sonne', 'sonne']]) {
    const page = await open('app/popup.html', 340, 600, s, seed);
    await snap(page, name, s);
    await page.evaluate(() => localStorage.removeItem('seed'));
    await page.close();
  }
  const panel = await open('app/popup.html', 340, 1000, s);
  await panel.waitForFunction(() => document.querySelector('#dnspanel .dnsgrid'));
  // a background tab plays no transitions, the panel would stay at its starting opacity
  await panel.bringToFront();
  await panel.click('#dnsrow');
  await panel.waitForTimeout(1200);
  const row = await panel.locator('#dnsrow').boundingBox(), body = await panel.locator('#dnspanel').boundingBox();
  await snap(panel, 'dnspanel', s, { x: 0, y: row.y - 12, width: 340, height: body.y + body.height - row.y + 24 });
  await panel.close();
  const block = await open('strictblock.html#https://free-codec-update.example/setup.exe?campaign=play&id=4417', 620, 620, s);
  await snap(block, 'block', s);
  await block.close();
  const fake = await open(`app/fake.html#${encodeURIComponent('http://xn--pypal-4ve.com/signin')}`, 620, 620, s);
  await snap(fake, 'fake', s);
  await fake.close();
}

await (await ctx.newCDPSession(site)).send('Browser.setDownloadBehavior', { behavior: 'default' });
for (const s of SCHEMES) {
  const prompt = ctx.waitForEvent('page', { predicate: p => p.url().includes('download.html') });
  await site.evaluate(() => { location.href = '/setup.exe'; });
  const win = await prompt;
  await win.emulateMedia({ colorScheme: s });
  await win.setViewportSize({ width: 420, height: 400 });
  await win.waitForTimeout(800);
  await snap(win, 'download', s);
  await win.click('#drop');
}

await ctx.close();
server.close();
unregister();
