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
  return { RULES, scan, dom };
})();
