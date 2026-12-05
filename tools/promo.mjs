import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const cookie = `data:image/svg+xml;base64,${readFileSync(at('docs/img/cookie.svg')).toString('base64')}`;
const img = (lang, name) => pathToFileURL(at(`.cache/store/${lang}/${name}-light.png`)).href;

const copy = {
  de: {
    brand: 'Schild',
    made: 'Entwickelt in Deutschland. Für deine Privatsphäre.',
    slides: [
      ['Alle Blocker. Eine Erweiterung.', 'Werbung, Tracker, Cookie-Banner, heimliche Pop-ups, Betrugsseiten und gefährliche Downloads. Alles in Schild.', 'hero', true],
      ['Klick auf Play. Kein neuer Tab.', 'Unsichtbare Flächen über Videoplayern öffnen keine Werbetabs mehr. Wolltest du das Fenster doch, reicht ein Klick.', 'trap'],
      ['Falsches PayPal? Schild merkt es.', 'Nachgemachte Adressen von Banken, Shops und Paketdiensten fallen auf, auch mit Buchstaben aus fremden Alphabeten. Geprüft wird auf deinem Gerät.', 'fake'],
      ['Downloads mit Rückfrage.', 'Programme und getarnte Dateien wie rechnung.pdf.exe warten, bis du entscheidest.', 'download'],
      ['DNS mit Filter, direkt im Menü.', 'Einmal eine kleine Datei starten, dann wechselst du zwischen AdGuard DNS, DNS4EU, Mullvad und Quad9 mit einem Klick. Nur unter Windows.', 'dnspanel', true],
    ],
  },
  en: {
    brand: 'Shield',
    made: 'Developed in Germany. Built for your privacy.',
    slides: [
      ['Every blocker. One extension.', 'Ads, trackers, cookie banners, sneaky pop-ups, scam sites and risky downloads. All in Shield.', 'hero', true],
      ['Click play. No new tab.', 'Invisible layers over video players no longer open ad tabs. If you did want the window, one click opens it.', 'trap'],
      ['Fake PayPal? Shield notices.', 'Look-alike addresses of banks, shops and parcel services stand out, even with letters from other alphabets. The check runs on your device.', 'fake'],
      ['Downloads that ask first.', 'Programs and disguised files like invoice.pdf.exe wait until you decide.', 'download'],
      ['Filtering DNS, right in the menu.', 'Run one small file once, then switch between AdGuard DNS, DNS4EU, Mullvad and Quad9 in one click. Windows only.', 'dnspanel', true],
    ],
  },
};

const css = `
@font-face { font-family: Flex; font-weight: 100 1000; src: url(fonts/flex-latin.woff2) format('woff2') }
@font-face { font-family: Flex; font-weight: 100 1000; src: url(fonts/flex-latin-ext.woff2) format('woff2'); unicode-range: U+0100-024F, U+1E00-1EFF }
:root { color-scheme: light; font: 400 22px/1.5 Flex, sans-serif; color: var(--on-surface) }
* { box-sizing: border-box; margin: 0 }
body { width: var(--w); height: var(--h); overflow: hidden; background: var(--surface-container-low); display: grid; grid-template-columns: 1fr 1.08fr; align-items: center; gap: 24px; padding: 0 64px 0 80px }
h1 { font-variation-settings: 'ROND' 100; font-weight: 600; font-size: 60px; line-height: 1.04; letter-spacing: -.03em; text-wrap: balance }
p { margin-top: 24px; color: var(--on-surface-variant); text-wrap: pretty }
.made { display: inline-flex; align-items: center; gap: 10px; margin: 0 0 28px; padding: 7px 18px 7px 10px; border-radius: 24px; background: var(--surface-container-high); font-size: 16px; font-weight: 500; color: var(--on-surface) }
.flag { width: 24px; height: 16px; border-radius: 4px; background: linear-gradient(#000 33.3%, #d00 0 66.6%, #fc0 0) }
.brand { display: flex; align-items: center; gap: 12px; margin-bottom: 40px; font-variation-settings: 'ROND' 100; font-weight: 600; font-size: 28px }
.brand img { width: 40px }
.art { position: relative; height: 100%; display: grid; place-items: center }
.art::before { content: ''; position: absolute; width: 640px; aspect-ratio: 1; background: var(--primary-container); mask: url(${cookie}) center / contain no-repeat; opacity: .9 }
.art img { position: relative; border-radius: 24px; box-shadow: 0 2px 4px #0001, 0 28px 60px -18px color-mix(in srgb, var(--primary) 45%, #0005) }
.hero .back { position: absolute; width: 300px; translate: -110px 26px; rotate: -7deg }
.hero .front { width: 316px; translate: 90px -8px; rotate: 3deg }
.tile { display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 14px; padding: 0; grid-template-columns: none; text-align: center; background: var(--primary-container); color: var(--on-primary-container) }
.tile img { width: 96px }
.tile h1 { font-size: 40px }
.tile b { font-size: 20px; font-weight: 500; opacity: .85 }
`;

const art = (lang, kind) => kind === 'hero'
  ? `<div class="art hero"><img class="back" src="${img(lang, 'popup-sonne')}"><img class="front" src="${img(lang, 'popup')}"></div>`
  : `<div class="art"><img src="${img(lang, kind)}" style="width:${{ trap: 560, download: 440, block: 520, dns: 600, fake: 540, dnspanel: 400 }[kind]}px"></div>`;

const slide = (lang, [h, p, kind, made]) => `
  <div>${made ? `<p class="made"><span class="flag"></span>${copy[lang].made}</p>` : `<div class="brand"><img src="img/logo.svg">${copy[lang].brand}</div>`}
  <h1>${h}</h1><p>${p}</p></div>${art(lang, kind)}`;

const browser = await chromium.launch({ channel: 'chromium' });
const shoot = async (file, w, h, body, cls = '') => {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.goto(pathToFileURL(at('docs/index.html')).href);
  await page.setContent(`<!doctype html><html data-seed="meer"><link rel="stylesheet" href="theme.css"><style>${css}</style><body class="${cls}" style="--w:${w}px;--h:${h}px">${body}`);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: file, type: 'png' });
  await page.close();
};

for (const lang of Object.keys(copy)) {
  const out = at(`store/${lang}`);
  mkdirSync(out, { recursive: true });
  for (const [i, s] of copy[lang].slides.entries()) await shoot(`${out}/screenshot-${i + 1}.png`, 1280, 800, slide(lang, s));
  await shoot(`${out}/promo-small.png`, 440, 280, `<img src="img/logo.svg"><h1>${copy[lang].brand}</h1><b>${copy[lang].slides[0][0]}</b>`, 'tile');
  await shoot(`${out}/promo-marquee.png`, 1400, 560, slide(lang, copy[lang].slides[0]));
}
await browser.close();
