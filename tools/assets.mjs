import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(`../src/app/${p}`, import.meta.url));
const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36' };
const ICONS = 'settings shield block bug_report web_asset_off dns download chevron_right open_in_new pause play_arrow notifications_off palette check add delete close warning arrow_back favorite tune public dark_mode light_mode routine info verified_user filter_list extension code refresh update storefront feedback send'.split(' ');

const css = await (await fetch('https://fonts.googleapis.com/css2?family=Google+Sans+Flex:opsz,wght,ROND@6..144,100..1000,0..100&display=swap', { headers: UA })).text();
mkdirSync(at('fonts'), { recursive: true });
let faces = '';
for (const [, subset, body] of css.matchAll(/\/\* (latin(?:-ext)?) \*\/\s*(@font-face \{[^}]+\})/g)) {
  const url = body.match(/url\((.+?)\)/)[1];
  writeFileSync(at(`fonts/flex-${subset}.woff2`), Buffer.from(await (await fetch(url)).arrayBuffer()));
  faces += body.replace(url, `flex-${subset}.woff2`).replace("'Google Sans Flex'", 'Flex') + '\n';
}
writeFileSync(at('fonts/fonts.css'), faces);

const symbols = await Promise.all(ICONS.map(async name => {
  const [, path] = (await (await fetch(`https://fonts.gstatic.com/s/i/short-term/release/materialsymbolsrounded/${name}/fill1/24px.svg`)).text()).match(/<path d="([^"]+)"/);
  return `<symbol id="${name}" viewBox="0 -960 960 960"><path d="${path}"/></symbol>`;
}));
writeFileSync(at('icons.svg'), `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join('')}</svg>\n`);
