import { t } from './lib.js';
import { ready, twin, unicodeHost } from './twin.js';

const $ = id => document.getElementById(id);
addEventListener('hashchange', () => location.reload());
const url = decodeURIComponent(location.hash.slice(1));
// never leave the warning blank if a lookup hangs
setTimeout(() => document.body.classList.remove('loading'), 1500);
let host = '';
try { host = new URL(url).hostname; } catch {}
const [{ schildFakeWhy: seen = {} }] = await Promise.all([chrome.storage.session.get('schildFakeWhy'), ready(), document.fonts.load('1em Flex').catch(() => {})]);
// a verdict on the page content (what the page asked for, whom it dressed up as) wins over the address check
const hit = seen[host] ?? twin(host) ?? { name: '?', home: '', why: 'look' };
const shown = unicodeHost(host);

const own = { seed: 'Seed', list: 'List', malware: 'Malware', kit: 'Kit' }[hit.why];
$('head').textContent = own ? t(`fakeHead${own}`) : t('fakeHead', hit.name);
$('text').textContent = own ? t(`fakeText${own}`) : hit.why === 'page' ? t('fakeTextPage', hit.name, hit.home) : t('fakeText', hit.name, hit.home);
$('addr').append(...shown.split('').map(ch => /[^\x00-\x7f]/.test(ch) ? Object.assign(document.createElement('b'), { textContent: ch, className: 'odd' }) : ch));
if (shown !== host) $('addr').append(document.createElement('br'), host);
if (hit.signs) {
  const sign = s => {
    const [k, v = ''] = s.split(/:(.*)/);
    return k === 'ask' ? t(`fakeAsk_${v}`) : k === 'kit' ? t(`fakeKit_${v}`) : ['free', 'tld', 'post'].includes(k) ? t(`fakeSign_${k}`, v) : t(`fakeSign_${k}`, hit.name);
  };
  $('reason').replaceChildren(t('fakeWhyHead'), Object.assign(document.createElement('ul'), {}));
  $('reason').lastChild.append(...hit.signs.map(s => Object.assign(document.createElement('li'), { textContent: sign(s) })));
} else $('reason').textContent = t(`fakeWhy_${hit.why}`, hit.name);
$('real').hidden = !hit.home;
$('real').textContent = t('fakeReal', hit.home);
$('real').href = `https://www.${hit.home}/`;
$('back').onclick = () => history.length > 1 ? history.back() : chrome.tabs.getCurrent().then(tab => chrome.tabs.remove(tab.id));
$('wrong').onclick = async () => {
  await chrome.storage.session.set({ schildReportOpen: true });
  try {
    await chrome.action.openPopup();
  } catch {
    // older Chrome or a window without focus: the user opens the menu by hand, the form is one click away there
    await chrome.storage.session.remove('schildReportOpen');
    $('wronghint').hidden = false;
  }
};
$('proceed').onclick = async () => {
  await chrome.runtime.sendMessage({ what: 'schild:fakeOk', host });
  location.replace(url);
};
// shown only once the texts are in, so the sign springs in with them and nothing jumps
document.body.classList.remove('loading');
