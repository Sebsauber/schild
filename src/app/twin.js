// Lookalike check: does a hostname pretend to be a brand it does not belong to?
// The data (tools/brands.mjs, refreshed daily) holds the brands phishers really target, the famous names an
// address may imitate letter for letter, the long established domains that are never flagged, and the
// Public Suffix List. The rules below explain every hit with a reason.

// Hand-checked core brands; tools/brands.mjs adds every brand that keeps turning up in phishing feeds.
export const CURATED = [
  ['PayPal', 'paypal.com', 'paypal.de paypal.me paypalobjects.com paypal-community.com'],
  ['Amazon', 'amazon.de', 'amazon.com amazon-adsystem.com amazonaws.com media-amazon.com ssl-images-amazon.com'],
  ['Sparkasse', 'sparkasse.de', ''],
  ['Volksbank', 'vr.de', ''],
  ['Deutsche Bank', 'deutsche-bank.de', 'db.com'],
  ['Postbank', 'postbank.de', ''],
  ['Commerzbank', 'commerzbank.de', 'commerzbank.com'],
  ['comdirect', 'comdirect.de', ''],
  ['DKB', 'dkb.de', ''],
  ['ING', 'ing.de', ''],
  ['N26', 'n26.com', ''],
  ['Consorsbank', 'consorsbank.de', ''],
  ['Targobank', 'targobank.de', ''],
  ['HypoVereinsbank', 'hypovereinsbank.de', ''],
  ['Klarna', 'klarna.com', ''],
  ['Mastercard', 'mastercard.com', 'mastercard.de'],
  ['Visa', 'visa.de', 'visa.com'],
  ['Apple', 'apple.com', 'icloud.com apple-cloudkit.com apple-dns.cn apple-dns.net'],
  ['iCloud', 'icloud.com', ''],
  ['Microsoft', 'microsoft.com', 'microsoftonline.com live.com office.com outlook.com'],
  ['Outlook', 'outlook.com', 'live.com'],
  ['Google', 'google.com', 'google.de googleusercontent.com google-analytics.com googleapis.com gstatic.com'],
  ['Gmail', 'gmail.com', 'google.com'],
  ['Facebook', 'facebook.com', 'fb.com'],
  ['Instagram', 'instagram.com', ''],
  ['WhatsApp', 'whatsapp.com', 'whatsapp.net'],
  ['Netflix', 'netflix.com', 'nflxext.com'],
  ['Spotify', 'spotify.com', ''],
  ['Disney+', 'disneyplus.com', ''],
  ['DHL', 'dhl.de', 'dhl.com'],
  ['Deutsche Post', 'deutschepost.de', ''],
  ['DPD', 'dpd.de', 'dpd.com'],
  ['Hermes', 'myhermes.de', 'hermesworld.com'],
  ['UPS', 'ups.com', ''],
  ['GLS', 'gls-pakete.de', 'gls-group.eu'],
  ['eBay', 'ebay.de', 'ebay.com ebaystatic.com'],
  ['Kleinanzeigen', 'kleinanzeigen.de', ''],
  ['Telekom', 'telekom.de', 't-online.de'],
  ['Vodafone', 'vodafone.de', 'vodafone.com'],
  ['O2', 'o2online.de', ''],
  ['1&1', '1und1.de', 'ionos.de'],
  ['GMX', 'gmx.net', 'gmx.de'],
  ['WEB.DE', 'web.de', ''],
  ['Steam', 'steampowered.com', 'steamcommunity.com steamstatic.com'],
  ['Steam Community', 'steamcommunity.com', 'steampowered.com'],
  ['Epic Games', 'epicgames.com', ''],
  ['Roblox', 'roblox.com', 'rbxcdn.com'],
  ['Discord', 'discord.com', 'discord.gg discordapp.com'],
  ['Binance', 'binance.com', ''],
  ['Coinbase', 'coinbase.com', ''],
  ['Trade Republic', 'traderepublic.com', ''],
  ['ELSTER', 'elster.de', ''],
  ['Bundesagentur für Arbeit', 'arbeitsagentur.de', ''],
  ['CHECK24', 'check24.de', ''],
  ['OTTO', 'otto.de', ''],
  ['Zalando', 'zalando.de', 'zalando.com'],
  ['Booking.com', 'booking.com', ''],
  ['Airbnb', 'airbnb.de', 'airbnb.com'],
  ['LinkedIn', 'linkedin.com', 'licdn.com'],
  ['Adobe', 'adobe.com', ''],
  ['Dropbox', 'dropbox.com', ''],
  ['TikTok', 'tiktok.com', ''],
];

// The lists below are the defaults built into this release. The daily data (brands.json "lists") carries the current
// state from main and replaces them, so a list fix reaches users without a store release.
export const LURE = new Set(('login log signin sign secure security sicherheit sicher verify verification verifizierung verifikation bestaetigung bestaetigen '
  + 'konto account accounts update aktualisierung aktualisieren support service kundenservice kunden auth billing payment zahlung '
  + 'help hilfe center centre unlock entsperren recovery wallet refund rueckerstattung erstattung paket sendung zustellung '
  + 'tracking gewinn prize bonus gift geschenk id identity webscr portal check pruefung freischaltung banking online-banking '
  + 'claim reward rewards airdrop connect validate validation restore suspended locked confirm').split(' '));
// Lure words long enough to spot inside glued names like "walletsupport".
let LURE_LONG = [...LURE].filter(w => w.length >= 5);
// Short brand names that are distinctive enough to count as a token next to a lure word.
const SHORT = new Set(['dhl', 'dpd', 'ups', 'gls', 'n26', 'dkb', 'gmx']);
// Curated brand names that are also everyday words: only exact lookalikes or the name as its own word count.
const GENERIC = new Set(['booking', 'outlook', 'visa', 'apple', 'otto', 'steampowered']);
const RISKY_TLD = new Set('xyz top icu buzz cyou rest monster sbs cfd quest lol click link live online site shop store support help vip work info biz cc ws tk ml ga cf gq pw app page'.split(' '));
// Site builders missing from the Public Suffix List: every subdomain is someone's own site, as under a public suffix.
export const HOSTING = new Set(('weebly.com weeblysite.com godaddysites.com wordpress.com jimdosite.com canva.site mystrikingly.com strikingly.com '
  + 'webnode.page site123.me tilda.ws glitch.me edgeone.app codeanyapp.com').split(' '));
// Builders for ordinary people (shops, clubs, blogs). Developer hosts (github.io, vercel.app) are left out: brands run real pages there.
const BUILDER_MORE = new Set(('blogspot.com square.site wixsite.com framer.website framer.app framer.ai gitbook.io webflow.io typedream.app '
  + 'carrd.co yolasite.com notion.site').split(' '));
const BUILDER = new Set([...HOSTING, ...BUILDER_MORE]);
// Hosts where anyone publishes under one address, told apart only by the path.
export const SHARED = new Set('sites.google.com docs.google.com drive.google.com storage.googleapis.com firebasestorage.googleapis.com ipfs.io dweb.link'.split(' '));
// Builders above, and established domains that hand out subdomains to anyone (D.hosts, found daily in the phishing feeds).
export const hosted = s => HOSTING.has(s) || !!D?.hosts.has(s);
// The site part of a host, with those hosters counted like public suffixes.
export const siteOf = host => {
  const reg = D.registrable(host);
  return reg && reg !== host && hosted(reg) ? `${host.slice(0, -reg.length - 1).split('.').pop()}.${reg}` : reg;
};

// Letters from other scripts that look like latin ones.
const CONFUSE = {
  а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ї: 'i', ј: 'j',
  ԁ: 'd', ѕ: 's', ԛ: 'q', ԝ: 'w', һ: 'h', ӏ: 'l', ɡ: 'g', α: 'a', ο: 'o', ρ: 'p', ν: 'v', κ: 'k', ι: 'i', τ: 't', χ: 'x', υ: 'u',
  ε: 'e', ı: 'i', ł: 'l', ɑ: 'a', ɩ: 'i', ß: 'ss', æ: 'ae', ø: 'o', œ: 'oe',
};
// strong: only real disguises (other alphabets, 0 for o, 1 for l, rn for m); weak also folds i/l, 3 and 5, for typo rules
export const strong = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/./gu, ch => CONFUSE[ch] ?? ch)
  .replace(/0/g, 'o').replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/[1|!]/g, 'l');
export const skeleton = s => strong(s).replace(/3/g, 'e').replace(/5/g, 's').replace(/i/g, 'l');

// RFC 3492 decoder for xn-- labels.
const decodeLabel = label => {
  if (!label.startsWith('xn--')) return label;
  const input = label.slice(4), base = 36, out = [];
  let n = 128, i = 0, bias = 72, b = input.lastIndexOf('-');
  if (b > 0) out.push(...input.slice(0, b));
  for (let p = b > 0 ? b + 1 : 0; p < input.length;) {
    const old = i;
    for (let w = 1, k = base; ; k += base) {
      const c = input.charCodeAt(p++), d = c - 48 < 10 ? c - 22 : c - 65 < 26 ? c - 65 : c - 97 < 26 ? c - 97 : base;
      if (d >= base || p > input.length) return label;
      i += d * w;
      const t = k <= bias ? 1 : k >= bias + 26 ? 26 : k - bias;
      if (d < t) break;
      w *= base - t;
    }
    const len = out.length + 1;
    let delta = old === 0 ? Math.floor((i - old) / 700) : (i - old) >> 1;
    delta += Math.floor(delta / len);
    let k = 0;
    for (; delta > 455; k += base) delta = Math.floor(delta / 35);
    bias = k + Math.floor(36 * delta / (delta + 38));
    n += Math.floor(i / len);
    i %= len;
    out.splice(i++, 0, String.fromCodePoint(n));
  }
  return out.join('');
};
export const unicodeHost = host => host.split('.').map(decodeLabel).join('.');

// FNV-1a: established domains travel as 32 bit hashes, 400 KB instead of a 100 000 line list.
export const fnv = s => {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h;
};

// The site part of a hostname by the Public Suffix List: shop.example.co.uk -> example.co.uk, x.pages.dev -> x.pages.dev.
export const makeRegistrable = psl => {
  const rules = new Set(), wild = new Set(), except = new Set();
  for (const r of [...psl.icann, ...psl.priv]) r.startsWith('!') ? except.add(r.slice(1)) : r.startsWith('*.') ? wild.add(r.slice(2)) : rules.add(r);
  return host => {
    const l = host.split('.');
    for (let i = 0; i < l.length; i++) {
      const rest = l.slice(i).join('.');
      if (except.has(rest)) return rest;
      if (rules.has(rest) || (i + 1 < l.length && wild.has(l.slice(i + 1).join('.')))) return i > 0 ? l.slice(i - 1).join('.') : null;
    }
    return l.length >= 2 ? l.slice(-2).join('.') : null;
  };
};

// The lists as data: tools/brands.mjs writes them into brands.json, setData puts them back in place.
export const listsData = () => ({
  lure: [...LURE], short: [...SHORT], generic: [...GENERIC], riskyTld: [...RISKY_TLD], hosting: [...HOSTING],
  builder: [...BUILDER_MORE], shared: [...SHARED], software: [...SOFTWARE], confuse: { ...CONFUSE },
});
const refill = (set, items) => { set.clear(); for (const i of items) set.add(i); };
const applyLists = l => {
  refill(LURE, l.lure); refill(SHORT, l.short); refill(GENERIC, l.generic); refill(RISKY_TLD, l.riskyTld);
  refill(HOSTING, l.hosting); refill(BUILDER_MORE, l.builder); refill(BUILDER, [...l.hosting, ...l.builder]);
  refill(SHARED, l.shared); refill(SOFTWARE, l.software);
  for (const k of Object.keys(CONFUSE)) delete CONFUSE[k];
  Object.assign(CONFUSE, l.confuse);
  LURE_LONG = [...LURE].filter(w => w.length >= 5);
};

// Format of the downloaded data; a release only takes data of its own format and never older than its bundled copy.
export const DATA_FORMAT = 1;
const words = (a, min) => Array.isArray(a) && a.length >= min && a.every(w => typeof w === 'string' && w.length > 0 && w.length < 80);
export const usableData = (d, known, bundled) => {
  try {
    const l = d?.lists;
    return d.format === DATA_FORMAT && typeof d.updated === 'string' && d.updated >= (bundled?.updated ?? '')
      && Array.isArray(d.targets) && d.targets.length >= 50 && d.targets.every(t => Array.isArray(t) && typeof t[0] === 'string' && typeof t[1] === 'string' && typeof t[2] === 'string')
      && words(d.psl?.icann, 1000) && words(d.psl?.priv, 100) && words(d.look, 100) && words(d.common ?? [], 0) && words(d.real ?? [], 0) && words(d.hosts ?? [], 0)
      && known.byteLength % 4 === 0 && known.byteLength / 4 === d.knownCount && d.knownCount >= 50000
      && words(l.lure, 20) && words(l.short, 1) && words(l.generic, 1) && words(l.riskyTld, 10) && words(l.hosting, 5) && words(l.builder, 1)
      && words(l.shared, 1) && words(l.software, 1)
      && Object.entries(l.confuse).length >= 20 && Object.entries(l.confuse).every(([k, v]) => [...k].length === 1 && /^[a-z]{1,2}$/.test(v));
  } catch { return false; }
};

let D = null;
let defaults;
export const setData = d => {
  // data without lists brings back the built-in ones, also after an earlier download replaced them
  defaults ??= listsData();
  applyLists(d.lists ?? defaults);
  const targets = d.targets.map(([name, home, also, generic]) => {
    const label = home.split('.')[0];
    return { name, home, label, bs: skeleton(label), ss: strong(label), own: new Set([home, ...also.split(' ').filter(Boolean)]), generic: !!generic || GENERIC.has(label), short: label.replace(/-/g, '').length < 4 };
  });
  const named = new Map(targets.map(b => [b.home, b.name]));
  const lookSk = new Map();
  for (const reg of d.look) {
    const label = reg.split('.')[0], sk = strong(label);
    if (!lookSk.has(sk)) lookSk.set(sk, { label, home: reg, name: named.get(reg) ?? label[0].toUpperCase() + label.slice(1) });
  }
  D = { registrable: makeRegistrable(d.psl), free: new Set(d.psl.priv), known: d.known, targets, lookSk, common: new Set(d.common ?? []), real: new Set(d.real ?? []), hosts: new Set(d.hosts ?? []) };
  return D;
};

// Browser side: load the data once. core.js keeps a newer copy from the branch "data" in the cache; it counts only
// when it passes usableData, else the copy bundled with this release stays.
export const DATA = `https://raw.githubusercontent.com/Sebsauber/schild/data/v${DATA_FORMAT}/`;
export const bundledData = () => Promise.all([
  fetch(chrome.runtime.getURL('app/data/brands.json')).then(r => r.json()),
  fetch(chrome.runtime.getURL('app/data/known.txt')).then(r => r.text()).then(b => Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer),
]);
const cachedData = async () => {
  const c = await caches.open('schild-threats');
  const [d, k] = await Promise.all(['brands.json', 'known.bin'].map(f => c.match(DATA + f)));
  return d && k ? [await d.json(), await k.arrayBuffer()] : null;
};
let loading;
export const ready = () => loading ??= (async () => {
  const own = await bundledData();
  const got = await cachedData().catch(() => null);
  // the bundled copy's lists are those of this very code, so only downloaded lists replace the built-in ones
  const [d, k] = got && usableData(got[0], got[1], own[0]) ? got : [{ ...own[0], lists: undefined }, own[1]];
  return setData({ ...d, known: new Uint32Array(k) });
})();
export const reloadData = () => { loading = null; };

export const isKnown = reg => {
  const k = D.known, h = fnv(reg);
  let lo = 0, hi = k.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (k[mid] === h) return true;
    k[mid] < h ? lo = mid + 1 : hi = mid - 1;
  }
  return false;
};
export const registrableOf = host => D?.registrable(unicodeHost(host.toLowerCase().replace(/^www\./, ''))) ?? null;

const near = (a, b) => {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  if (a.length === b.length) {
    const diff = [...a].map((c, i) => c !== b[i] ? i : -1).filter(i => i >= 0);
    return diff.length === 1 || diff.length === 2 && diff[1] === diff[0] + 1 && a[diff[0]] === b[diff[1]] && a[diff[1]] === b[diff[0]];
  }
  const [s, l] = a.length < b.length ? [a, b] : [b, a];
  for (let i = 0; i < l.length; i++) if (l.slice(0, i) + l.slice(i + 1) === s) return true;
  return false;
};

// A brand glued to bait or digits ("coinbasewalletsupport", "kucoin24"), but not hidden in a normal word
// ("rbstsystems"; "clientportal" is client + portal, not clien + tportal): the rest has to split into bait words and digits.
// Two letter bait ("id") is too short to tell: "cryptoid" is no Crypto.com.
export const restOk = r => {
  const ok = [true];
  for (let i = 1; i <= r.length; i++) ok[i] = [...Array(i).keys()].some(j => ok[j] && (/^\d+$/.test(r.slice(j, i)) || i - j >= 3 && LURE.has(r.slice(j, i))));
  return ok[r.length];
};
// "bcloud", "z-cloud": a word with one letter stuck on is no typo of iCloud
const wordy = t => D.common.has(t) || D.common.has(t.slice(1)) || D.common.has(t.slice(0, -1));
// "purchase" holds "chase": a brand inside a longer everyday word is that word
const inWord = (t, b) => (b.words ??= [...D.common].filter(w => w.length > b.label.length && w.includes(b.label))).some(w => t.includes(w));
const glued = (label, brand) => label.split('-').some(t => {
  const i = t.indexOf(brand);
  return i >= 0 && t !== brand && restOk(t.slice(0, i)) && restOk(t.slice(i + brand.length));
});

// Returns { name, home, why } when the host looks like a brand it does not belong to, else null.
// why: script (letters from another alphabet), look (letter for letter imitation), typo, name (brand name plus bait), sub (brand in front of another address)
export function twin(rawHost, { ignoreKnown = false } = {}) {
  if (!D) return null;
  const host = unicodeHost(rawHost.toLowerCase().replace(/\.$/, '').replace(/^www\./, ''));
  if (/^[\d.]+$/.test(host) || host.includes(':') || !host.includes('.')) return null;
  const reg = siteOf(host);
  if (!reg || D.real.has(reg) || (!ignoreKnown && isKnown(reg))) return null;
  const label = reg.split('.')[0], suffix = reg.slice(label.length + 1);
  const sub = host.slice(0, -reg.length).replace(/\.$/, '');
  const exotic = /[^\x00-\x7f]/.test(host), free = D.free.has(suffix) || hosted(suffix), builder = BUILDER.has(suffix);
  const tokens = label.split('-'), subTokens = sub ? sub.split(/[.-]/) : [];
  const bait = [...tokens, ...subTokens].some(t => LURE.has(t) || LURE_LONG.some(w => t.length > w.length + 2 && t.includes(w)));
  const lure = bait || free || RISKY_TLD.has(suffix.split('.').pop());
  const sk = skeleton(label), hit = (b, why) => ({ name: b.name, home: b.home, why });
  if (D.targets.some(b => b.label === label && b.own.has(reg))) return null;   // the brand's own domain in another country

  // a famous name, copied letter for letter
  const famous = D.lookSk.get(strong(label));
  if (famous && famous.label !== label && (exotic || label.length >= 6)) return hit(famous, exotic ? 'script' : 'look');

  for (const b of D.targets) {
    if (b.own.has(reg)) continue;
    if (label === b.label) {
      if (b.generic || b.short) continue;
      // the brand's exact name under a cheap ending or with a lure word ("netflix.shop", "login.paypal.co.zm"). Without one it stays
      // quiet: 512 such domains in the top million were unproven but mostly real country sites (mercadolibre.com.uy)
      if (!free && lure) return hit(b, 'name');
      if (builder) return hit(b, 'name');
      continue;
    }
    // on a homepage builder no brand runs its login: the brand's name anywhere in the site name is enough ("coinbaseupdate.weebly.com")
    if (builder && !b.generic && !b.short && b.label.length >= 5 && tokens.some(t => t.includes(b.label) && !inWord(t, b))) return hit(b, 'name');
    if (strong(label) === b.ss) return hit(b, exotic ? 'script' : 'look');
    if (sk === b.bs && lure) return hit(b, 'typo');
    if (b.generic) {
      if (lure && [...tokens, ...subTokens].includes(b.label) && tokens.length + subTokens.length > 1) return hit(b, tokens.includes(b.label) ? 'name' : 'sub');
      continue;
    }
    if (b.short) {
      if (SHORT.has(b.label) && lure && tokens.length > 1 && tokens.includes(b.label)) return hit(b, 'name');
      continue;
    }
    // an everyday word one letter away from a brand ("online" and E! Online) is a word, not a typo
    if (b.label.length >= 6 && lure && tokens.length > 1 && tokens.some(t => !wordy(t) && near(skeleton(t), b.bs))) return hit(b, 'typo');
    if (lure && `-${skeleton(tokens.join('-'))}-`.includes(`-${b.bs}-`)) return hit(b, 'name');
    if (lure && glued(label, b.label)) return hit(b, 'name');
    if (subTokens.length && subTokens.some(t => skeleton(t) === b.bs || glued(t, b.label)) && (lure || new RegExp(`(^|\\.)${b.label}\\.(com|de|net|org)(\\.|$)`).test(sub)))
      return hit(b, 'sub');
    if (b.label.length >= 6 && !wordy(label) && near(sk, b.bs) && (lure || exotic)) return hit(b, 'typo');
  }
  return null;
}

// --- the page itself -------------------------------------------------------------------------------------
// A page that nobody knows, that asks for a secret and dresses up as a brand, is a fake no matter its address.
// ev comes from page.js: asks (password, card, bank, seed), title, site (og:site_name), heads (headings, labels,
// buttons), alts (alt text of the images above the form), icons and logos (hosts they load from), posts (form targets).
const escapeRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nameRe = b => {
  if (b.re) return b.re;
  const names = new Set([b.name]);
  if (!b.generic && !b.short) names.add(b.label);
  // labels glued from several words ("bankofamerica") also match "Bank of America"
  const loose = n => n.length >= 8 && !/\s/.test(n) ? [...n].map(escapeRe).join('[\\s.-]?') : escapeRe(n);
  const body = [...names].map(loose).join('|');
  return b.re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`, b.generic || b.short ? 'u' : 'iu');
};
const ownerOf = h => {
  const r = h && D.registrable(unicodeHost(h.toLowerCase().replace(/^www\./, '')));
  return r ? D.targets.find(b => b.home === r || b.own.has(r)) : null;
};
const WEIGHT = { icon: 3, title: 3, logo: 2, text: 1 };
export const SOFTWARE = new Set('moodle.org wordpress.org wordpress.com zimbra.com magento.com roundcube.net nextcloud.com owncloud.com cpanel.net plesk.com'.split(' '));
const LOGIN_TITLE = /\b(log\s?in|sign\s?in|sign\s?on|logon|anmeld\w*|einlogg\w*|account|konto|verif\w*|secur\w*|support|wallet|update|bestätig\w*|confirm\w*|authenti\w*|portal|access|zugang|webmail|mail|connexion|acceso|accesso|iniciar|entrar)\b/i;

export function pageVerdict(rawHost, ev) {
  if (!D || !ev?.asks?.length) return null;
  const host = unicodeHost(rawHost.toLowerCase().replace(/\.$/, '').replace(/^www\./, ''));
  // sites.google.com and the like belong to a big name, but anyone can put a page there
  const shared = SHARED.has(host);
  const reg = shared ? host : /^[\d.]+$/.test(host) ? host : siteOf(host);
  if (!reg || D.real.has(reg) || (!shared && isKnown(reg))) return null;
  const suffix = shared ? host : reg.slice(reg.indexOf('.') + 1);
  const free = shared || D.free.has(suffix) || hosted(suffix), risky = RISKY_TLD.has(suffix.split('.').pop());

  const signs = new Map();
  const add = (b, s) => { if (b && b.home !== reg && !b.own.has(reg) && !(shared && b.own.has(D.registrable(host)))) signs.set(b, new Set([...signs.get(b) ?? [], s])); };
  for (const h of ev.icons ?? []) add(ownerOf(h), 'icon');
  for (const h of ev.logos ?? []) add(ownerOf(h), 'logo');
  for (const b of D.targets) {
    const re = nameRe(b);
    if (re.test(ev.title ?? '') || re.test(ev.site ?? '')) add(b, 'title');
    else if (re.test(ev.alts ?? '')) add(b, 'logo');
    else if (re.test(ev.heads ?? '')) add(b, 'text');
  }
  const posts = (ev.posts ?? []).map(h => h && siteOf(unicodeHost(h.toLowerCase()))).filter(r => r && r !== reg && !isKnown(r));
  const where = [free ? `free:${suffix}` : risky ? `tld:${suffix}` : 'unknown', ...posts.slice(0, 1).map(p => `post:${p}`)];

  // a page with a title of its own that shows a brand's logo is a shop or a "sign in with" page, unless more points to a fake
  const ownTitle = !!(ev.title ?? '').trim();
  let best = null, score = 0;
  for (const [b, s] of signs) {
    const v = [...s].reduce((a, k) => a + (k === 'logo' && ownTitle && !s.has('title') ? 1 : WEIGHT[k]), 0);
    if (v > score) [best, score] = [b, v];
  }
  const result = () => ({ name: best.name, home: best.home, why: 'page', signs: [...ev.asks.map(a => `ask:${a}`), ...signs.get(best), ...where] });
  // software that thousands of schools and firms run on their own domain shows its own name on every login page
  if (best && SOFTWARE.has(best.home) && !(free || risky || posts.length)) best = null;
  // only an e-mail, phone or user field, or a "connect wallet" button: many kits ask for the password one page later.
  // Shops, news and newsletters name brands too, so here the page has to wear the brand (title or icon) and either sit on
  // a throwaway address or carry the brand as the whole point of its title ("PayPal", "Coinbase Login").
  // A form for name and address alone (parcel scams) needs the throwaway address: shops with a brand in the title have one too.
  if (!ev.asks.some(a => a !== 'login' && a !== 'wallet' && a !== 'data')) {
    const worn = best && (signs.get(best).has('title') || signs.get(best).has('icon'));
    const title = (ev.title ?? '').trim(), words = title.split(/[\s|·•–—:,-]+/).filter(Boolean).length;
    const about = best && worn && ev.asks.some(a => a !== 'data') && (words <= 4 || LOGIN_TITLE.test(title));
    return worn && (free || risky || posts.length || about) ? result() : null;
  }
  // dressed up as a brand: its icon, its title or its logo; a name in the text alone only counts on a throwaway address
  if (best && (score >= 2 || free || risky || posts.length)) return result();
  // no brand needed: a wallet's recovery phrase is never asked for by a web page
  if (ev.asks.includes('seed')) return { name: '', home: '', why: 'seed', signs: ['ask:seed', ...where] };
  return null;
}

// A page that asks for a password, a card or a recovery phrase and sends it straight to a chat bot (Telegram, Discord),
// or that already knows the visitor's e-mail address from the link: the build of a phishing kit, whatever it looks like.
// Measured 07.12.2026: on 16 of 33 phishing pages with a password field, on none of 2 300 real sites. A real site that
// does it anyway (the daily crawl, tools/exempt.mjs, finds them) is exempt: exempt(sign, site) says so.
export const KIT_SIGNS = ['exfil', 'mail'];
export function kitVerdict(rawHost, ev, exempt = () => false) {
  if (!D || !ev?.asks?.some(a => /^(password|card|bank|seed)$/.test(a))) return null;
  const host = unicodeHost(rawHost.toLowerCase().replace(/\.$/, '').replace(/^www\./, ''));
  const shared = SHARED.has(host), reg = shared ? host : /^[\d.]+$/.test(host) ? host : siteOf(host);
  if (!reg || D.real.has(reg) || (!shared && isKnown(reg))) return null;
  const hit = KIT_SIGNS.filter(s => ev.kit?.signs?.includes(s) && !exempt(s, reg));
  return hit.length ? { name: '', home: '', why: 'kit', signs: [...ev.asks.map(a => `ask:${a}`), ...hit.map(s => `kit:${s}`)] } : null;
}

// Fake shop signs (signals.js shop()), for a yellow hint on the page, never a block:
//   noimprint  a German-speaking shop without an imprint, which every shop selling in Germany must have
//   clone      the page gives another shop as its own address (canonical, og:url): a copied shop
// Sites Shield knows and the real shops of the exception list (the daily crawl records real shops that show a sign
// anyway, tools/exempt.mjs) never get it. Sister domains of one firm (shop.de and shop.at, shop.de and myshop.de) are no copy.
export const SHOP_SIGNS = ['noimprint', 'clone'];
export function shopVerdict(rawHost, ev, exempt = () => false) {
  if (!D || !ev?.shop) return null;
  const host = unicodeHost(rawHost.toLowerCase().replace(/\.$/, '').replace(/^www\./, ''));
  if (SHARED.has(host) || /^[\d.]+$/.test(host)) return null;
  const reg = siteOf(host);
  // "shop:" names an established German-speaking site (exempt.mjs): none of the shop signs count there
  if (!reg || D.real.has(reg) || isKnown(reg) || exempt('shop', reg)) return null;
  const name = r => r.split('.')[0];
  const other = [ev.canon, ev.og].map(o => o && siteOf(unicodeHost(String(o).toLowerCase())))
    .find(o => o && o !== reg && !hosted(D.registrable(o) ?? o) && !name(o).includes(name(reg)) && !name(reg).includes(name(o)));
  const signs = SHOP_SIGNS.filter(s => (s === 'noimprint' ? ev.german && ev.imprint === false : !!other) && !exempt(`shop-${s}`, reg));
  return signs.length ? { signs, other: signs.includes('clone') ? other : '' } : null;
}
