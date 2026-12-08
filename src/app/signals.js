// Signs that a page was built from a phishing kit, whatever brand it wears. The same file runs as a content script
// before page.js (on the page and its inline scripts) and in the daily crawl of real sites, which also reads their
// script files. The crawl records every real site that shows a sign; those sites are that sign's exceptions.
globalThis.schildKit = (() => {
  const RULES = {
    // the typed data goes straight to a chat bot: Telegram bot API or token, Discord webhook
    exfil: /api\.telegram\.org\/bot|\b\d{8,10}:AA[\w-]{33}\b|discord(app)?\.com\/api\/webhooks\/\d/i,
    // hidden code: base64 or escapes into eval or document.write, packed or machine-scrambled scripts
    obf: /\beval\s*\(\s*(atob|unescape|decodeURIComponent|function\s*\(\s*p\s*,\s*a\s*,\s*c\s*,\s*k\s*,\s*e)|document\.write\s*\(\s*(unescape|atob|decodeURIComponent)\s*\(|\b_0x[0-9a-f]{4,6}\s*\[/i,
    // no right click, no F12, no view source
    lock: /keyCode\s*={2,3}\s*123\b|\bwhich\s*={2,3}\s*123\b|\.key\s*={2,3}\s*['"]F12|ctrlKey[^;{}]{0,60}(\b85\b|['"]u['"])|['"]contextmenu['"][^;]{0,120}(preventDefault|return\s+false)/i,
    // where is the victim: IP lookups kits use to log visitors and to turn researchers away
    geo: /\b(ipapi\.co|ip-api\.com|ipinfo\.io|api\.ipify\.org|geolocation-db\.com|ipwho\.is|freeipapi\.com|extreme-ip-lookup\.com|ipdata\.co|ipgeolocation\.io)\b/i,
  };
  const scan = text => Object.keys(RULES).filter(k => RULES[k].test(text));

  const MAIL = /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/;
  // the victim's address carried in the link (#name@firm.com, or base64 of it) and written into the form
  const mailInLink = () => {
    let h = location.hash.slice(1);
    try { h = decodeURIComponent(h); } catch {}
    const parts = h.split(/[#&=/?]/).filter(Boolean);
    return parts.some(p => MAIL.test(p) || (/^[A-Za-z0-9+/_-]{12,}={0,2}$/.test(p) && (() => {
      try { return MAIL.test(atob(p.replace(/-/g, '+').replace(/_/g, '/'))); } catch { return false; }
    })()));
  };

  const dom = () => {
    const d = document, s = new Set();
    for (const k of scan([...d.scripts].filter(e => !e.src).map(e => e.textContent).join('\n').slice(0, 500000))) s.add(k);
    const on = [d.documentElement, d.body].map(e => `${e?.getAttribute('oncontextmenu') ?? ''} ${e?.getAttribute('onkeydown') ?? ''}`).join(' ');
    if (/return\s+false|preventDefault|\b123\b/.test(on)) s.add('lock');
    if ([...d.forms].some(f => RULES.exfil.test(f.getAttribute('action') ?? ''))) s.add('exfil');
    if (/noindex/i.test(d.querySelector('meta[name=robots i],meta[name=googlebot i]')?.content ?? '')) s.add('noindex');
    // links that lead nowhere: a copied login page keeps the look of a site but none of its paths
    const links = [...d.links], dead = links.filter(a => /^(#.*|javascript:.*|)$/i.test((a.getAttribute('href') ?? '').trim())).length;
    if (links.length >= 4 && dead / links.length >= .7) s.add('dead');
    if (links.length - dead <= 1) s.add('nolinks');
    if (mailInLink()) s.add('mail');
    return { signs: [...s] };
  };

  // Fake shop signs on a shop's page. The background decides with the established sites and the exceptions (twin.js
  // shopVerdict); the daily crawl records the real shops that show a sign anyway.
  const IMPRINT = /impressum|imprint|anbieterkennzeichnung|legal[\s_-]?notice|rechtliche[s]?[\s_-]?(hinweise|informationen|angaben)|legal-info|mentions[\s_-]l[ée]gales/i;
  const shop = () => {
    const d = document, body = d.body;
    if (!body) return null;
    const text = (body.innerText || body.textContent || '').slice(0, 80000);
    const host = u => { try { return new URL(u, location.href).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
    const ld = [...d.querySelectorAll('script[type="application/ld+json"]')].map(e => e.textContent).join(' ').slice(0, 200000);
    const cart = !!d.querySelector('a[href*="/cart" i],a[href*="warenkorb" i],a[href*="basket" i],form[action*="/cart" i],[class*="add-to-cart" i],[class*="add_to_cart" i],button[name="add"]');
    const price = /\d[\d.,]*\s?(€|eur\b)|€\s?\d/i.test(text);
    const isShop = price && (cart || /"@type"\s*:\s*"(Product|Offer)"/.test(ld) || !!d.querySelector('[itemtype*="schema.org/Product" i]')
      || /warenkorb|in den einkaufswagen|add to cart|zur kasse/i.test(text));
    const lang = (d.documentElement.lang || '').toLowerCase();
    const german = lang.startsWith('de') || /\.(de|at|ch)$/.test(location.hostname) || (!lang && /\b(und|der|die|das|versand|kostenlos)\b/i.test(text.slice(0, 5000)));
    const imprint = [...d.links].some(a => IMPRINT.test(`${a.textContent} ${a.getAttribute('href')} ${a.title}`)) || /impressum/i.test(text) || LEGAL.test(text)
      // a footer that is not drawn yet often names the imprint's address in the page's own scripts and templates
      || PATH.test(d.documentElement.outerHTML.slice(0, 3e6));
    return {
      shop: isShop, german, imprint,
      canon: host(d.querySelector('link[rel=canonical]')?.href ?? ''),
      og: host(d.querySelector('meta[property="og:url"]')?.content ?? ''),
    };
  };

  // the address of an imprint page anywhere in the source ("/s/impressum", "\/pages\/impressum" in JSON)
  const PATH = /["'=(\s](https?:\\?\/\\?\/[^"'\s<>]*)?(\\?\/[^"'\s<>]*)?\\?\/(impressum|imprint|legal-notice|legal_notice|anbieterkennzeichnung)([\/.?#"'\-_][^"'\s<>]*)?["'\s)]/i;
  // The details an imprint must give under German law, not just the word (a missing page may repeat its address)
  const LEGAL = /§\s*5\s*(tmg|ddg)|angaben\s+gem(ä|ae)(ß|ss)|ust[\s.-]*id|umsatzsteuer[\s-]*identifikation|handelsregister|registergericht|registernummer|vertretungsberechtigt|vertreten\s+durch|geschäftsführ|inhaber(in)?\s*:/i;
  const plain = html => html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&auml;|&#228;/gi, 'ä').replace(/&szlig;|&#223;/gi, 'ß').replace(/&sect;|&#167;/gi, '§').replace(/&nbsp;|&#160;/gi, ' ');
  // No imprint linked on this page: look for one on the shop's own server, at the usual addresses of shop systems and
  // behind its contact, about and terms links (the law accepts an imprint there). Only the shop itself is asked.
  const imprintProbe = async () => {
    const home = new URL('/', location.href).href;
    const near = [...document.links].filter(a => a.origin === location.origin && a.href !== home
      && /kontakt|contact|über[\s-]?uns|ueber-uns|about|agb|rechtlich|legal|anbieter/i.test(`${a.textContent} ${a.pathname}`)).map(a => a.href.split('#')[0]);
    const fixed = ['/impressum', '/pages/impressum', '/policies/legal-notice', '/imprint', '/info/impressum.html'].map(p => new URL(p, location.origin).href);
    for (const u of [...new Set([...fixed, ...near])].slice(0, 9)) {
      try {
        const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(5000) });
        if (!r.ok || r.url === home || !/html|text/i.test(r.headers.get('content-type') ?? '')) continue;
        if (LEGAL.test(plain((await r.text()).slice(0, 500000)))) return true;
      } catch {}
    }
    return false;
  };
  return { RULES, scan, dom, shop, imprintProbe };
})();
