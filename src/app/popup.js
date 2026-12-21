import { BROWSER, BROWSER_VERSION, DNS, OPERA, ask, bind, conf, count, host, newer, save, settings, site, t, windows } from './lib.js';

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

let counts = {};
const render = async fresh => {
  const matched = fresh === true && web ? await chrome.declarativeNetRequest.getMatchedRules({}).then(r => r.rulesMatchedInfo, () => null) : null;
  const { tab: now, days } = await chrome.runtime.sendMessage({ what: 'schild:stats', tab: tab.id, matched });
  counts = Object.fromEntries(['ads', 'pop', 'risk', 'cookies', 'links'].map(k => [k, now[k] ?? 0]));
  preview();
  for (const k of ['ads', 'pop', 'risk']) $(k).textContent = fmt(now[k]);
  const extra = [['cookies', 'Cookies'], ['links', 'Links']].filter(([k]) => now[k] > 0);
  $('extra').hidden = !extra.length;
  $('extra').replaceChildren(`${t('extraHead')} `, ...extra.flatMap(([k, key], i) => [...i ? [' · '] : [], ...count(key, now[k], n => h('b', { textContent: fmt(n) }))]));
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
const VIEWS = { dns: [panel, row], report: [$('reportpanel'), $('reportrow')] };
const open = (view, show, animate) => {
  const set = on => {
    for (const [name, [p, r]] of Object.entries(VIEWS)) {
      const it = on && name === view;
      p.hidden = !it;
      r.ariaExpanded = it;
      document.body.classList.toggle(`${name}view`, it);
    }
  };
  const was = !VIEWS[view][0].hidden;
  if (!animate || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    set(show);
    document.body.style.minHeight = '';
    return Promise.resolve();
  }
  // Chrome skips a view transition when the popup window changes size, so the window takes the taller
  // of both views before the swap (measured in one layout, never painted) and only settles afterwards
  const before = document.body.offsetHeight;
  set(show);
  const after = document.body.offsetHeight;
  set(was);
  document.body.style.minHeight = `${Math.max(before, after)}px`;
  document.documentElement.classList.toggle('closing', !show);
  const vt = document.startViewTransition(() => set(show));
  vt.finished.finally(() => {
    if (!show) document.body.style.minHeight = '';
  });
  return vt.updateCallbackDone;
};
const label = () => $('dns').textContent = c.dns ? DNS.find(d => d.url === c.dns)?.name ?? host(c.dns) : t('off');
let helper = null, waiting = 0;

// Opera: the address goes into its own settings by hand; Shield copies it and opens that page
const operaWait = async (url, copy) => {
  const copied = !!url && await copy;
  const box = panel.querySelector('.wait');
  box.replaceChildren(
    h('b', { textContent: t(url ? 'dnsOperaHead' : 'dnsOperaOffHead') }),
    url
      ? h('ol', { className: 'steps' }, h('li', {}, t(copied ? 'dnsOpera1' : 'dnsOperaAddr'), h('code', { textContent: url })), h('li', { textContent: t('dnsOpera2') }), h('li', { textContent: t('dnsOpera3') }))
      : h('p', { textContent: t('dnsOperaOff') }),
    h('div', { className: 'row' }, h('button', { className: 'btn tonal', textContent: t('settings'), onclick: () => settings('system') })),
  );
  box.hidden = false;
};

const choose = async url => {
  if (OPERA) {
    // copy first, while the click still counts as the user's
    const copy = url ? navigator.clipboard.writeText(url).then(() => true, () => false) : null;
    await save({ dns: c.dns = url });
    label();
    dnsPanel();
    return operaWait(url, copy);
  }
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
  if (!helper && !OPERA) {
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
        h('button', { className: 'btn flat', textContent: t('dnsLater'), onclick: () => (save({ dnsLater: true }), open('dns', false, true)) }),
      ),
    );
  }
  const list = [...DNS, { name: t('off'), url: '', info: t(OPERA ? 'dnsOffOpera' : 'dnsOff') }];
  if (c.dns && !DNS.some(d => d.url === c.dns)) list.splice(-1, 0, { name: host(c.dns), url: c.dns, info: c.dns });
  const first = OPERA && !c.dns;
  panel.replaceChildren(
    ...first ? [h('div', {}, h('b', { textContent: t('dnsSetupHead') }), h('p', { textContent: t('dnsSetupOpera') }))] : [],
    h('div', { className: 'dnsgrid', onchange: e => choose(e.target.value) }, ...list.map(d => h('label', { title: d.info },
      h('input', { type: 'radio', name: 'dns', value: d.url, checked: d.url === c.dns }), h('span', { textContent: d.name })))),
    OPERA
      ? h('div', { className: 'wait opera', hidden: true })
      : h('div', { className: 'wait row', hidden: !fresh },
        h('p', { textContent: t('dnsWait') }),
        h('button', { className: 'btn tonal', textContent: t('dnsNow'), onclick: () => chrome.tabs.create({ url: 'chrome://policy' }) })),
    ...first && !c.dnsLater ? [h('div', { className: 'row' },
      h('button', { className: 'btn flat', textContent: t('dnsLater'), onclick: () => (save({ dnsLater: true }), open('dns', false, true)) }))] : [],
  );
};

label();
row.onclick = () => open('dns', panel.hidden, true);
// the warning page asks for the report form directly when its "warning wrong?" link was used
const { schildReportOpen: wanted } = await chrome.storage.session.get('schildReportOpen');
(async () => {
if (OPERA) {
  dnsPanel();
  if (!c.dns && !c.dnsLater && !wanted) open('dns', true);
} else if (!await windows()) {
  row.onclick = () => (panel.replaceChildren(h('p', { textContent: t('dnsNoWin') })), open('dns', panel.hidden, true));
} else {
  helper = await ask({});
  if (helper && (helper.url ?? '') !== c.dns) save({ dns: c.dns = helper.url ?? '' }).then(label);
  dnsPanel();
  if (!helper && !c.dnsLater && !wanted) open('dns', true);
}
})();

// problem reports: nothing leaves the browser until the user presses send, and only the lines they ticked
const INBOX = 'https://shield-report.pages.dev/api/report';
const form = $('reportpanel');
const warnPage = chrome.runtime.getURL('app/fake.html');
const warned = tab.url?.startsWith(warnPage) ? (() => { try { return new URL(decodeURIComponent(tab.url.slice(tab.url.indexOf('#') + 1))); } catch { return null; } })() : null;
const page = warned ?? (web ? new URL(tab.url) : null);
const where = page ? page.hostname : '';
const whereFull = page ? page.origin + page.pathname : '';
const { schildFakeWhy: seen = {} } = warned ? await chrome.storage.session.get('schildFakeWhy') : {};
const verdict = seen[where.replace(/^www\./, '')] ?? seen[where];
const platform = await chrome.runtime.getPlatformInfo().catch(() => ({}));

$('rhostlabel').append(t('reportHost'), ' ', h('b', { textContent: where.replace(/^www\./, '') }));
// the German policy is the binding one; everyone else gets the English version of the same text
if (!chrome.i18n.getUILanguage().startsWith('de')) $('rprivacy').href = 'https://sebsauber.github.io/schild/privacy.html#reports';
if (!where) {
  $('rhost').checked = $('rurl').checked = false;
  $('rhostrow').hidden = $('rurlrow').hidden = true;
}
const payload = async () => {
  const now = await conf(), p = { text: $('rtext').value.trim(), lang: chrome.i18n.getUILanguage() };
  if ($('rhost').checked && where) p.host = where;
  if ($('rurl').checked && p.host) p.url = whereFull;
  if ($('rstats').checked) p.stats = { ...counts, ...(warned ? { warning: true, why: verdict?.why ?? 'address', ...(verdict?.signs ? { signs: verdict.signs.join(',') } : {}) } : {}) };
  if ($('rtech').checked) p.tech = {
    shield: VERSION, chrome: navigator.userAgentData?.brands.find(b => /Chrom/.test(b.brand))?.version ?? '', os: platform.os ?? '',
    ...OPERA ? { browser: `${BROWSER} ${BROWSER_VERSION}`.trim() } : {},
  };
  // switches only: the allow and trust lists name sites the user visits, so they never go along
  if ($('rset').checked) p.settings = {
    guard: now.guard, downloads: now.downloads, toast: now.toast, fake: now.fake, shop: now.shop, feed: now.feed, notif: now.notif,
    dns: now.dns ? DNS.find(d => d.url === now.dns)?.name ?? 'own' : 'off', paused: !!where && now.allow.includes(site(host(`https://${where}`))),
  };
  const mail = $('rmail').value.trim();
  if (mail) p.contact = mail;
  // a separate, unticked consent: without it the AI-assisted daily review never sees the report
  if ($('rai').checked) p.ai = true;
  return p;
};
const say = (text, bad) => Object.assign($('rstatus'), { hidden: !text, textContent: text, className: bad ? 'bad' : '' });
// the preview shows exactly the bytes the send button would post
const preview = async () => $('rpreview').textContent = JSON.stringify(await payload(), null, 2);
const sync = async () => {
  $('rurl').disabled = !$('rhost').checked;
  if (!$('rhost').checked) $('rurl').checked = false;
  await preview();
  const ticks = Object.fromEntries(['rhost', 'rurl', 'rstats', 'rtech', 'rset', 'rai'].map(id => [id, $(id).checked]));
  chrome.storage.session.set({ schildReportDraft: { where, text: $('rtext').value, mail: $('rmail').value, ticks } });
};
const { schildReportDraft: draft } = await chrome.storage.session.get('schildReportDraft');
if (draft?.where === where) {
  $('rtext').value = draft.text;
  $('rmail').value = draft.mail;
  for (const [id, on] of Object.entries(draft.ticks)) if (where || !['rhost', 'rurl'].includes(id)) $(id).checked = on;
}
form.oninput = form.onchange = () => sync();
form.onsubmit = async e => {
  e.preventDefault();
  const p = await payload();
  if (p.text.length < 3) return (say(t('reportShort'), true), $('rtext').focus());
  if (p.contact && !$('rmail').checkValidity()) return (say(t('reportMailBad'), true), $('rmail').focus());
  $('rsend').disabled = true;
  say(t('reportSending'));
  try {
    const r = await fetch(INBOX, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(r.status === 429 ? 'reportBusy' : 'reportFail');
    $('rtext').value = $('rmail').value = '';
    await chrome.storage.session.remove('schildReportDraft');
    await preview();
    say(t('reportThanks', j.id));
  } catch (err) {
    say(t(err.message === 'reportBusy' ? 'reportBusy' : 'reportFail'), true);
  }
  $('rsend').disabled = false;
};
$('reportrow').onclick = () => {
  say('');
  open('report', form.hidden, true).then(() => form.hidden || $('rtext').focus());
};
if (wanted) chrome.storage.session.remove('schildReportOpen');
if (wanted && warned) {
  if (!$('rtext').value) $('rtext').value = t('reportFakeText');
  open('report', true);
  $('rtext').focus();
}
sync();

// tighter spacing once the popup would pass Chrome's 600 px cap. Resizing the observed body inside its own
// callback is a ResizeObserver loop, which Chrome lists in chrome://extensions as an error; so when the spacing
// flips, the observer steps aside for this frame and watches again from the next one.
const fitter = new ResizeObserver(() => {
  const was = document.body.classList.contains('tight');
  document.body.classList.remove('tight');
  const tight = document.body.getBoundingClientRect().bottom > 600;
  document.body.classList.toggle('tight', tight);
  if (tight === was) return;
  fitter.unobserve(document.body);
  requestAnimationFrame(() => fitter.observe(document.body));
});
fitter.observe(document.body);

paint();
render(true);
updates();
// the report draft lives in session storage too, so typing must not count as new blocking numbers
chrome.storage.session.onChanged.addListener(ch => Object.keys(ch).some(k => !k.startsWith('schildReport')) && render());
chrome.tabs.onUpdated.addListener((id, { status }) => id === tab.id && status === 'complete' && render(true));
chrome.storage.local.onChanged.addListener(ch => ch.schildUpdate && updates());
