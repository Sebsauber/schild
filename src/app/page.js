(() => {
  const site = h => h.replace(/^www\./, '').split('.').slice(/\.(com?|org|net|gov|edu|ac|ne|or)\.[a-z]{2}$/.test(h) ? -3 : -2).join('.');
  const anc = location.ancestorOrigins ?? [];
  const home = site(new URL(anc[anc.length - 1] ?? location.href).hostname);
  const send = (what, url) => chrome.runtime.sendMessage({ what: `schild:${what}`, url }).catch(() => {});
  const make = (tag, textContent = '', props) => Object.assign(document.createElement(tag), { textContent }, props);
  const CSS = `div{display:flex;align-items:center;gap:2px;min-height:48px;box-sizing:border-box;padding:4px 6px 4px 16px;border-radius:14px;
background:#2d3130;color:#eef1ef;font:500 14px/20px system-ui,sans-serif;box-shadow:0 4px 14px #0005;
transition:transform .62s linear(0,.108,.329,.561,.753,.89,.975,1.02,1.037,1.037,1.031,1.022,1.013,1.007,1.003,1,.999,1),opacity .2s}
@starting-style{div{opacity:0;transform:translateY(calc(100% + 32px))}}
.off{opacity:0;transform:translateY(calc(100% + 32px))}span{margin-right:10px}
button{all:unset;cursor:pointer;padding:10px 12px;border-radius:99px;color:#83d5c3;font-weight:600}
button:hover{background:#ffffff1c}button:focus-visible{outline:2px solid #83d5c3}`;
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
    const t = k => chrome.i18n.getMessage(`s_${k}`);
    const parts = [['ads', 'ads'], ['cookies', 'cookies'], ['links', 'links'], ['pop', 'pops'], ['risk', 'risks']].filter(([k]) => m[k] > 0);
    const host = make('schild-sum', '', { popover: 'manual' });
    host.style.cssText = 'position:fixed;inset:16px 16px auto auto;margin:0;padding:0;border:0;background:none;overflow:visible;pointer-events:auto';
    const pill = make('div');
    const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 -960 960 960');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M467-85q-6-1-12-3-135-45-215-166.5T160-516v-189q0-25 14.5-45t37.5-29l240-90q14-5 28-5t28 5l240 90q23 9 37.5 29t14.5 45v189q0 140-80 261.5T505-88q-6 2-12 3t-13 1q-7 0-13-1Z');
    icon.append(path);
    const text = make('span', `${t('sumHead')} `);
    parts.forEach(([k, label], i) => text.append(...i ? [' · '] : [], make('b', m[k].toLocaleString()), ` ${t(label)}`));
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

  chrome.runtime.onMessage.addListener((m, _, reply) => {
    if (m.what === 'schild:cmp' && window === top) return reply(cmpStopped(m.net));
    if (m.what === 'schild:sum' && window === top) return summary(m);
    if (m.what !== 'schild:toast') return;
    last = m.url;
    count++;
    if (!box) {
      const host = make('schild-toast', '', { popover: 'manual' });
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
