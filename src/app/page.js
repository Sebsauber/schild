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

  chrome.runtime.onMessage.addListener(m => {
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
