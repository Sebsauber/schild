import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const UBOL = '2026.1204.2038';
const EXTRA = ['annoyances-cookies', 'annoyances-notifications', 'adguard-spyware-url'];

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const read = p => JSON.parse(readFileSync(p, 'utf8'));
const engine = at(`.cache/ubol/${UBOL}`), dist = at('dist');
const tar = (...a) => execFileSync(process.platform === 'win32' ? `${process.env.SystemRoot}/System32/tar.exe` : 'tar', a);

if (!existsSync(engine)) {
  mkdirSync(engine, { recursive: true });
  const res = await fetch(`https://github.com/uBlockOrigin/uBOL-home/releases/download/${UBOL}/uBOLite_${UBOL}.chromium.zip`);
  writeFileSync(`${engine}.zip`, Buffer.from(await res.arrayBuffer()));
  tar('-xf', `${engine}.zip`, '-C', engine);
}

rmSync(dist, { recursive: true, force: true });
cpSync(engine, dist, { recursive: true });
for (const f of ['_metadata', 'README.md']) rmSync(`${dist}/${f}`, { recursive: true, force: true });
cpSync(at('src'), dist, { recursive: true, filter: f => !/[\\/]\.[^\\/]*$/.test(f) });
cpSync(at('helper/dns.ps1'), `${dist}/app/dns.ps1`);

const base = read(`${engine}/manifest.json`), own = read(at('src/manifest.json'));
const rules = base.declarative_net_request.rule_resources;
const details = read(`${dist}/rulesets/ruleset-details.json`);

// Schild's own link list (tools/links.txt): tracking parameters the AdGuard list misses, in the same form as AdGuard's rules
const lines = readFileSync(at('tools/links.txt'), 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => l.split(/\s+/));
const adguard = new Set(read(`${dist}/rulesets/main/adguard-spyware-url.json`).filter(r => !r.condition.requestDomains && !r.condition.initiatorDomains)
  .flatMap(r => r.action.redirect?.transform?.queryTransform?.removeParams ?? []));
for (const [p, ...d] of lines) if (!d.length && adguard.has(p)) console.warn(`tools/links.txt: AdGuard strips ${p} by now, the line can go`);
writeFileSync(`${dist}/rulesets/main/schild-links.json`, JSON.stringify(lines.map(([p, ...d], i) => ({
  id: i + 1,
  action: { type: 'redirect', redirect: { transform: { queryTransform: { removeParams: [p] } } } },
  condition: { urlFilter: `^${p}=`, resourceTypes: ['image', 'main_frame', 'sub_frame', 'xmlhttprequest'], ...d.length && { requestDomains: d } },
}))));
rules.push({ id: 'schild-links', enabled: true, path: '/rulesets/main/schild-links.json' });
details.push({ id: 'schild-links', name: 'Schild – Link-Tracker', group: 'privacy', enabled: true, homeURL: 'https://github.com/Sebsauber/schild',
  filters: { total: lines.length, accepted: lines.length, rejected: 0 }, rules: { total: lines.length, plain: lines.length, regex: 0, rejected: 0 }, css: { generic: 0, specific: 0 } });
for (const r of [...rules, ...details]) r.enabled ||= EXTRA.includes(r.id);

const skip = {};
for (const { id, path } of rules) {
  const ids = read(dist + path).filter(r => !['block', 'redirect'].includes(r.action.type)).map(r => r.id);
  if (ids.length) skip[id] = ids;
}

const { author, short_name, ...rest } = base;
writeFileSync(`${dist}/manifest.json`, JSON.stringify({ ...rest, ...own, permissions: [...new Set([...base.permissions, ...own.permissions])] }, null, 1));
writeFileSync(`${dist}/rulesets/ruleset-details.json`, JSON.stringify(details));
// Cookie banners are hidden, never answered: drop the cookie list's scriptlets, which click "accept" or "reject"
// and plant consent cookies on some sites. Its CSS hiding and network rules stay.
const scriptlets = read(`${dist}/rulesets/scriptlet-details.json`).filter(([id]) => id !== 'annoyances-cookies');
writeFileSync(`${dist}/rulesets/scriptlet-details.json`, JSON.stringify(scriptlets));
for (const world of ['main', 'isolated']) rmSync(`${dist}/rulesets/scripting/scriptlet/${world}/annoyances-cookies.js`, { force: true });
writeFileSync(`${dist}/app/skip.json`, JSON.stringify(skip));

for (const f of readdirSync(at('i18n'))) {
  const dir = `${dist}/_locales/${f.slice(0, -5)}`, file = `${dir}/messages.json`;
  const msgs = Object.fromEntries(Object.entries(read(at(`i18n/${f}`))).map(([k, message]) => [`s_${k}`, { message }]));
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify({ ...existsSync(file) && read(file), ...msgs }));
}
const fallback = Object.fromEntries(Object.entries(read(at('i18n/en.json'))).map(([k, message]) => [`s_${k}`, { message }]));
for (const l of readdirSync(`${dist}/_locales`)) {
  const file = `${dist}/_locales/${l}/messages.json`, msgs = read(file);
  if (!msgs.s_name) writeFileSync(file, JSON.stringify({ ...msgs, ...fallback }));
}

if (process.argv.includes('--zip')) {
  const zip = at(`schild-${own.version}.zip`);
  rmSync(zip, { force: true });
  tar('-a', '-cf', zip, '-C', dist, ...readdirSync(dist));
  const { key, ...store } = read(`${dist}/manifest.json`);
  writeFileSync(`${dist}/manifest.json`, JSON.stringify(store, null, 1));
  rmSync(at(`schild-store-${own.version}.zip`), { force: true });
  tar('-a', '-cf', at(`schild-store-${own.version}.zip`), '-C', dist, ...readdirSync(dist));
  writeFileSync(`${dist}/manifest.json`, JSON.stringify({ ...store, key }, null, 1));
  const entries = tar('-tf', at(`schild-store-${own.version}.zip`)).toString().split(/\r?\n/);
  if (!entries.includes('manifest.json')) throw new Error('store zip: manifest.json is not at the root');
  const need = [...JSON.stringify(store).matchAll(/__MSG_(\w+)__/g)].map(m => m[1].toLowerCase());
  for (const l of readdirSync(`${dist}/_locales`)) {
    const has = new Set(Object.keys(read(`${dist}/_locales/${l}/messages.json`)).map(k => k.toLowerCase()));
    const gap = need.filter(k => !has.has(k));
    if (gap.length) throw new Error(`store zip: locale ${l} lacks ${gap.join(', ')}`);
  }
  rmSync(at('schild-dns.zip'), { force: true });
  tar('-a', '-cf', at('schild-dns.zip'), '-C', at('helper'), ...readdirSync(at('helper')));
  console.log(zip);
}
