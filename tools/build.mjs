import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const UBOL = '2026.1218.1630';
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
writeFileSync(`${dist}/app/data/known.txt`, readFileSync(at('src/app/data/known.bin')).toString('base64'));
rmSync(`${dist}/app/data/known.bin`);

const base = read(`${engine}/manifest.json`), own = read(at('src/manifest.json'));
const rules = base.declarative_net_request.rule_resources;
const details = read(`${dist}/rulesets/ruleset-details.json`);

// Shield's own link list (tools/links.txt): tracking parameters the AdGuard list misses, in the same form as AdGuard's rules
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
details.push({ id: 'schild-links', name: 'Shield – Link-Tracker', group: 'privacy', enabled: true, homeURL: 'https://github.com/Sebsauber/schild',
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
// Some consent pages are the whole page, not a banner over it. uBOL hides them only because its scriptlet
// answers them, which Shield dropped above; hiding them alone leaves a blank page the user cannot get past.
const WALLS = ['consent.youtube.com'];
const cookieCss = `${dist}/rulesets/scripting/specific/annoyances-cookies.json`;
const cc = read(cookieCss);
for (const h of WALLS) {
  const i = cc.hostnames.indexOf(h);
  if (i < 0) throw new Error(`annoyances-cookies: ${h} not found, check WALLS`);
  cc.hostnames.splice(i, 1);
  cc.selectorListRefs.splice(i, 1);
}
writeFileSync(cookieCss, JSON.stringify(cc));

// Sites where uBOL's trusted-prevent-dom-bypass carries the protected functions into every new frame itself.
// There, MAIN-world scripts skip Chrome's origin fallback: otherwise Chrome tries to run them in sandboxed
// about:blank frames (YouTube makes one) from inside uBOL's DOM proxy, and chrome://extensions lists the
// blocked attempt ("Blocked script execution in 'about:blank'") as an error of Shield.
const mainDir = `${dist}/rulesets/scripting/scriptlet/main`;
const fnRefs = readFileSync(`${mainDir}/scriptlet-begin.js`, 'utf8').match(/functionRefs = \/\* \d+ \*\/ \[([^\]]+)\]/)[1].split(',');
const bypass = fnRefs.indexOf('trustedPreventDomBypass');
if (bypass < 0) throw new Error('scriptlet-begin.js: trustedPreventDomBypass not found');
const direct = new Set();
for (const f of readdirSync(mainDir).filter(f => f.endsWith('.js') && !/^(scriptlet-begin|scriptlet-end|ubol-tests)\.js$/.test(f))) {
  const s = readFileSync(`${mainDir}/${f}`, 'utf8');
  const arr = name => JSON.parse(s.match(new RegExp(`const ${name} = /\\* \\d+ \\*/ (\\[.*?\\]);\\n`))?.[1] ?? '[]');
  const lists = new Set(arr('arglists').map((l, i) => JSON.parse(`[${l}]`)[0] === bypass ? i : -1).filter(i => i >= 0));
  const refs = arr('arglistRefs');
  arr('scriptletHostnames').forEach((h, i) => {
    if (/^[a-z0-9.-]+\.[a-z]+$/.test(h) && JSON.parse(`[${refs[i]}]`).some(r => lists.has(r))) direct.add(h);
  });
}
writeFileSync(`${dist}/app/direct.json`, JSON.stringify([...direct].sort()));

const loadsRemoteScript = s => /createElement\(\s*["'`]script/i.test(s) && /https?:\/\//i.test(s);
for (const world of ['main', 'isolated']) {
  const dir = `${dist}/rulesets/scripting/scriptlet/${world}`;
  for (const f of readdirSync(dir)) {
    let s = readFileSync(`${dir}/${f}`, 'utf8');
    const line = name => s.match(new RegExp(`const ${name} = /\\* \\d+ \\*/ (\\[.*?\\]);\\n`))?.[1];
    const args = JSON.parse(line('args') ?? '[]');
    const remote = new Set(args.map((a, i) => loadsRemoteScript(a) ? i : -1).filter(i => i >= 0));
    if (!remote.size) continue;
    const lists = JSON.parse(line('arglists')).map(l => JSON.parse(`[${l}]`).slice(1).some(i => remote.has(i)) ? '' : l);
    for (const [name, value] of [['arglists', lists], ['args', args.map((a, i) => remote.has(i) ? '' : a)]]) {
      const old = line(name);
      s = s.replace(old, () => JSON.stringify(value));
    }
    writeFileSync(`${dir}/${f}`, s);
    console.log(`${world}/${f}: ${remote.size} filters that load a remote script left out`);
  }
}
const REMOTE_SCRIPT = [
  /\.src\s*=\s*\\*["'`](?:https?:)?\/\/[^"'`\\]+\.m?js/i,
  /createElement\(\\*["'`]script\\*["'`]\)[^\n]{0,300}?https?:\/\//i,
];
for (const f of readdirSync(dist, { recursive: true }).filter(f => /\.(m?js|html)$/.test(f))) {
  const s = readFileSync(`${dist}/${f}`, 'utf8');
  for (const rx of REMOTE_SCRIPT) if (rx.test(s)) throw new Error(`${f}: loads a remote script: ${s.match(rx)[0].slice(0, 200)}`);
}

const patch = (file, from, to) => {
  const path = `${dist}/${file}`, s = readFileSync(path, 'utf8'), n = s.split(from).length - 1;
  if (n !== 1) throw new Error(`${file}: patch anchor found ${n} times, expected once`);
  writeFileSync(path, s.replace(from, () => to));
};
patch('js/scripting-manager.js', `        if ( excludeMatches.length !== 0 ) {
            directive.excludeMatches = excludeMatches;
        }
`, `        if ( excludeMatches.length !== 0 ) {
            directive.excludeMatches = excludeMatches;
        }
        // Shield: no origin fallback for MAIN-world scriptlets on the sites in /app/direct.json (see tools/build.mjs)
        if ( world === 'MAIN' ) {
            const all = directive.matches.includes('<all_urls>');
            const hosts = directive.matches.map(m => ut.hostnameFromMatch(m));
            const direct = ${JSON.stringify([...direct].sort())}
                .filter(h => all || hosts.some(d => h === d || h.endsWith(\`.\${d}\`)))
                .map(h => \`*://\${h}/*\`);
            if ( direct.length !== 0 ) {
                directive.excludeMatches = [ ...excludeMatches, ...direct ];
                const twin = { ...directive, id: 'scriptlets-main-direct', matches: direct, matchOriginAsFallback: false };
                if ( excludeMatches.length !== 0 ) { twin.excludeMatches = excludeMatches; } else { delete twin.excludeMatches; }
                context.toAdd.push(twin);
            }
        }
`);
const strings = f => Object.fromEntries(Object.entries({ ...read(at(`i18n/${f}`)), lang: f.slice(0, -5).replace('_', '-') }).map(([k, message]) => [`s_${k}`, { message }]));
for (const f of readdirSync(at('i18n'))) {
  const dir = `${dist}/_locales/${f.slice(0, -5)}`, file = `${dir}/messages.json`;
  const msgs = strings(f);
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify({ ...existsSync(file) && read(file), ...msgs }));
}
const fallback = strings('en.json');
for (const l of readdirSync(`${dist}/_locales`)) {
  const file = `${dist}/_locales/${l}/messages.json`, msgs = read(file);
  if (!msgs.s_name) writeFileSync(file, JSON.stringify({ ...msgs, ...fallback }));
}

if (process.argv.includes('--zip')) {
  const zip = at(`shield-${own.version}.zip`);
  rmSync(zip, { force: true });
  tar('-a', '-cf', zip, '-C', dist, ...readdirSync(dist));
  const { key, ...store } = read(`${dist}/manifest.json`);
  writeFileSync(`${dist}/manifest.json`, JSON.stringify(store, null, 1));
  rmSync(at(`shield-store-${own.version}.zip`), { force: true });
  tar('-a', '-cf', at(`shield-store-${own.version}.zip`), '-C', dist, ...readdirSync(dist));
  writeFileSync(`${dist}/manifest.json`, JSON.stringify({ ...store, key }, null, 1));
  const entries = tar('-tf', at(`shield-store-${own.version}.zip`)).toString().split(/\r?\n/);
  if (!entries.includes('manifest.json')) throw new Error('store zip: manifest.json is not at the root');
  // Opera and Opera GX (addons.opera.com) ignore Chrome's DNS policy and keep Safe Browsing to their own switch, so the
  // DNS helper and the two permissions behind it do nothing there, and Opera's review turns down unused files and permissions
  const OPERA_DROP = ['nativeMessaging', 'privacy'];
  const opera = at(`shield-opera-${own.version}.zip`), stage = at('.cache/opera-package');
  rmSync(stage, { recursive: true, force: true });
  cpSync(dist, stage, { recursive: true });
  writeFileSync(`${stage}/manifest.json`, JSON.stringify({ ...store, permissions: store.permissions.filter(p => !OPERA_DROP.includes(p)) }, null, 1));
  rmSync(`${stage}/app/dns.ps1`);
  // Opera's store wants a translated name and description for each language a package ships (uBlock Origin leaves its
  // untranslated ones out of its Opera build too), so languages that only carry our English fallback stay out
  const ours = readdirSync(at('i18n')).map(f => f.slice(0, -5));
  for (const l of readdirSync(`${stage}/_locales`)) if (!ours.includes(l) && !l.startsWith('en')) rmSync(`${stage}/_locales/${l}`, { recursive: true });
  // Opera's uploader only takes known file types, so the CodeMirror license notices get a .txt ending
  for (const f of readdirSync(`${stage}/lib/codemirror`)) if (f.endsWith('.LICENSE')) renameSync(`${stage}/lib/codemirror/${f}`, `${stage}/lib/codemirror/${f}.txt`);
  rmSync(opera, { force: true });
  execFileSync('python', ['-I', at('tools/zipdir.py'), stage, opera]);
  const inOpera = tar('-tf', opera).toString().split(/\r?\n/).filter(Boolean);
  if (!inOpera.includes('manifest.json') || inOpera.includes('app/dns.ps1')) throw new Error('opera zip: manifest.json is not at the root, or app/dns.ps1 is still inside');
  if (inOpera.some(n => n.endsWith('/') || /\.(LICENSE|bin|wasm)$/.test(n))) throw new Error('opera zip: folder entries, or files of a type Opera turns down (.LICENSE, .bin, .wasm)');
  const shipped = [...new Set(inOpera.filter(n => n.startsWith('_locales/')).map(n => n.split('/')[1]))];
  const untranslated = shipped.filter(l => !ours.includes(l) && !l.startsWith('en'));
  if (untranslated.length || !shipped.includes('en')) throw new Error(`opera zip: untranslated languages ${untranslated.join(', ')} or no en`);
  const om = JSON.parse(tar('-xOf', opera, 'manifest.json').toString());
  if (om.key || OPERA_DROP.some(p => om.permissions.includes(p))) throw new Error('opera zip: the manifest still carries the key or a Chrome-only permission');
  const need = [...JSON.stringify(store).matchAll(/__MSG_(\w+)__/g)].map(m => m[1].toLowerCase());
  for (const l of readdirSync(`${dist}/_locales`)) {
    const has = new Set(Object.keys(read(`${dist}/_locales/${l}/messages.json`)).map(k => k.toLowerCase()));
    const gap = need.filter(k => !has.has(k));
    if (gap.length) throw new Error(`store zip: locale ${l} lacks ${gap.join(', ')}`);
  }
  rmSync(at('shield-dns.zip'), { force: true });
  tar('-a', '-cf', at('shield-dns.zip'), '-C', at('helper'), ...readdirSync(at('helper')));
  console.log(zip);
}
