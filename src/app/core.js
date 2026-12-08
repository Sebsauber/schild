import { un } from './fix.js';
import { DNS, RISKY, TWIN, conf, host, newer, save, site, t } from './lib.js';
import { has, lookupKeys } from './threats.js';
import { DATA, bundledData, kitVerdict, pageVerdict, ready, reloadData, shopVerdict, twin, usableData } from './twin.js';

const RISK = /^(ublock-badware|urlhaus-full|_session)$/;
const COOKIE = /^annoyances-cookies$/;
const TRACK = /^(adguard-spyware-url|schild-links)$/;
const hints = new Map();
const wait = ms => new Promise(r => setTimeout(r, ms));

// Sites where uBOL's dom-bypass protection carries scripts into new frames itself (built by tools/build.mjs).
// The guard skips the origin fallback there, like uBOL's MAIN-world scriptlets.
let direct;
const directHosts = () => direct ??= fetch('/app/direct.json').then(r => r.json()).catch(() => []);

async function syncNow() {
  const c = await conf();
  await Promise.all(['schild-guard', 'schild-guard-direct'].map(id => un({ ids: [id] }).catch(() => {})));
  if (c.guard) {
    const allow = c.allow.flatMap(h => [`*://${h}/*`, `*://*.${h}/*`]), near = (await directHosts()).map(h => `*://${h}/*`);
    const guard = { js: ['app/guard.js'], world: 'MAIN', runAt: 'document_start', allFrames: true };
    await chrome.scripting.registerContentScripts([
      { ...guard, id: 'schild-guard', matchOriginAsFallback: true, matches: ['<all_urls>'], excludeMatches: [...allow, ...near] },
      ...near.length ? [{ ...guard, id: 'schild-guard-direct', matches: near, excludeMatches: allow }] : [],
    ]);
  }
  const n = chrome.contentSettings.notifications;
  await (c.notif ? n.set({ primaryPattern: '<all_urls>', setting: 'block' }) : n.clear({}));
}
// One run at a time: two overlapping runs would both register schild-guard, and the second fails with "Duplicate script ID"
let syncing = Promise.resolve();
const sync = () => (syncing = syncing.then(syncNow).catch(() => {}));

let loading, timer, skip;
const state = () => loading ??= Promise.all([chrome.storage.local.get('schildDays'), chrome.storage.session.get(['schildTabs', 'schildMark'])])
  .then(([a, b]) => ({ days: a.schildDays ?? {}, tabs: b.schildTabs ?? {}, mark: b.schildMark ?? { t: 0, keys: [] } }));

const persist = s => {
  clearTimeout(timer);
  timer = setTimeout(() => chrome.storage.local.set({ schildDays: Object.fromEntries(Object.entries(s.days).slice(-60)) })
    .then(() => chrome.storage.session.set({ schildTabs: s.tabs, schildMark: s.mark })), 800);
};

async function count(tab, k, by = 1) {
  const s = await state(), day = (s.days[new Date().toLocaleDateString('sv')] ??= {});
  day[k] = (day[k] ?? 0) + by;
  if (tab >= 0) (s.tabs[tab] ??= {})[k] = (s.tabs[tab][k] ?? 0) + by;
  persist(s);
}

// Store builds cannot use onRuleMatchedDebug (unpacked only), so every count comes from getMatchedRules.
// Chrome allows it 20 times in 10 minutes (calls from a user gesture, like opening the popup, are free).
// So one call fetches the matches of all tabs, Shield keeps its own tally of calls, and when the budget is
// spent it waits for an alarm. Matches stay readable for at least five minutes, so nothing is lost.
const QUOTA = 18, WINDOW = 10 * 60e3, ALARM = 'schild:count';
let queue = Promise.resolve();

async function kind({ rulesetId: set, ruleId: id }, dyn) {
  skip ??= fetch('/app/skip.json').then(r => r.json()).then(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new Set(v)])));
  const type = !set.startsWith('_') ? (await skip)[set]?.has(id) ? '' : 'block'
    : (dyn[set] ??= Object.fromEntries((await chrome.declarativeNetRequest[set === '_session' ? 'getSessionRules' : 'getDynamicRules']()).map(r => [r.id, r.action.type])))[id];
  return /block|redirect/.test(type) ? RISK.test(set) ? 'risk' : COOKIE.test(set) ? 'cookies' : TRACK.test(set) ? 'links' : 'ads' : '';
}

// Counts each match once: into the day, and into its tab when it belongs to the page now open there.
// When a tab moves on to another page, Chrome files the old page's matches under tab -1, same time stamp.
async function record(matched) {
  const s = await state(), dyn = {}, key = m => `${m.rule.rulesetId}:${m.rule.ruleId}:${m.timeStamp}`;
  const fresh = matched.filter(m => m.timeStamp > s.mark.t || (m.timeStamp === s.mark.t && !s.mark.keys.includes(key(m))));
  for (const m of fresh) {
    const k = await kind(m.rule, dyn), now = s.tabs[m.tabId], mine = now && m.timeStamp >= (now.since ?? 0);
    if (k === 'cookies') { if (mine) now.net = true; }
    else if (k) await count(mine ? m.tabId : -1, k);
  }
  const top = Math.max(s.mark.t, ...fresh.map(m => m.timeStamp));
  s.mark = { t: top, keys: matched.filter(m => m.timeStamp === top).map(key) };
  persist(s);
}

const later = async when => {
  const a = await chrome.alarms.get(ALARM);
  if (!a || a.scheduledTime > when) chrome.alarms.create(ALARM, { when });
};

// matched: handed over by the popup. Without it Shield asks Chrome itself, if the budget allows.
function tally(matched) {
  return queue = queue.then(async () => {
    if (!matched) {
      const { schildCalls = [] } = await chrome.storage.session.get('schildCalls');
      const calls = schildCalls.filter(t => Date.now() - t < WINDOW);
      if (calls.length >= QUOTA) return later(calls[0] + WINDOW + 1e3).then(() => false);
      await chrome.storage.session.set({ schildCalls: [...calls, Date.now()] });
      try { matched = (await chrome.declarativeNetRequest.getMatchedRules({})).rulesMatchedInfo; }
      catch { return later(Date.now() + 60e3).then(() => false); }
    }
    await record(matched);
    return true;
  }).catch(() => false);
}

async function sum(tab) {
  const [c, t] = await Promise.all([conf(), chrome.tabs.get(tab).catch(() => null)]);
  if (!t?.active) return later(Date.now() + 60e3);
  if (!/^https?:/.test(t.url) || c.allow.includes(site(host(t.url)))) return;
  const counted = await tally(), now = ((await state()).tabs[tab] ??= {});
  if (!now.cookies && await chrome.tabs.sendMessage(tab, { what: 'schild:cmp', net: !!now.net }, { frameId: 0 }).catch(() => 0)) await count(tab, 'cookies');
  const total = ['ads', 'cookies', 'links', 'pop', 'risk'].reduce((a, k) => a + (now[k] ?? 0), 0);
  // a deferred count would make the note late or wrong, so it is left out for that page
  if (!counted || !c.toast || !total || now.shown) return;
  now.shown = true;
  chrome.tabs.sendMessage(tab, { what: 'schild:sum', ads: now.ads, cookies: now.cookies, links: now.links, pop: now.pop, risk: now.risk }, { frameId: 0 }).catch(() => {});
}

const hint = (tab, url) => hints.set(tab, [...(hints.get(tab) ?? []).filter(x => Date.now() - x.t < 1e4), { url, t: Date.now() }]);
const hinted = (tab, url) => (hints.get(tab) ?? []).some(x => Date.now() - x.t < 1e4 && (x.url === url || host(x.url) === host(url)));

async function blocked(tab, url) {
  count(tab, 'pop');
  const [{ schildLog = [] }, src, c] = await Promise.all([chrome.storage.local.get('schildLog'), chrome.tabs.get(tab).catch(() => ({})), conf()]);
  chrome.storage.local.set({ schildLog: [{ t: Date.now(), from: host(src.url), url }, ...schildLog].slice(0, 40) });
  if (c.hint) chrome.tabs.sendMessage(tab, { what: 'schild:toast', url }, { frameId: 0 }).catch(() => {});
}

// Lists of reported phishing and malware addresses (tools/threats.mjs builds them on the branch "threats"): the large
// phishing list twice a day, the small fresh list with what turned up since every 15 minutes, malware every six hours.
// Only hashes come down; the check runs here and sends nothing about the pages you visit.
// exempt.bin (branch "exempt", tools/exempt.mjs, daily) names the real sites that show a phishing kit sign for honest reasons.
const THREATS = 'https://raw.githubusercontent.com/Sebsauber/schild/threats/';
const LISTS = {
  'phish.bin': { why: 'list', every: 10 * 36e5 }, 'fresh.bin': { why: 'list', every: 14 * 6e4 },
  'malware.bin': { why: 'malware', every: 5 * 36e5 },
  'exempt.bin': { base: 'https://raw.githubusercontent.com/Sebsauber/schild/exempt/', every: 20 * 36e5 },
};
const lists = {}, src = name => (LISTS[name].base ?? THREATS) + name;

async function load(name) {
  if (!lists[name]) {
    const r = await (await caches.open('schild-threats')).match(src(name)).catch(() => null);
    lists[name] = r ? new Uint32Array(await r.arrayBuffer()) : new Uint32Array(0);
  }
  return lists[name];
}

async function threats() {
  const c = await conf();
  if (!c.fake && !c.downloads && !c.shop) return;
  const [cache, { schildThreats: m = {} }] = await Promise.all([caches.open('schild-threats'), chrome.storage.local.get('schildThreats')]);
  for (const [name, { every }] of Object.entries(LISTS)) {
    if (Date.now() - (m[name] ?? 0) < every) continue;
    try {
      // no-cache: the browser asks with the ETag and gets "304 not modified" when nothing changed
      const r = await fetch(src(name), { cache: 'no-cache', credentials: 'omit' });
      if (!r.ok) continue;
      const buf = await r.arrayBuffer();
      if (buf.byteLength % 8) continue;
      await cache.put(src(name), new Response(buf));
      lists[name] = new Uint32Array(buf);
      m[name] = Date.now();
    } catch {}
  }
  // Fake-site data (brands, real sites, hand checked exceptions, rule lists), built daily on main by the Action
  // "Fake-site data". Both files are checked together; a pair that does not fit is tried again in two hours.
  if (Date.now() - (m.data ?? 0) >= 20 * 36e5) {
    try {
      const rs = await Promise.all(['brands.json', 'known.bin'].map(f => fetch(DATA + f, { cache: 'no-cache', credentials: 'omit' })));
      if (rs.every(r => r.ok)) {
        const [text, known] = await Promise.all([rs[0].text(), rs[1].arrayBuffer()]);
        const [[own], d] = await Promise.all([bundledData(), JSON.parse(text)]);
        const fits = usableData(d, known, own);
        if (fits) {
          await Promise.all([cache.put(DATA + 'brands.json', new Response(text)), cache.put(DATA + 'known.bin', new Response(known))]);
          reloadData();
        }
        m.data = Date.now() - (fits ? 0 : 18 * 36e5);
      }
    } catch {}
  }
  await chrome.storage.local.set({ schildThreats: m });
}

async function listed(url) {
  if (!/^https?:/.test(url ?? '')) return null;
  const keys = lookupKeys(url);
  for (const [name, { why }] of Object.entries(LISTS).filter(([, l]) => l.why)) {
    const l = await load(name);
    if (l.length && keys.some(k => has(l, k))) return why;
  }
  return null;
}

async function inspect({ id, filename, url, finalUrl }) {
  const c = await conf();
  const bad = c.downloads && (await listed(finalUrl || url) ?? (finalUrl && finalUrl !== url ? await listed(url) : null));
  if (!bad && !RISKY.test(filename)) return;
  await chrome.downloads.pause(id).catch(() => {});
  const h = host(finalUrl || url);
  if (!bad && (!c.downloads || !TWIN.test(filename) && c.trusted.some(t => h === t || h.endsWith('.' + t)))) return chrome.downloads.resume(id).catch(() => {});
  chrome.windows.create({ url: `app/download.html#${id}${bad ? ':bad' : ''}`, type: 'popup', width: 420, height: 440 });
}

const IDS = ['gjocngjlfbmaiimpedidpboeaeojikgm', 'oigohghjldnnlelljdmkbgfomccfclka'];
const echo = s => s.replace(/[\^&|<>]/g, '^$&').replace(/%/g, '%%');

async function setup() {
  const ps1 = (await (await fetch('/app/dns.ps1')).text()).replace(/\r?\n/g, '\r\n');
  const origins = [...new Set([chrome.runtime.id, ...IDS])].map(id => `"chrome-extension://${id}/"`).join(',');
  const lines = [
    '@echo off',
    'setlocal',
    'set "D=%LOCALAPPDATA%\\Shield"',
    'if not exist "%D%" mkdir "%D%"',
    'more +LINES "%~f0" > "%D%\\dns.ps1"',
    '> "%D%\\dns.cmd" echo @powershell -NoProfile -ExecutionPolicy Bypass -File "%%~dp0dns.ps1"',
    `> "%D%\\host.json" echo {"name":"de.schild.dns","description":"Shield DNS","path":"dns.cmd","type":"stdio","allowed_origins":[${origins}]}`,
    '> "%D%\\uninstall.cmd" echo @reg delete "HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\de.schild.dns" /f ^>nul 2^>^&1',
    '>> "%D%\\uninstall.cmd" echo @reg delete "HKCU\\Software\\Policies\\Google\\Chrome" /v DnsOverHttpsMode /f ^>nul 2^>^&1',
    '>> "%D%\\uninstall.cmd" echo @reg delete "HKCU\\Software\\Policies\\Google\\Chrome" /v DnsOverHttpsTemplates /f ^>nul 2^>^&1',
    'chcp 65001 >nul',
    'reg add "HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\de.schild.dns" /ve /d "%D%\\host.json" /f >nul || goto fail',
    'reg add "HKCU\\Software\\Policies\\Google\\Chrome" /v DnsOverHttpsMode /d automatic /f >nul || goto fail',
    `reg add "HKCU\\Software\\Policies\\Google\\Chrome" /v DnsOverHttpsTemplates /d "${DNS[0].url}" /f >nul || goto fail`,
    'echo.',
    `echo ${echo(t('cmdDone'))}`,
    'goto end',
    ':fail',
    `echo ${echo(t('cmdFail'))}`,
    ':end',
    'echo.',
    `echo ${echo(t('cmdKey'))}`,
    'pause >nul',
    'exit /b',
  ];
  const text = lines.join('\r\n').replace('LINES', lines.length) + '\r\n' + ps1;
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return chrome.downloads.download({ url: `data:application/octet-stream;base64,${btoa(bin)}`, filename: 'Shield-DNS.cmd', conflictAction: 'overwrite' });
}

const FEED ='https://sebsauber.github.io/schild/update.json';
const VERSION = chrome.runtime.getManifest().version;
let want = false;

async function mark(patch) {
  const { schildUpdate: u = {} } = await chrome.storage.local.get('schildUpdate');
  const next = { ...u, ...patch }, red = newer(next.critical, VERSION);
  if (red || next.badge) {
    chrome.action.setBadgeBackgroundColor({ color: '#ba1a1a' });
    chrome.action.setBadgeTextColor({ color: '#ffffff' });
    chrome.action.setBadgeText({ text: red ? '!' : '' });
  }
  await chrome.storage.local.set({ schildUpdate: { ...next, badge: red } });
  return next;
}

async function upgrade() {
  want = true;
  try { return (await chrome.runtime.requestUpdateCheck()).status; } catch { return 'error'; }
}

async function feed(force) {
  const [c, { schildUpdate: u = {} }] = await Promise.all([conf(), chrome.storage.local.get('schildUpdate')]);
  if (!c.feed) return u.critical && mark({ critical: '' });
  if (!force && Date.now() - (u.checked ?? 0) < 20 * 36e5) return;
  try {
    const { critical = '' } = await (await fetch(FEED, { cache: 'no-store', credentials: 'omit' })).json();
    await mark({ critical: String(critical), checked: Date.now() });
    if (newer(critical, VERSION)) upgrade();
  } catch {}
}

async function daily() {
  if (!await chrome.alarms.get('schild:feed')) chrome.alarms.create('schild:feed', { periodInMinutes: 360 });
  // create() replaces an alarm of the same name, so installs from before 1.5.0 move from hourly to 15 minutes
  if ((await chrome.alarms.get('schild:threats'))?.periodInMinutes !== 15) chrome.alarms.create('schild:threats', { periodInMinutes: 15 });
  feed();
  threats();
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  sync();
  if (reason === 'install') chrome.runtime.openOptionsPage();
  await mark({ available: '' });
  daily();
});
chrome.runtime.onStartup.addListener(() => { sync(); daily(); });
chrome.alarms.onAlarm.addListener(({ name }) => name === 'schild:feed' ? feed() : name === 'schild:threats' ? threats() : name === ALARM && tally());
chrome.runtime.onUpdateAvailable.addListener(async ({ version }) => {
  const u = await mark({ available: version });
  if (want || newer(u.critical, VERSION)) chrome.runtime.reload();
});
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local' || !ch.schild) return;
  sync();
  if (ch.schild.newValue?.feed !== ch.schild.oldValue?.feed) feed(true);
  if (ch.schild.newValue?.fake && !ch.schild.oldValue?.fake || ch.schild.newValue?.shop && !ch.schild.oldValue?.shop) threats();
});

chrome.webNavigation.onCreatedNavigationTarget.addListener(async ({ sourceTabId: from, tabId, url }) => {
  const [c, src] = await Promise.all([conf(), chrome.tabs.get(from).catch(() => ({}))]);
  const s = site(host(src.url));
  if (!c.guard || !/^https?:/.test(src.url) || c.allow.includes(s) || site(host(url)) === s) return;
  for (let i = 0; i < 8 && !hinted(from, url); i++) await wait(50);
  if (hinted(from, url)) return;
  chrome.tabs.remove(tabId).catch(() => {});
  chrome.tabs.update(from, { active: true }).catch(() => {});
  blocked(from, url);
});

// A reported or look-alike address: show the warning instead. Runs before the page loads, and once more when it commits,
// because a short link or a redirect (bit.ly -> phishing page) only shows its real target then.
async function stop(tabId, url) {
  if (!/^https?:/.test(url)) return false;
  const h = host(url), [c, { schildFakeOk: ok = [] }] = await Promise.all([conf(), chrome.storage.session.get('schildFakeOk')]);
  if (!c.fake || ok.includes(h) || c.allow.includes(site(h))) return false;
  const why = await listed(url);
  if (why) {
    const { schildFakeWhy: seen = {} } = await chrome.storage.session.get('schildFakeWhy');
    await chrome.storage.session.set({ schildFakeWhy: { ...seen, [h]: { name: '', home: '', why } } });
  }
  if (!why && (await ready(), !twin(h))) return false;
  count(tabId, 'risk');
  chrome.tabs.update(tabId, { url: chrome.runtime.getURL(`app/fake.html#${encodeURIComponent(url)}`) }).catch(() => {});
  return true;
}

chrome.webNavigation.onBeforeNavigate.addListener(async ({ tabId, frameId, timeStamp, url }) => {
  if (frameId !== 0 || tabId < 0) return;
  if (await stop(tabId, url)) return;
  const s = await state();
  s.tabs[tabId] = { since: Math.floor(timeStamp) };
  persist(s);
});
// Sourcepoint, the consent tool of most large German publishers: hide its window and undo the scroll lock, without answering it.
const CONSENT_CSS = '[id^="sp_message_container_"]{display:none!important}'
  + 'html.sp-message-open,html.sp-message-open body{overflow:auto!important;height:auto!important;position:static!important}';
chrome.webNavigation.onCommitted.addListener(async ({ tabId, frameId, url, transitionQualifiers: q = [] }) => {
  if (frameId !== 0 || !/^https?:/.test(url)) return;
  if (q.includes('server_redirect') || q.includes('client_redirect')) if (await stop(tabId, url)) return;
  const c = await conf();
  if (!c.allow.includes(site(host(url)))) chrome.scripting.insertCSS({ target: { tabId, frameIds: [0] }, css: CONSENT_CSS, origin: 'USER' }).catch(() => {});
});
chrome.webNavigation.onCompleted.addListener(({ tabId, frameId }) => frameId === 0 && setTimeout(() => sum(tabId), 2500));
chrome.tabs.onRemoved.addListener(async id => delete (await state()).tabs[id]);

chrome.downloads.onDeterminingFilename.addListener((item, suggest) => {
  if (item.byExtensionId === chrome.runtime.id) return suggest({ filename: 'Shield-DNS.cmd', conflictAction: 'overwrite' });
  inspect(item).finally(() => suggest());
  return true;
});

// The page asked for a secret: decide with the brand data whether it is dressed up as someone else.
const judge = async (tab, ev) => {
  if (!tab || !/^https?:/.test(tab.url)) return;
  const h = host(tab.url), [c, { schildFakeOk: ok = [], schildFakeWhy: why = {} }] = await Promise.all([conf(), chrome.storage.session.get(['schildFakeOk', 'schildFakeWhy'])]);
  if (!c.fake || ok.includes(h) || c.allow.includes(site(h))) return;
  await ready();
  const exempt = await load('exempt.bin');
  const verdict = pageVerdict(h, ev) ?? kitVerdict(h, ev, (s, reg) => has(exempt, `${s}:${reg}`));
  if (!verdict) return;
  await chrome.storage.session.set({ schildFakeWhy: { ...why, [h]: verdict } });
  count(tab.id, 'risk');
  chrome.tabs.update(tab.id, { url: chrome.runtime.getURL(`app/fake.html#${encodeURIComponent(tab.url)}`) }).catch(() => {});
};

// A shop with the signs of a fake shop: a yellow hint on the page, never a block, because these signs are less certain
// than those of phishing. "Hide" holds for this browser session, "trust this shop" for good.
const shopJudge = async (tab, ev) => {
  if (!tab || !/^https?:/.test(tab.url)) return;
  const h = host(tab.url), s = site(h);
  const [c, { schildShopOk: ok = [] }, { schildShopTrust: trust = [] }] = await Promise.all([conf(), chrome.storage.session.get('schildShopOk'), chrome.storage.local.get('schildShopTrust')]);
  if (!c.shop || c.allow.includes(s) || ok.includes(s) || trust.includes(s)) return;
  await ready();
  const exempt = await load('exempt.bin');
  const verdict = shopVerdict(h, ev, (sign, reg) => has(exempt, `${sign}:${reg}`));
  // no imprint linked here: the page asks the shop's own server once per session (signals.js imprintProbe)
  if (verdict?.signs.includes('noimprint')) {
    const { schildImprint: seen = {} } = await chrome.storage.session.get('schildImprint');
    seen[s] ??= await chrome.tabs.sendMessage(tab.id, { what: 'schild:imprint' }, { frameId: 0 }).catch(() => null);
    if (seen[s] == null) return;
    await chrome.storage.session.set({ schildImprint: seen });
    if (seen[s]) verdict.signs = verdict.signs.filter(x => x !== 'noimprint');
    if (!verdict.signs.length) return;
  }
  // a hint stops nothing, so it does not count as a stopped danger
  if (verdict) chrome.tabs.sendMessage(tab.id, { what: 'schild:shopHint', ...verdict }, { frameId: 0 }).catch(() => {});
};
const remember = async (area, key, value) => {
  const { [key]: list = [] } = await chrome.storage[area].get(key);
  await chrome.storage[area].set({ [key]: [...new Set([...list, value])].slice(-2000) });
};

chrome.runtime.onMessage.addListener((m, { tab }, reply) => {
  switch (m.what) {
    case 'schild:shop': shopJudge(tab, m); break;
    case 'schild:shopOk': remember('session', 'schildShopOk', site(host(tab.url))); break;
    case 'schild:shopTrust': remember('local', 'schildShopTrust', site(host(tab.url))); break;
    case 'schild:hint': hint(tab.id, m.url); break;
    case 'schild:blocked': blocked(tab.id, m.url); break;
    case 'schild:open':
      hint(tab.id, m.url);
      chrome.tabs.create({ url: m.url, index: tab.index + 1, openerTabId: tab.id });
      break;
    case 'schild:allow':
      conf().then(c => save({ allow: [...new Set([...c.allow, site(host(tab.url))])] }));
      break;
    case 'schild:page': judge(tab, m); break;
    case 'schild:link': count(tab.id, 'links'); break;
    case 'schild:fakeOk':
      chrome.storage.session.get('schildFakeOk').then(({ schildFakeOk: ok = [] }) => chrome.storage.session.set({ schildFakeOk: [...ok, m.host] })).then(() => reply(true));
      return true;
    case 'schild:dnsSetup':
      setup().then(reply, e => reply({ error: String(e) }));
      return true;
    case 'schild:update':
      chrome.storage.local.get('schildUpdate').then(async ({ schildUpdate: u = {} }) => {
        if (!newer(u.available, VERSION)) return reply(await upgrade());
        reply('update_available');
        chrome.runtime.reload();
      });
      return true;
    case 'schild:stats':
      (m.matched ? tally(m.matched) : Promise.resolve()).then(state).then(s => reply({ tab: s.tabs[m.tab] ?? {}, days: s.days }));
      return true;
  }
});
