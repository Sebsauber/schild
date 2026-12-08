import { TWIN, conf, host, save, site, t } from './lib.js';

const $ = id => document.getElementById(id);
// never leave the window blank if the lookup hangs
setTimeout(() => document.body.classList.remove('loading'), 1500);
const [id, bad] = [parseInt(location.hash.slice(1), 10), location.hash.endsWith(':bad')];
const [[item]] = await Promise.all([chrome.downloads.search({ id }), document.fonts.load('1em Flex').catch(() => {})]);
const name = item.filename.split(/[\\/]/).pop(), from = site(host(item.finalUrl || item.url));
const twin = TWIN.test(name);

$('name').textContent = name;
$('from').textContent = `${from}${item.totalBytes > 0 ? ` · ${(item.totalBytes / 1048576).toLocaleString(undefined, { maximumFractionDigits: 1 })} MB` : ''}`;
const [pre, post] = t('dlTrust', '\u0001').split('\u0001');
$('trustText').append(pre, Object.assign(document.createElement('b'), { textContent: from }), post);
if (twin || bad) {
  $('title').removeAttribute('data-t');
  $('title').textContent = bad ? t('badTitle') : t('twinTitle');
  $('why').textContent = bad ? t('badWhy') : t('twinWhy', name.split('.').pop());
  $('why').removeAttribute('data-t');
  $('trust').parentElement.hidden = true;
}
// shown only once name and verdict are in, so the sign springs in with them and nothing jumps
document.body.classList.remove('loading');

$('keep').onclick = async () => {
  if ($('trust').checked) save({ trusted: [...(await conf()).trusted, from] });
  await chrome.downloads.resume(id).catch(() => {});
  close();
};
$('drop').onclick = async () => {
  const [d] = await chrome.downloads.search({ id });
  await (d.state === 'complete' ? chrome.downloads.removeFile(id) : chrome.downloads.cancel(id));
  close();
};
