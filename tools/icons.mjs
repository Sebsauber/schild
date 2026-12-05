import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(`../src/img/${p}`, import.meta.url));
const logo = readFileSync(at('logo.svg'), 'utf8');
const grey = logo.replace('#1b6969', '#6f7979').replace('#3c9b97', '#a3adac').replace('#e0fffe', '#f4f4f4');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [svg, suffix, sizes] of [[logo, '', [16, 32, 64, 128, 512]], [grey, '_off', [16, 32, 64, 128]]]) {
  for (const n of sizes) {
    await page.setViewportSize({ width: n, height: n });
    await page.setContent(`<style>*{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`);
    await page.screenshot({ path: at(`icon_${n}${suffix}.png`), omitBackground: true });
  }
}
await browser.close();
