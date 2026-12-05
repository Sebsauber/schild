import { t } from './lib.js';
import { twin, unicodeHost } from './twin.js';

const $ = id => document.getElementById(id);
addEventListener('hashchange', () => location.reload());
const url = decodeURIComponent(location.hash.slice(1));
let host = '';
try { host = new URL(url).hostname; } catch {}
const hit = twin(host) ?? { name: '?', home: '', why: 'look' };
const shown = unicodeHost(host);

$('head').textContent = t('fakeHead', hit.name);
$('text').textContent = t('fakeText', hit.name, hit.home);
$('addr').append(...shown.split('').map(ch => /[^\x00-\x7f]/.test(ch) ? Object.assign(document.createElement('b'), { textContent: ch, className: 'odd' }) : ch));
if (shown !== host) $('addr').append(document.createElement('br'), host);
$('reason').textContent = t(`fakeWhy_${hit.why}`, hit.name);
$('real').textContent = t('fakeReal', hit.home);
$('real').href = `https://www.${hit.home}/`;
$('back').onclick = () => history.length > 1 ? history.back() : chrome.tabs.getCurrent().then(tab => chrome.tabs.remove(tab.id));
$('proceed').onclick = async () => {
  await chrome.runtime.sendMessage({ what: 'schild:fakeOk', host });
  location.replace(url);
};
