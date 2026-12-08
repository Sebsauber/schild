Object.assign(document.documentElement, { lang: chrome.i18n.getUILanguage(), dir: chrome.i18n.getMessage('@@bidi_dir') });
addEventListener('DOMContentLoaded', () => {
  document.title = chrome.i18n.getMessage('s_brand');
  for (const e of document.querySelectorAll('[data-t]')) e.prepend(chrome.i18n.getMessage(`s_${e.dataset.t}`));
  for (const e of document.querySelectorAll('[data-title]')) e.title = chrome.i18n.getMessage(`s_${e.dataset.title}`);
  for (const e of document.querySelectorAll('[data-ph]')) e.placeholder = chrome.i18n.getMessage(`s_${e.dataset.ph}`);
});
Object.assign(document.documentElement.dataset, { seed: localStorage.seed ?? 'meer', theme: localStorage.theme ?? 'auto' });
