import { DNS, ask, bind, conf, host, newer, save, site, t, windows } from './lib.js';

const $ = id => document.getElementById(id);
const fmt = n => (n ?? 0).toLocaleString();
const ring = a => `polygon(${Array.from({ length: 120 }, (_, i) => {
  const w = i * Math.PI / 60, r = 50 - a + a * Math.cos(9 * w);
  return `${50 + r * Math.cos(w)}% ${50 + r * Math.sin(w)}%`;
})})`;

const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
const web = /^https?:/.test(tab.url), name = site(host(tab.url));
const c = await conf();

const paint = () => {
  const off = c.allow.includes(name);
  document.body.classList.toggle('off', off || !web);
  $('power').style.setProperty('--shape', ring(off || !web ? 0 : 4));
  $('power').title = t(off ? 'resume' : 'pause');
  $('state').textContent = t(!web ? 'nothing' : off ? 'paused' : 'protected');
};

const render = async fresh => {
  const matched = fresh === true && web ? await chrome.declarativeNetRequest.getMatchedRules({}).then(r => r.rulesMatchedInfo, () => null) : null;
  const { tab: now, days } = await chrome.runtime.sendMessage({ what: 'schild:stats', tab: tab.id, matched });
  for (const k of ['ads', 'pop', 'risk']) $(k).textContent = fmt(now[k]);
  const extra = [['cookies', 'cookies'], ['links', 'links']].filter(([k]) => now[k] > 0);
  $('extra').hidden = !extra.length;
  $('extra').replaceChildren(`${t('extraHead')} `, ...extra.flatMap(([k, label], i) => [...i ? [' · '] : [], h('b', { textContent: fmt(now[k]) }), ` ${t(label)}`]));
  const d = days[new Date().toLocaleDateString('sv')] ?? {};
  $('today').textContent = t('today', fmt(['ads', 'cookies', 'links', 'pop', 'risk'].reduce((a, k) => a + (d[k] ?? 0), 0)));
};

$('site').textContent = web ? name : t('brand');
$('power').disabled = !web;
$('power').onclick = async () => {
  const off = !c.allow.includes(name);
  c.allow = off ? [...c.allow, name] : c.allow.filter(x => x !== name);
  paint();
  await save({ allow: c.allow });
  const level = off ? 0 : await chrome.runtime.sendMessage({ what: 'getDefaultFilteringMode' });
  await chrome.runtime.sendMessage({ what: 'setFilteringMode', hostname: name, level });
  chrome.tabs.reload(tab.id);
};

const VERSION = chrome.runtime.getManifest().version;
const updates = async () => {
  const { schildUpdate: u = {} } = await chrome.storage.local.get('schildUpdate');
  const red = newer(u.critical, VERSION), ready = newer(u.available, VERSION);
  $('update').dataset.dot = red ? 'red' : ready ? 'orange' : '';
  $('update').title = t(red ? 'updCritical' : ready ? 'updReady' : 'update');
  $('alert').hidden = !red;
  return red;
};
$('update').onclick = $('alert').onclick = async () => {
  const red = await updates(), note = $('note');
  note.hidden = false;
  note.textContent = t('updChecking');
  const status = await chrome.runtime.sendMessage({ what: 'schild:update' });
  note.textContent = status === 'update_available' ? t('updInstall')
    : red && status !== 'error' ? t('updPending')
    : status === 'no_update' ? t('updLatest', VERSION)
    : t(status === 'throttled' ? 'updLater' : 'updFail');
};

bind(c);

const h = (tag, props, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const icon = name => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.classList.add('i');
  s.innerHTML = `<use href="icons.svg#${name}"/>`;
  return s;
};
const panel = $('dnspanel'), row = $('dnsrow');
const open = (show, animate) => {
  const swap = () => {
    panel.hidden = !show;
    row.ariaExpanded = show;
    document.body.classList.toggle('dnsview', show);
    // release the held height only once the overview is back, or the window shrinks for a frame and jumps
    if (!show) document.body.style.minHeight = '';
  };
  if (!animate || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return swap();
  // keep the window its size, so Chrome does not jump the frame while the views swap
  if (show) document.body.style.minHeight = `${document.body.offsetHeight}px`;
  document.documentElement.classList.toggle('closing', !show);
  document.startViewTransition(swap);
};
const label = () => $('dns').textContent = c.dns ? DNS.find(d => d.url === c.dns)?.name ?? host(c.dns) : t('off');
let helper = null, waiting = 0;

const choose = async url => {
  const r = await ask({ url });
  if (!r) return (helper = null, dnsPanel());
  await save({ dns: c.dns = r.url ?? '' });
  label();
  panel.querySelector('.wait').hidden = false;
};

const watch = () => {
  clearInterval(waiting);
  waiting = setInterval(async () => {
    const r = await ask({});
    if (!r) return;
    clearInterval(waiting);
    helper = r;
    await save({ dns: c.dns = r.url ?? '' });
    label();
    dnsPanel(true);
  }, 1500);
};

const dnsPanel = fresh => {
  panel.className = '';
  if (!helper) {
    panel.className = 'setup';
    return panel.replaceChildren(
      h('div', {}, h('b', { textContent: t('dnsSetupHead') }), h('p', { textContent: t('dnsSetupText') })),
      h('div', { className: 'row' },
        h('button', {
          className: 'btn', onclick: async () => {
            await chrome.runtime.sendMessage({ what: 'schild:dnsSetup' });
            panel.replaceChildren(h('b', { textContent: t('dnsSetupHead') }), h('ol', { className: 'steps' }, ...['dnsStep1', 'dnsStep2', 'dnsStep3'].map(k => h('li', { textContent: t(k) }))));
            watch();
          },
        }, icon('download'), t('dnsSetupBtn')),
        h('button', { className: 'btn flat', textContent: t('dnsLater'), onclick: () => (save({ dnsLater: true }), open(false, true)) }),
      ),
    );
  }
  const list = [...DNS, { name: t('off'), url: '', info: t('dnsOff') }];
  if (c.dns && !DNS.some(d => d.url === c.dns)) list.splice(-1, 0, { name: host(c.dns), url: c.dns, info: c.dns });
  panel.replaceChildren(
    h('div', { className: 'dnsgrid', onchange: e => choose(e.target.value) }, ...list.map(d => h('label', { title: d.info },
      h('input', { type: 'radio', name: 'dns', value: d.url, checked: d.url === c.dns }), h('span', { textContent: d.name })))),
    h('div', { className: 'wait row', hidden: !fresh },
      h('p', { textContent: t('dnsWait') }),
      h('button', { className: 'btn tonal', textContent: t('dnsNow'), onclick: () => chrome.tabs.create({ url: 'chrome://policy' }) })),
  );
};

label();
row.onclick = () => open(panel.hidden, true);
(async () => {
if (!await windows()) {
  row.onclick = () => (panel.replaceChildren(h('p', { textContent: t('dnsNoWin') })), open(panel.hidden, true));
} else {
  helper = await ask({});
  if (helper && (helper.url ?? '') !== c.dns) save({ dns: c.dns = helper.url ?? '' }).then(label);
  dnsPanel();
  if (!helper && !c.dnsLater) open(true);
}
})();

const fit = () => {
  document.body.classList.remove('tight');
  document.body.classList.toggle('tight', document.body.getBoundingClientRect().bottom > 600);
};
new ResizeObserver(fit).observe(document.body);

paint();
render(true);
updates();
chrome.storage.session.onChanged.addListener(() => render());
chrome.tabs.onUpdated.addListener((id, { status }) => id === tab.id && status === 'complete' && render(true));
chrome.storage.local.onChanged.addListener(ch => ch.schildUpdate && updates());
