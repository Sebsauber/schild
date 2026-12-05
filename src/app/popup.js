import { DNS, bind, conf, host, newer, save, site, t } from './lib.js';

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

const render = async () => {
  const { tab: now, days } = await chrome.runtime.sendMessage({ what: 'schild:stats', tab: tab.id });
  for (const k of ['ads', 'pop', 'risk']) $(k).textContent = fmt(now[k]);
  const d = days[new Date().toLocaleDateString('sv')] ?? {};
  $('today').textContent = t('today', fmt((d.ads ?? 0) + (d.pop ?? 0) + (d.risk ?? 0)));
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
$('dns').textContent = c.dns ? DNS.find(d => d.url === c.dns)?.name ?? host(c.dns) : t('off');

paint();
render();
updates();
chrome.storage.session.onChanged.addListener(render);
chrome.tabs.onUpdated.addListener((id, { status }) => id === tab.id && status === 'complete' && render());
chrome.storage.local.onChanged.addListener(ch => ch.schildUpdate && updates());
