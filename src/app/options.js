import { DNS, OPERA, ask, windows, bind, conf, count, host, save, settings, site, t } from './lib.js';

const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString();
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

// The page opens in its saved state without motion; banners and the shop warning animate from the first click on
document.documentElement.classList.add('still');
const root = document.documentElement.dataset;
const paintLook = () => document.querySelectorAll('.look button').forEach(b => b.ariaPressed = b.dataset.seed ? b.dataset.seed === root.seed : b.value === root.theme);
document.querySelectorAll('.look button').forEach(b => b.onclick = () => {
  const [k, v] = b.dataset.seed ? ['seed', b.dataset.seed] : ['theme', b.value];
  root[k] = localStorage[k] = v;
  paintLook();
});
paintLook();

const c = await conf();
bind(c);
$('fine').textContent = t('fine', chrome.runtime.getManifest().version);

const { schildDays: days = {} } = await chrome.storage.local.get('schildDays');
const week = Array.from({ length: 7 }, (_, i) => {
  const d = new Date(Date.now() - (6 - i) * 864e5), v = days[d.toLocaleDateString('sv')] ?? {};
  const all = ['ads', 'cookies', 'links', 'pop', 'risk'].reduce((a, k) => a + (v[k] ?? 0), 0);
  return { day: d.toLocaleDateString(undefined, { weekday: 'short' }), all, pop: v.pop ?? 0, risk: v.risk ?? 0 };
});
const sum = k => week.reduce((a, d) => a + d[k ?? 'all'], 0);
const max = Math.max(1, ...week.map(d => d.all));
$('total').textContent = fmt(sum());
$('split').textContent = t('weekSplit', count('Pops', sum('pop'), fmt).join(''), count('Risks', sum('risk'), fmt).join(''));
$('bars').append(...week.map(d => h('div', { title: fmt(d.all), style: `--h:${d.all / max}` }, d.day)));

// Opera keeps its own switch for this and does not show the extension pref, so the row opens that page instead
$('safeOpera').onclick = () => settings('security');
if (!OPERA) {
  const safe = chrome.privacy.services.safeBrowsingEnabled;
  const paintSafe = async () => {
    const { value } = await safe.get({});
    $('safe').hidden = !value;
    $('safeOn').hidden = value;
  };
  $('safeOn').onclick = () => safe.set({ value: true }).then(paintSafe);
  paintSafe();
}

const now = await ask({});
if (now && (now.url ?? '') !== c.dns) save({ dns: c.dns = now.url ?? '' });
// in Opera the choice is entered by hand in its settings, so the list works without the helper
const free = !!now || OPERA;
$('setup').hidden = free;
if (!free && !await windows()) {
  $('setuptext').textContent = t('dnsNoWin');
  $('getdns').hidden = true;
}
requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('still')));
$('getdns').onclick = async () => {
  await chrome.runtime.sendMessage({ what: 'schild:dnsSetup' });
  $('setuptext').textContent = ['dnsStep1', 'dnsStep2', 'dnsStep3'].map(t).join(' ');
  $('getdns').hidden = true;
  const poll = setInterval(async () => {
    if (!await ask({})) return;
    clearInterval(poll);
    $('setup').hidden = true;
    setTimeout(() => location.reload(), 450);
  }, 1500);
};
const own = h('input', { type: 'url', placeholder: 'https://dns.example.com/dns-query', value: DNS.some(d => d.url === c.dns) ? '' : c.dns });
const radio = url => h('input', { type: 'radio', name: 'dns', value: url, checked: url === c.dns, disabled: !free });
$('dnslist').append(
  ...[...DNS, { name: t('off'), url: '', info: t(OPERA ? 'dnsOffOpera' : 'dnsOff') }]
    .map(d => h('label', {}, radio(d.url), h('span', {}, d.name, h('small', { textContent: d.info })))),
  h('label', {}, radio(own.value || 'own'), h('form', { onsubmit: e => (e.preventDefault(), use(own.value)) }, own, h('button', { className: 'btn tonal', textContent: t('use'), disabled: !free }))),
);
const mark = () => {
  for (const el of document.getElementsByName('dns')) el.checked = el.value === c.dns || el.closest('label').contains(own) && c.dns === own.value;
};
// Opera: copy the address and say where it goes; the switch itself is Opera's and takes effect at once
const operaSteps = async (url, copy) => {
  const copied = !!url && await copy;
  $('operahead').textContent = t(url ? 'dnsOperaHead' : 'dnsOperaOffHead');
  $('operatext').replaceChildren(url
    ? h('ol', {}, h('li', {}, t(copied ? 'dnsOpera1' : 'dnsOperaAddr'), h('code', { textContent: url })), h('li', { textContent: t('dnsOpera2') }), h('li', { textContent: t('dnsOpera3') }))
    : t('dnsOperaOff'));
  $('operadns').hidden = false;
};
$('operaopen').onclick = () => settings('system');
const use = async url => {
  if (url !== '' && !/^https:\/\/[^/]+\/\S*$/.test(url)) return own.focus();
  if (OPERA) {
    // copy first, while the click still counts as the user's
    const copy = url ? navigator.clipboard.writeText(url).then(() => true, () => false) : null;
    await save({ dns: c.dns = url });
    mark();
    return operaSteps(url, copy);
  }
  const r = await ask({ url });
  if (!r) return location.reload();
  await save({ dns: c.dns = r.url ?? '' });
  mark();
  $('apply').hidden = false;
};
$('dnslist').onchange = e => e.target.name === 'dns' && (e.target.value === 'own' ? own.focus() : use(e.target.value));
// Once the policy page is open, the hint has done its job and folds away
$('policy').onclick = () => chrome.tabs.create({ url: 'chrome://policy' }).then(() => { $('apply').hidden = true; });

const sites = (key, empty, form) => {
  const drop = async s => {
    await save({ [key]: c[key] = c[key].filter(x => x !== s) });
    if (key === 'allow') chrome.runtime.sendMessage({ what: 'setFilteringMode', hostname: s, level: await chrome.runtime.sendMessage({ what: 'getDefaultFilteringMode' }) });
    sites(key, empty, form);
  };
  $(key).replaceChildren(
    ...c[key].map(s => h('span', {}, h('img', { src: `/_favicon/?pageUrl=https://${s}&size=32`, alt: '' }), s, h('button', { title: t('remove'), onclick: () => drop(s) }, icon('close')))),
    ...c[key].length ? [] : [h('p', { textContent: empty })],
    ...form ? [form] : [],
  );
};
sites('allow', t('allowEmpty'));
const add = h('input', { type: 'text', placeholder: t('exDomain'), required: true });
const form = h('form', {
  onsubmit: async e => {
    e.preventDefault();
    const s = site(host(`https://${add.value.trim().replace(/^\w+:\/\//, '')}`));
    if (s.includes('.')) await save({ trusted: c.trusted = [...new Set([...c.trusted, s])] });
    add.value = '';
    sites('trusted', t('trustEmpty'), form);
  },
}, add, h('button', { className: 'btn tonal', textContent: t('add') }));
sites('trusted', t('trustEmpty'), form);

$('others').onclick = async () => {
  if (!await chrome.permissions.request({ permissions: ['management'] })) return;
  const list = (await chrome.management.getAll()).filter(x => x.enabled && x.type === 'extension' && x.id !== chrome.runtime.id
    && (/block|guard|ghostery|privacy|tracker|pop.?up|werbung/i.test(x.name) || x.permissions.includes('declarativeNetRequest')));
  $('otherlist').replaceChildren(...list.length ? list.map(x => h('div', {}, icon('extension'), h('span', { textContent: x.name }), h('button', {
    className: 'btn tonal', textContent: t('turnOff'),
    onclick: e => chrome.management.setEnabled(x.id, false).then(() => e.target.parentNode.remove()),
  }))) : [h('p', { textContent: t('noOthers') })]);
};
