import { un } from './fix.js';
import { RISKY, TWIN, conf, host, newer, save, site } from './lib.js';

const RISK = /^(ublock-badware|urlhaus-full|_session)$/;
const hints = new Map();
const wait = ms => new Promise(r => setTimeout(r, ms));

async function sync() {
  const c = await conf();
  await un({ ids: ['schild-guard'] }).catch(() => {});
  if (c.guard) await chrome.scripting.registerContentScripts([{
    id: 'schild-guard', js: ['app/guard.js'], world: 'MAIN', runAt: 'document_start', allFrames: true, matchOriginAsFallback: true,
    matches: ['<all_urls>'], excludeMatches: c.allow.flatMap(h => [`*://${h}/*`, `*://*.${h}/*`]),
  }]);
  const n = chrome.contentSettings.notifications;
  c.notif ? n.set({ primaryPattern: '<all_urls>', setting: 'block' }) : n.clear({});
}

let loading, timer, skip;
const state = () => loading ??= Promise.all([chrome.storage.local.get('schildDays'), chrome.storage.session.get('schildTabs')])
  .then(([a, b]) => ({ days: a.schildDays ?? {}, tabs: b.schildTabs ?? {} }));

async function count(tab, k) {
  const s = await state(), day = (s.days[new Date().toLocaleDateString('sv')] ??= {});
  day[k] = (day[k] ?? 0) + 1;
  if (tab >= 0) (s.tabs[tab] ??= {})[k] = (s.tabs[tab][k] ?? 0) + 1;
  clearTimeout(timer);
  timer = setTimeout(() => chrome.storage.local.set({ schildDays: Object.fromEntries(Object.entries(s.days).slice(-60)) })
    .then(() => chrome.storage.session.set({ schildTabs: s.tabs })), 800);
}

const hint = (tab, url) => hints.set(tab, [...(hints.get(tab) ?? []).filter(x => Date.now() - x.t < 1e4), { url, t: Date.now() }]);
const hinted = (tab, url) => (hints.get(tab) ?? []).some(x => Date.now() - x.t < 1e4 && (x.url === url || host(x.url) === host(url)));

async function blocked(tab, url) {
  count(tab, 'pop');
  const [{ schildLog = [] }, src, c] = await Promise.all([chrome.storage.local.get('schildLog'), chrome.tabs.get(tab).catch(() => ({})), conf()]);
  chrome.storage.local.set({ schildLog: [{ t: Date.now(), from: host(src.url), url }, ...schildLog].slice(0, 40) });
  if (c.hint) chrome.tabs.sendMessage(tab, { what: 'schild:toast', url }, { frameId: 0 }).catch(() => {});
}

async function inspect({ id, filename, url, finalUrl }) {
  if (!RISKY.test(filename)) return;
  const [c] = await Promise.all([conf(), chrome.downloads.pause(id).catch(() => {})]), h = host(finalUrl || url);
  if (!c.downloads || !TWIN.test(filename) && c.trusted.some(t => h === t || h.endsWith('.' + t))) return chrome.downloads.resume(id).catch(() => {});
  chrome.windows.create({ url: `app/download.html#${id}`, type: 'popup', width: 420, height: 440 });
}

const FEED = 'https://sebsauber.github.io/schild/update.json';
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
  feed();
}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  sync();
  if (reason === 'install') chrome.runtime.openOptionsPage();
  await mark({ available: '' });
  daily();
});
chrome.runtime.onStartup.addListener(() => { sync(); daily(); });
chrome.alarms.onAlarm.addListener(({ name }) => name === 'schild:feed' && feed());
chrome.runtime.onUpdateAvailable.addListener(async ({ version }) => {
  const u = await mark({ available: version });
  if (want || newer(u.critical, VERSION)) chrome.runtime.reload();
});
chrome.storage.onChanged.addListener((ch, area) => {
  if (area !== 'local' || !ch.schild) return;
  sync();
  if (ch.schild.newValue?.feed !== ch.schild.oldValue?.feed) feed(true);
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

chrome.webNavigation.onCommitted.addListener(async ({ tabId, frameId }) => frameId === 0 && delete (await state()).tabs[tabId]);
chrome.tabs.onRemoved.addListener(async id => delete (await state()).tabs[id]);

chrome.declarativeNetRequest.onRuleMatchedDebug?.addListener(async ({ request, rule: { rulesetId: set, ruleId: id } }) => {
  const dnr = chrome.declarativeNetRequest;
  skip ??= fetch('/app/skip.json').then(r => r.json()).then(o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, new Set(v)])));
  const type = set.startsWith('_') ? (await dnr[set === '_session' ? 'getSessionRules' : 'getDynamicRules']({ ruleIds: [id] }))[0]?.action.type
    : (await skip)[set]?.has(id) ? '' : 'block';
  if (/block|redirect/.test(type)) count(request.tabId, RISK.test(set) ? 'risk' : 'ads');
});

chrome.downloads.onDeterminingFilename.addListener((item, suggest) => { inspect(item).finally(() => suggest()); return true; });

chrome.runtime.onMessage.addListener((m, { tab }, reply) => {
  switch (m.what) {
    case 'schild:hint': hint(tab.id, m.url); break;
    case 'schild:blocked': blocked(tab.id, m.url); break;
    case 'schild:open':
      hint(tab.id, m.url);
      chrome.tabs.create({ url: m.url, index: tab.index + 1, openerTabId: tab.id });
      break;
    case 'schild:allow':
      conf().then(c => save({ allow: [...new Set([...c.allow, site(host(tab.url))])] }));
      break;
    case 'schild:update':
      chrome.storage.local.get('schildUpdate').then(async ({ schildUpdate: u = {} }) => {
        if (!newer(u.available, VERSION)) return reply(await upgrade());
        reply('update_available');
        chrome.runtime.reload();
      });
      return true;
    case 'schild:stats':
      state().then(s => reply({ tab: s.tabs[m.tab] ?? {}, days: s.days }));
      return true;
  }
});
