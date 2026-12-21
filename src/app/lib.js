export const DEF = {
  guard: true,
  hint: true,
  allow: [],
  downloads: true,
  trusted: ['microsoft.com', 'windowsupdate.com', 'google.com', 'github.com', 'githubusercontent.com', 'mozilla.org', 'python.org', 'nodejs.org', 'videolan.org', 'apple.com', 'steampowered.com', 'nvidia.com', 'amd.com', 'intel.com'],
  notif: false,
  dns: '',
  dnsLater: false,
  feed: true,
  toast: true,
  fake: true,
  // hint on shops without an imprint: about 1.6 in 100 real shops off the lists show that too, so it waits for a yes
  shop: false,
};

export const newer = (a, b) => {
  const x = String(a ?? '').split('.').map(Number), y = String(b ?? '').split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};

// Opera and Opera GX run this same build. Neither takes Chrome's DNS policy nor links the Safe Browsing pref to its
// own switch (measured in Opera 141), so those two places lead to Opera's settings pages; everything else is shared.
const opera = navigator.userAgentData?.brands?.find(b => /^Opera/.test(b.brand));
export const BROWSER = opera?.brand ?? (/\bOPR\//.test(navigator.userAgent) ? 'Opera' : 'Chrome');
export const BROWSER_VERSION = opera?.version ?? '';
export const OPERA = BROWSER !== 'Chrome';
// texts that name the browser have their own Opera key: grammar differs by language (Korean "Chrome이", "Opera가")
export const t = (k, ...a) => chrome.i18n.getMessage(`s_${k}`, a.map(String));
export const count = (key, n, num = String) => {
  const form = c => t(`count${key}_${c}`, '\uE000');
  const [pre, post] = (form(new Intl.PluralRules(t('lang')).select(n)) || form('other')).split('\uE000');
  return post === undefined ? [pre] : [pre, num(n), post];
};
export const settings = page => chrome.tabs.create({ url: `chrome://settings/${page}` });

export const DNS = [
  { name: 'AdGuard DNS', url: 'https://dns.adguard-dns.com/dns-query', info: t('dnsAdguard') },
  { name: t('family'), url: 'https://family.adguard-dns.com/dns-query', info: t('dnsFamily') },
  { name: 'DNS4EU', url: 'https://noads.joindns4.eu/dns-query', info: t('dnsEu') },
  { name: 'Mullvad', url: 'https://adblock.dns.mullvad.net/dns-query', info: t('dnsMullvad') },
  { name: 'Quad9', url: 'https://dns.quad9.net/dns-query', info: t('dnsQuad9') },
  { name: 'Cloudflare', url: 'https://security.cloudflare-dns.com/dns-query', info: t('dnsCf') },
];

export const HOST = 'de.schild.dns';
// the helper writes Chrome's policy, which Opera ignores; the Opera package also leaves out nativeMessaging
export const ask = msg => OPERA || !chrome.runtime.sendNativeMessage ? Promise.resolve(null) : chrome.runtime.sendNativeMessage(HOST, msg).catch(() => null);
export const windows = () => chrome.runtime.getPlatformInfo().then(p => p.os === 'win');
export const RISKY = /\.(exe|msi|msix|appx|bat|cmd|com|scr|pif|ps1|vbs|vbe|js|jse|wsf|hta|lnk|jar|dll|reg|iso|img|vhdx?)$/i;
export const TWIN = /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|mp[34]|mkv|avi|mov|txt|zip|rar)\.\w+$/i;
export const conf = async () => ({ ...DEF, ...(await chrome.storage.local.get('schild')).schild });
export const save = async patch => chrome.storage.local.set({ schild: { ...(await conf()), ...patch } });
export const bind = c => document.querySelectorAll('[data-key]').forEach(el => {
  el.checked = c[el.dataset.key];
  el.onchange = () => save({ [el.dataset.key]: el.checked });
});
export const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
export const site = h => h.split('.').slice(/\.(com?|org|net|gov|edu|ac|ne|or)\.[a-z]{2}$/.test(h) ? -3 : -2).join('.');
