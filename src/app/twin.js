// Lookalike check: does a hostname pretend to be a well known brand?

const BRANDS = [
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
].map(([name, home, also]) => ({ name, home, label: home.split('.')[0], own: new Set([home, ...also.split(' ').filter(Boolean)]) }));

const LURE = new Set(('login log signin sign secure security sicherheit sicher verify verification verifizierung verifikation bestaetigung bestaetigen '
  + 'konto account accounts update aktualisierung aktualisieren support service kundenservice kunden auth billing payment zahlung '
  + 'help hilfe center centre unlock entsperren recovery wallet refund rueckerstattung erstattung paket sendung zustellung '
  + 'tracking gewinn prize bonus gift geschenk id identity webscr portal check pruefung freischaltung banking online-banking').split(' '));
// Short brand names that are distinctive enough to count as a token next to a lure word.
const SHORT = new Set(['dhl', 'dpd', 'ups', 'gls', 'n26', 'dkb', 'gmx']);
// Brand names that are also everyday words: only exact lookalikes count, never the name inside another address.
const GENERIC = new Set(['booking', 'outlook', 'visa', 'apple', 'otto', 'steampowered']);
const RISKY_TLD = new Set('xyz top icu buzz cyou rest monster sbs cfd quest lol click link live online site shop store support help vip work info biz cc ws tk ml ga cf gq pw app page'.split(' '));

// Letters from other scripts that look like latin ones.
const CONFUSE = {
  а: 'a', в: 'b', е: 'e', ё: 'e', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', і: 'i', ї: 'i', ј: 'j',
  ԁ: 'd', ѕ: 's', ԛ: 'q', ԝ: 'w', һ: 'h', ӏ: 'l', ɡ: 'g', α: 'a', ο: 'o', ρ: 'p', ν: 'v', κ: 'k', ι: 'i', τ: 't', χ: 'x', υ: 'u',
  ε: 'e', ı: 'i', ł: 'l', ɑ: 'a', ɩ: 'i', ß: 'ss', æ: 'ae', ø: 'o', œ: 'oe',
};
const skeleton = s => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/./gu, ch => CONFUSE[ch] ?? ch)
  .replace(/0/g, 'o').replace(/3/g, 'e').replace(/5/g, 's').replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/[il1|!]/g, 'l');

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

const registrable = h => h.split('.').slice(/\.(com?|org|net|gov|edu|ac|ne|or)\.[a-z]{2}$/.test(h) ? -3 : -2).join('.');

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

export const unicodeHost = host => host.split('.').map(decodeLabel).join('.');

// Returns { name, home, why } when the host looks like a brand it does not belong to, else null.
export function twin(rawHost) {
  const host = unicodeHost(rawHost.toLowerCase().replace(/^www\./, ''));
  const reg = registrable(host), label = reg.split('.')[0], tld = reg.slice(label.length + 1);
  const sub = host.slice(0, -reg.length).replace(/\.$/, '');
  const exotic = /[^\x00-\x7f]/.test(host);
  const tokens = label.split('-'), subTokens = sub ? sub.split(/[.-]/) : [];
  const lure = [...tokens, ...subTokens].some(t => LURE.has(t)) || RISKY_TLD.has(tld.split('.').pop());
  const sk = skeleton(label);
  for (const b of BRANDS) {
    if (b.own.has(reg) || label === b.label) continue;
    const bs = skeleton(b.label), short = b.label.replace(/-/g, '').length < 4;
    if (sk === bs) return { name: b.name, home: b.home, why: exotic ? 'script' : 'look' };
    if (GENERIC.has(b.label) && !(b.label === 'apple' && subTokens.length && lure)) continue;
    if (short) {
      if (SHORT.has(b.label) && lure && tokens.length > 1 && tokens.includes(b.label)) return { name: b.name, home: b.home, why: 'name' };
      continue;
    }
    if (b.label.length >= 6 && lure && tokens.length > 1 && tokens.some(t => near(skeleton(t), bs))) return { name: b.name, home: b.home, why: 'typo' };
    if (lure && `-${skeleton(tokens.join('-'))}-`.includes(`-${bs}-`)) return { name: b.name, home: b.home, why: 'name' };
    if (subTokens.length && subTokens.map(skeleton).join('-').includes(bs) && (lure || new RegExp(`(^|\\.)${b.label}\\.(com|de|net|org)(\\.|$)`).test(sub)))
      return { name: b.name, home: b.home, why: 'sub' };
    if (b.label.length >= 6 && near(sk, bs) && (lure || exotic)) return { name: b.name, home: b.home, why: 'typo' };
  }
  return null;
}
