{
  const msg = k => chrome.i18n.getMessage(`s_${k}`);
  Object.assign(document.documentElement, { lang: chrome.i18n.getUILanguage(), dir: chrome.i18n.getMessage('@@bidi_dir') });
  // Opera and Opera GX: ui.css swaps the few rows that lead to Chrome's own machinery for Opera's settings pages
  if (navigator.userAgentData?.brands?.some(b => /^Opera/.test(b.brand)) || /\bOPR\//.test(navigator.userAgent)) document.documentElement.dataset.browser = 'opera';
  addEventListener('DOMContentLoaded', () => {
    document.title = msg('brand');
    for (const e of document.querySelectorAll('[data-t]')) e.prepend(msg(e.dataset.t));
    for (const e of document.querySelectorAll('[data-title]')) e.title = msg(e.dataset.title);
    for (const e of document.querySelectorAll('[data-ph]')) e.placeholder = msg(e.dataset.ph);
  });
  Object.assign(document.documentElement.dataset, { seed: localStorage.seed ?? 'meer', theme: localStorage.theme ?? 'auto' });
}
