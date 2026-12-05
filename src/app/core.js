import { un } from './fix.js';
import { RISKY, TWIN, conf, host, save, site } from './lib.js';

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

chrome.runtime.onInstalled.addListener(({ reason }) => {
  sync();
  if (reason === 'install') chrome.runtime.openOptionsPage();
});
chrome.runtime.onStartup.addListener(sync);
chrome.storage.onChanged.addListener((ch, area) => area === 'local' && ch.schild && sync());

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
    case 'schild:stats':
      state().then(s => reply({ tab: s.tabs[m.tab] ?? {}, days: s.days }));
      return true;
  }
});
