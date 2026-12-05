(() => {
  const OK = /(^|\.)(google\.\w+|youtube\.com|gstatic\.com|microsoft(online)?\.com|live\.com|office\.com|apple\.com|icloud\.com|paypal\.\w+|stripe\.com|klarna\.\w+|github\.com|gitlab\.com|facebook\.com|instagram\.com|x\.com|twitter\.com|linkedin\.com|discord\.com|twitch\.tv|reddit\.com|steamcommunity\.com|steampowered\.com|spotify\.com|amazon\.\w+|ebay\.\w+|dropbox\.com|zoom\.us|okta\.com|auth0\.com|yahoo\.com)$/;
  const site = h => h.replace(/^www\./, '').split('.').slice(/\.(com?|org|net|gov|edu|ac|ne|or)\.[a-z]{2}$/.test(h) ? -3 : -2).join('.');
  const anc = location.ancestorOrigins ?? [];
  const home = site(new URL(anc[anc.length - 1] ?? location.href).hostname);
  const { click } = HTMLElement.prototype, { submit } = HTMLFormElement.prototype;
  const { dispatchEvent } = EventTarget.prototype, { toString } = Function.prototype;
  const tell = (k, url) => dispatchEvent.call(document, new CustomEvent('schild', { detail: `${k} ${url}` }));
  const fake = new Proxy(() => {}, {
    get: (t, k) => k === 'closed' ? false : k === 'then' ? undefined : typeof k === 'symbol' || k in t ? Reflect.get(t, k) : fake,
    set: () => true,
    apply: () => fake,
  });
  const names = new WeakMap(), done = new WeakSet();
  const hide = f => (names.set(f, `function ${f.name}() { [native code] }`), f);
  let last = '', armed = 0;

  Function.prototype.toString = hide({ toString() { return names.get(this) ?? toString.call(this); } }.toString);

  const check = url => {
    let href = String(url ?? ''), ok = true;
    try {
      const u = new URL(href || 'about:blank', location.href), h = u.protocol === 'blob:' ? new URL(u.pathname).hostname : u.hostname;
      href = u.href;
      ok = OK.test(location.hostname) || OK.test(h) || href === last || !!h && site(h) === home && href !== location.href;
    } catch {}
    tell(ok ? 'ok' : 'b', href);
    if (!ok) armed = Date.now();
    return ok;
  };

  const patch = w => {
    try {
      if (w && !done.has(w)) {
        done.add(w);
        const { open } = w;
        w.open = hide({ open(...a) { return check(a[0]) ? open.apply(this, a) : fake; } }.open);
      }
    } catch {}
    return w;
  };
  patch(window);

  for (const [P, k] of [[HTMLIFrameElement, 'contentWindow'], [HTMLFrameElement, 'contentWindow'], [HTMLObjectElement, 'contentWindow'], [Document, 'defaultView']]) {
    const d = Object.getOwnPropertyDescriptor(P.prototype, k);
    const { get } = Object.getOwnPropertyDescriptor({ get [k]() { return patch(d.get.call(this)); } }, k);
    Object.defineProperty(P.prototype, k, { ...d, get: hide(get) });
  }

  const away = (t, url) => !!t && !/^_(self|top|parent)$/i.test(t) && !check(url);
  const pop = a => a instanceof HTMLAnchorElement && !a.hasAttribute('download') && away(a.target, a.href);
  HTMLElement.prototype.click = hide({ click() { pop(this) || click.call(this); } }.click);
  HTMLFormElement.prototype.submit = hide({ submit() { away(this.target, this.action) || submit.call(this); } }.submit);
  EventTarget.prototype.dispatchEvent = hide({ dispatchEvent(e) { return !(e?.type === 'click' && pop(this.closest?.('a[href]'))) && dispatchEvent.call(this, e); } }.dispatchEvent);

  addEventListener('pointerdown', e => { last = e.isTrusted && e.target.closest?.('a[href]')?.href || ''; }, true);
  self.navigation?.addEventListener('navigate', e => {
    if (Date.now() - armed < 1500 && !e.userInitiated && e.cancelable && site(new URL(e.destination.url).hostname) !== home) {
      e.preventDefault();
      tell('b', e.destination.url);
    }
  });
})();
