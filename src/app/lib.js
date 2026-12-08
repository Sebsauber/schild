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

export const t = (k, ...a) => chrome.i18n.getMessage(`s_${k}`, a.map(String));

export const DNS = [
  { name: 'AdGuard DNS', url: 'https://dns.adguard-dns.com/dns-query', info: t('dnsAdguard') },
  { name: t('family'), url: 'https://family.adguard-dns.com/dns-query', info: t('dnsFamily') },
  { name: 'DNS4EU', url: 'https://noads.joindns4.eu/dns-query', info: t('dnsEu') },
  { name: 'Mullvad', url: 'https://adblock.dns.mullvad.net/dns-query', info: t('dnsMullvad') },
  { name: 'Quad9', url: 'https://dns.quad9.net/dns-query', info: t('dnsQuad9') },
  { name: 'Cloudflare', url: 'https://security.cloudflare-dns.com/dns-query', info: t('dnsCf') },
];

export const HOST = 'de.schild.dns';
export const ask = msg => chrome.runtime.sendNativeMessage(HOST, msg).catch(() => null);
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
