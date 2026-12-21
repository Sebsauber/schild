(() => {
  const site = h => h.replace(/^www\./, '').split('.').slice(/\.(com?|org|net|gov|edu|ac|ne|or)\.[a-z]{2}$/.test(h) ? -3 : -2).join('.');
  const anc = location.ancestorOrigins ?? [];
  const home = site(new URL(anc[anc.length - 1] ?? location.href).hostname);
  // After Shield is updated or reloaded, this copy keeps running in tabs that were open, but can no longer reach the
  // extension: chrome.runtime.id is gone and sendMessage throws at once ("Extension context invalidated"). It goes quiet then.
  const post = m => { if (!chrome.runtime?.id) return; try { chrome.runtime.sendMessage(m).catch(() => {}); } catch {} };
  const send = (what, url) => post({ what: `schild:${what}`, url });
  const make = (tag, textContent = '', props) => Object.assign(document.createElement(tag), { textContent }, props);
  const CSS = `div{display:flex;align-items:center;gap:2px;min-height:48px;box-sizing:border-box;padding:4px 6px 4px 16px;border-radius:14px;
background:#2d3130;color:#eef1ef;font:500 14px/20px system-ui,sans-serif;box-shadow:0 4px 14px #0005;
transition:transform .62s linear(0,.108,.329,.561,.753,.89,.975,1.02,1.037,1.037,1.031,1.022,1.013,1.007,1.003,1,.999,1),opacity .2s}
@starting-style{div{opacity:0;transform:translateY(calc(100% + 32px))}}
.off{opacity:0;transform:translateY(calc(100% + 32px))}span{margin-right:10px}
button{all:unset;cursor:pointer;padding:10px 12px;border-radius:99px;color:#83d5c3;font-weight:600}
button:hover{background:#ffffff1c}button:focus-visible{outline:2px solid #83d5c3}
@media (prefers-reduced-motion:reduce){div{transition:opacity .2s}}`;
  let on = true, last = '', count = 0, timer, box;

  chrome.storage.local.get('schild').then(({ schild: c = {} }) => { on = c.guard !== false && !c.allow?.includes(home); });

  document.addEventListener('schild', e => {
    const [k, ...url] = String(e.detail).split(' ');
    send(k === 'b' ? 'blocked' : 'hint', url.join(' '));
  });

  const link = e => { const a = e.target.closest?.('a[href]'); return a instanceof HTMLAnchorElement ? a : null; };
  const trap = a => {
    if (site(a.hostname) === home) return false;
    const r = a.getBoundingClientRect(), s = getComputedStyle(a);
    return r.width * r.height > innerWidth * innerHeight / 3 || +s.opacity < .1
      || !(a.textContent.trim() || a.title || a.ariaLabel || a.querySelector('img,svg,picture,video,canvas'));
  };
  const note = e => { const a = link(e); if (a && !trap(a)) send('hint', a.href); };

  // Link wrappers log every click before they pass it on (l.facebook.com/l.php?u=..., google.com/url?q=...).
  // At the click the link gets its real target back. Only on clicks: a wrapper opened from outside keeps its own notice page.
  const WRAP = [
    [/^(l|lm)\.facebook\.com$|^l\.messenger\.com$/, /^\/l\.php$/, ['u']],
    [/^l\.instagram\.com$|^l\.threads\.(net|com)$/, /^\/$/, ['u']],
    [/^(www\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/, /^\/url$/, ['q', 'url']],
    [/^(www\.)?youtube\.com$/, /^\/redirect$/, ['q']],
    [/^out\.reddit\.com$/, /^\//, ['url']],
    [/^steamcommunity\.com$/, /^\/linkfilter\/?$/, ['u', 'url']],
    [/^(www\.)?linkedin\.com$/, /^\/(redir\/redirect|safety\/go)\/?$/, ['url']],
    [/^(m\.)?vk\.com$/, /^\/away\.php$/, ['to']],
    [/^slack-redir\.net$/, /^\/link$/, ['url']],
  ];
  const unwrap = href => {
    try {
      const u = new URL(href), w = WRAP.find(([h, p]) => h.test(u.hostname) && p.test(u.pathname));
      const to = w && w[2].map(k => u.searchParams.get(k)).find(Boolean);
      return to && /^https?:$/.test(new URL(to).protocol) ? new URL(to).href : '';
    } catch { return ''; }
  };
  const straight = e => {
    const a = link(e), to = a && !paused && unwrap(a.href);
    if (!to) return;
    a.href = to;
    send('link');
  };
  let paused = false;
  chrome.storage.local.get('schild').then(({ schild: c = {} }) => { paused = !!c.allow?.includes(home); });
  for (const type of ['click', 'auxclick', 'contextmenu']) addEventListener(type, straight, true);

  addEventListener('pointerdown', note, true);
  addEventListener('contextmenu', note, true);
  addEventListener('keydown', e => e.key === 'Enter' && note(e), true);
  addEventListener('click', e => {
    const a = link(e);
    if (!on || !e.isTrusted || !a?.target || /^_(self|top|parent)$/i.test(a.target) || !trap(a)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    a.style.setProperty('pointer-events', 'none', 'important');
    send('blocked', a.href);
  }, true);

  const hide = () => {
    const b = box;
    box = null;
    count = 0;
    b?.classList.add('off');
    setTimeout(() => b?.getRootNode().host.remove(), 400);
  };

  const SUM = `div{display:flex;align-items:center;gap:8px;padding:7px 14px 7px 10px;border-radius:99px;cursor:default;
background:#2d3130;color:#eef1ef;font:500 13px/18px system-ui,sans-serif;box-shadow:0 4px 14px #0004;
transition:transform .5s linear(0,.108,.329,.561,.753,.89,.975,1.02,1.037,1.037,1.031,1.022,1.013,1.007,1.003,1,.999,1),opacity .2s}
@starting-style{div{opacity:0;transform:translateY(-14px) scale(.96)}}
.off{opacity:0;transform:translateY(-14px) scale(.96)}svg{width:18px;height:18px;fill:#83d5c3;flex:none}b{font-weight:700}
@media (prefers-reduced-motion:reduce){div{transition:opacity .2s}}`;
  const summary = m => {
    const t = (k, ...a) => chrome.i18n.getMessage(`s_${k}`, a);
    const counted = (key, n) => {
      const form = c => t(`count${key}_${c}`, '\uE000');
      const [pre, post] = (form(new Intl.PluralRules(t('lang')).select(n)) || form('other')).split('\uE000');
      return post === undefined ? [pre] : [pre, make('b', n.toLocaleString()), post];
    };
    const parts = [['ads', 'Ads'], ['cookies', 'Cookies'], ['links', 'Links'], ['pop', 'Pops'], ['risk', 'Risks']].filter(([k]) => m[k] > 0);
    const host = make('schild-sum', '', { popover: 'manual', dir: chrome.i18n.getMessage('@@bidi_dir') });
    host.style.cssText = 'position:fixed;inset:16px 16px auto auto;margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:auto';
    const pill = make('div');
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 -960 960 960');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M467-85q-6-1-12-3-135-45-215-166.5T160-516v-189q0-25 14.5-45t37.5-29l240-90q14-5 28-5t28 5l240 90q23 9 37.5 29t14.5 45v189q0 140-80 261.5T505-88q-6 2-12 3t-13 1q-7 0-13-1Z');
    icon.append(path);
    const text = make('span', `${t('sumHead')} `);
    parts.forEach(([k, key], i) => text.append(...i ? [' · '] : [], ...counted(key, m[k])));
    pill.append(icon, text);
    host.attachShadow({ mode: 'closed' }).append(make('style', SUM), pill);
    document.documentElement.append(host);
    host.showPopover?.();
    let timer;
    const close = () => { pill.classList.add('off'); setTimeout(() => host.remove(), 400); };
    const later = ms => { clearTimeout(timer); timer = setTimeout(close, ms); };
    pill.onclick = close;
    pill.onpointerenter = () => clearTimeout(timer);
    pill.onpointerleave = () => later(1500);
    later(3000);
  };

  const CMP = '#onetrust-consent-sdk,#onetrust-banner-sdk,#usercentrics-root,#usercentrics-cmp-ui,#CybotCookiebotDialog,[id^="sp_message_container_"],'
    + '#didomi-host,.qc-cmp2-container,#cmpbox,#cmpwrapper,#truste-consent-track,.cc-window,#cookie-law-info-bar,#BorlabsCookieBox,.fc-consent-root,'
    + '#iubenda-cs-banner,.cmplz-cookiebanner,#cookiescript_injected,#axeptio_overlay,#tarteaucitronRoot,#cookie-banner,#cookieBanner,#cookie-notice,'
    + '#consent-banner,#gdpr-consent-tool-wrapper,[role=dialog][aria-label*=cookie i],[role=dialog][aria-label*=datenschutz i]';
  const CFG = /_sp_\w*|__tcfapi|__cmp\b|usercentrics|didomi|cookiebot|onetrust|consentmanager/i;
  const RES = /sourcepoint|privacy-mgmt|\/unified\/[\d.]*\/?|wrapperMessag|usercentrics|didomi|cookiebot|onetrust|cookielaw|consentmanager|[/.-]cmp[/.-]/i;
  const AGREED = /(^|;\s*)(euconsent-v2|consentUUID|OptanonAlertBoxClosed|CookieConsent|didomi_token|borlabs-cookie|cmplz_consented_services|uc_user_interaction)=/;
  // A banner counts as stopped when the page runs a consent tool, nothing covers the middle of the page,
  // and the visitor had not agreed earlier (then no banner would have come anyway).
  const cmpStopped = net => {
    const present = net || document.querySelector(CMP) || [...document.scripts].some(s => !s.src && CFG.test(s.textContent))
      || performance.getEntriesByType('resource').some(e => RES.test(e.name));
    let agreed = AGREED.test(document.cookie);
    try { agreed ||= Object.keys(localStorage).some(k => /^(uc_user_interaction|didomi_token)/.test(k)); } catch {}
    const cover = [[.5, .5], [.5, .8]].some(([x, y]) => {
      for (let e = document.elementFromPoint(innerWidth * x, innerHeight * y); e && e !== document.body; e = e.parentElement) {
        if (getComputedStyle(e).position === 'fixed') { const r = e.getBoundingClientRect(); return r.width * r.height > innerWidth * innerHeight * .25; }
      }
      return false;
    });
    return present && !agreed && !cover ? 1 : 0;
  };

  // Fake check on the page itself: does it ask for a secret, and whom does it pretend to be? Only the signs go to the
  // background, which knows the brands; nothing leaves the computer. Phishing kits often draw their form late, so watch a while.
  if (window === top && /^https?:$/.test(location.protocol)) {
    const SEED = /(seed|recovery|secret|mnemonic|backup)[\s-]*(phrase|words?)|wiederherstellungs(phrase|satz|wörter)|geheime[nr]?\s*(phrase|satz)|(12|24)[\s-]*(words?|wörter)|private\s*key/i;
    const LOGINF = /user|e-?mail|login|phone|mobile|handy|telefon|account|konto|kunden|customer|member|otp|passcode|\bpin\b|\bssn\b|apple\s?id/i;
    const NEWS = /newsletter|subscribe|abonn|inscri|suscri|iscriviti|nieuwsbrief/i;
    const PERSONAL = /name|address|adress|street|stra(ss|ß)e|zip|postal|postcode|\bplz\b|city|stadt|\bort\b|phone|telefon|mobile|handy|birth|geburt|\bdob\b/i;
    const WALLET = /connect\s*(your\s*)?wallet|wallet\s*connect|claim\s*(now|reward|airdrop|tokens?)|airdrop|(restore|import|sync|validate|verify|unlock|migrate|rectify)\s*(your\s*)?wallet/i;
    const asked = () => {
      const a = [];
      if (document.querySelector('input[type=password]')) a.push('password');
      if (document.querySelector('input[autocomplete^="cc-"],input[name*=cardnum i],input[name*=card_num i],input[id*=cardnum i],input[name*=cvv i],input[name*=cvc i],input[placeholder*=cvv i],input[placeholder*=cvc i]')) a.push('card');
      if (document.querySelector('input[name*=iban i],input[id*=iban i],input[placeholder*=iban i]')) a.push('bank');
      const inputs = document.querySelectorAll('textarea,input:not([type]),input[type=text]').length;
      if ((document.querySelector('textarea') || inputs >= 12) && SEED.test(document.body?.innerText.slice(0, 6000) ?? '')) a.push('seed');
      // a short form that wants an e-mail, phone or user name: step one of most login kits; not a search box, newsletter or contact form
      const seen = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
      const fields = [...document.querySelectorAll('input')].filter(i => !/^(hidden|search|submit|button|checkbox|radio|image|reset|range|color|file|date)$/i.test(i.type)
        && !i.closest('[role=search]') && seen(i));
      const who = fields.find(i => /^(email|tel)$/i.test(i.type) || /username|email|tel|one-time-code/.test(i.autocomplete)
        || LOGINF.test(`${i.name} ${i.id} ${i.placeholder} ${i.getAttribute('aria-label') ?? ''}`));
      const box = who && (who.closest('form') ?? who.parentElement?.parentElement?.parentElement);
      if (who && fields.length <= 6 && !box?.querySelector('textarea') && !NEWS.test(box?.innerText?.slice(0, 1500) ?? '')) a.push('login');
      // name, address, phone: what parcel and toll scams collect before they ask for the card
      if (fields.filter(i => PERSONAL.test(`${i.name} ${i.id} ${i.placeholder} ${i.autocomplete} ${i.getAttribute('aria-label') ?? ''}`)).length >= 3) a.push('data');
      if ([...document.querySelectorAll('button,a,[role=button]')].slice(0, 300).some(b => WALLET.test(b.textContent ?? ''))) a.push('wallet');
      return a;
    };
    const hostOf = u => { try { return new URL(u, location.href).hostname; } catch { return ''; } };
    // "Sign in with Google", "Mit PayPal bezahlen" or a "Google Play" badge is a button, not a disguise
    const strip = s => s.replace(/\b(sign|log)\s?(in|up|on)\s+(with|via|using)\s+[\w.+&-]+/gi, '').replace(/\b(continue|pay|checkout)\s+with\s+[\w.+&-]+/gi, '')
      .replace(/\b(mit|über)\s+[\w.+&-]+\s+(anmelden|einloggen|registrieren|fortfahren|weiter|bezahlen)/gi, '')
      .replace(/\b(google\s?play|play\s?store|app\s?store|microsoft\s?store|appgallery|galaxy\s?store)\b/gi, '');
    let sent = '';
    const look = () => {
      if (!chrome.runtime?.id) return watch.disconnect();
      // the site's own WordPress admin login ("Log In ‹ Spotify Japan ‹ WordPress") names the site, not a disguise
      if (/\/wp-login\.php$/.test(location.pathname) && document.querySelector('form#loginform')) return;
      // so does a firm's own Exchange server (Outlook on the web), when the form goes back to that server
      if (/^\/owa\/auth\/logon\.aspx$/i.test(location.pathname) && [...document.forms].some(f => new URL(f.action, location.href).host === location.host && /\/owa\/auth\.owa$/i.test(new URL(f.action, location.href).pathname))) return;
      const asks = asked();
      if (!asks.length || asks.join() === sent) return;
      sent = asks.join();
      const field = document.querySelector('input[type=password],input[autocomplete^="cc-"],textarea,input[name*=iban i]');
      const limit = field ? field.getBoundingClientRect().bottom + scrollY + 40 : Infinity;
      const logos = [...document.images].filter(i => Math.max(i.width, i.naturalWidth) >= 32 && i.getBoundingClientRect().top + scrollY < limit).slice(0, 20);
      const text = sel => [...document.querySelectorAll(sel)].slice(0, 40).map(e => (e.textContent || e.value || '').trim()).filter(Boolean).join(' | ');
      post({
        what: 'schild:page', asks,
        title: strip(document.title).slice(0, 300),
        site: document.querySelector('meta[property="og:site_name"],meta[name="application-name"]')?.content?.slice(0, 200) ?? '',
        heads: strip(text('h1,h2,h3,legend,label,button,input[type=submit],[role=heading]')).slice(0, 2000),
        alts: logos.map(i => i.alt).filter(Boolean).join(' | ').slice(0, 500),
        icons: [...document.querySelectorAll('link[rel~=icon],link[rel=apple-touch-icon]')].map(l => hostOf(l.href)),
        logos: logos.map(i => hostOf(i.currentSrc || i.src)),
        posts: [...document.forms].map(f => hostOf(f.getAttribute('action') ?? '')).filter(Boolean),
        kit: globalThis.schildKit?.dom() ?? null,
      });
    };
    const watch = new MutationObserver(() => { clearTimeout(watch.t); watch.t = setTimeout(look, 400); });
    addEventListener('DOMContentLoaded', () => { look(); watch.observe(document.documentElement, { childList: true, subtree: true }); setTimeout(() => watch.disconnect(), 20000); });
    addEventListener('load', look);

    // Shop check: the signs of a fake shop go to the background, which knows the established sites and the exceptions.
    // A hint may come back (schild:shopHint); a shop is never blocked. Shops that draw themselves late get a second look.
    // A missing imprint counts only once the footer had its chance (many shops draw it when the visitor scrolls down),
    // or at once in the cart and at the checkout, where the money goes.
    let shopSent = false, shopWait = false;
    const atBottom = () => scrollY + innerHeight >= document.documentElement.scrollHeight - 400;
    const buying = /cart|warenkorb|basket|checkout|kasse|bestellung/i.test(location.pathname);
    const shopLook = (scrolled = false) => {
      if (shopSent || !chrome.runtime?.id) return;
      const s = globalThis.schildKit?.shop?.();
      if (!s?.shop) return;
      if (s.german && !s.imprint && !buying && !scrolled && !atBottom()) {
        if (shopWait) return;
        shopWait = true;
        const on = () => { if (atBottom()) { removeEventListener('scroll', on); setTimeout(() => shopLook(true), 1500); } };
        return addEventListener('scroll', on, { passive: true });
      }
      shopSent = true;
      post({ what: 'schild:shop', ...s });
    };
    addEventListener('load', () => { setTimeout(shopLook, 2500); setTimeout(shopLook, 7000); });
  }

  const HINT = `div{position:relative;display:grid;grid-template-columns:auto 1fr;gap:2px 12px;box-sizing:border-box;width:min(560px,calc(100vw - 32px));
padding:14px 14px 10px 16px;border-radius:16px;background:#fbe9a6;color:#2b2200;font:400 14px/20px system-ui,sans-serif;
box-shadow:0 6px 20px #0003,0 0 0 1px #0000000f;transition:transform .55s linear(0,.108,.329,.561,.753,.89,.975,1.02,1.037,1.037,1.031,1.022,1.013,1.007,1.003,1,.999,1),opacity .2s}
@starting-style{div{opacity:0;transform:translateY(-24px)}}.off{opacity:0;transform:translateY(-24px)}
svg{grid-row:span 2;width:24px;height:24px;fill:#7a5a00;margin-top:1px}b{font-weight:700;font-size:15px}p{margin:0;color:#3d3100}
nav{grid-column:2;display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 0 -12px}
button{all:unset;cursor:pointer;padding:8px 12px;border-radius:99px;color:#5c4400;font-weight:600}
button:hover{background:#0000000f}button:active{transform:scale(.97)}button:focus-visible{outline:2px solid #7a5a00}
@media (prefers-reduced-motion:reduce){div{transition:opacity .2s}}`;
  const shopHint = m => {
    if (window !== top || document.querySelector('schild-shop')) return;
    const t = (k, ...a) => chrome.i18n.getMessage(`s_${k}`, a);
    const host = make('schild-shop', '', { popover: 'manual', dir: chrome.i18n.getMessage('@@bidi_dir') });
    host.style.cssText = 'position:fixed;inset:16px auto auto 50%;transform:translateX(-50%);margin:0;padding:0;border:0;background:none;overflow:visible';
    const card = make('div');
    card.setAttribute('role', 'alert');
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 -960 960 960');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M109-120q-11 0-20-5.5T75-140q-5-9-5.5-19.5T75-180l370-640q6-10 15.5-15t19.5-5q10 0 19.5 5t15.5 15l370 640q6 10 5.5 20.5T885-140q-5 9-14 14.5t-20 5.5H109Zm371-120q17 0 28.5-11.5T520-280q0-17-11.5-28.5T480-320q-17 0-28.5 11.5T440-280q0 17 11.5 28.5T480-240Zm0-120q17 0 28.5-11.5T520-400v-120q0-17-11.5-28.5T480-560q-17 0-28.5 11.5T440-520v120q0 17 11.5 28.5T480-360Z');
    icon.append(path);
    const why = m.signs.map(s => t(`shopSign_${s}`, m.other ?? '')).filter(Boolean).join(' ');
    const close = () => { card.classList.add('off'); setTimeout(() => host.remove(), 400); };
    card.append(icon, make('b', t('shopHead')), make('p', `${why} ${t('shopAdvice')}`),
      make('nav', '', {}));
    card.lastChild.append(make('button', t('shopOk'), { onclick: () => { send('shopOk'); close(); } }),
      make('button', t('shopTrust'), { onclick: () => { send('shopTrust'); close(); } }));
    host.attachShadow({ mode: 'closed' }).append(make('style', HINT), card);
    document.documentElement.append(host);
    host.showPopover?.();
  };

  chrome.runtime.onMessage.addListener((m, _, reply) => {
    if (m.what === 'schild:cmp' && window === top) return reply(cmpStopped(m.net));
    if (m.what === 'schild:sum' && window === top) return summary(m);
    if (m.what === 'schild:shopHint') return shopHint(m);
    if (m.what === 'schild:imprint' && window === top) {
      globalThis.schildKit.imprintProbe().then(reply, () => reply(null));
      return true;
    }
    if (m.what !== 'schild:toast') return;
    last = m.url;
    count++;
    if (!box) {
      const host = make('schild-toast', '', { popover: 'manual', dir: chrome.i18n.getMessage('@@bidi_dir') });
      host.style.cssText = 'position:fixed;inset:auto auto 24px 24px;margin:0;padding:0;border:0;background:none;overflow:visible';
      box = make('div');
      box.append(make('span'), make('button', chrome.i18n.getMessage('s_open'), { onclick: () => { send('open', last); hide(); } }),
        make('button', chrome.i18n.getMessage('s_allowAlways'), { onclick: () => { send('allow'); hide(); } }));
      host.attachShadow({ mode: 'closed' }).append(make('style', CSS), box);
      document.documentElement.append(host);
      host.showPopover?.();
    }
    box.firstChild.textContent = count > 1 ? chrome.i18n.getMessage('s_toastMany', [String(count)]) : chrome.i18n.getMessage('s_toastOne');
    clearTimeout(timer);
    timer = setTimeout(hide, 6000);
  });
})();
