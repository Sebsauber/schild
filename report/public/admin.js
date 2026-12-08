const $ = id => document.getElementById(id);
const STATUS = { new: 'neu', seen: 'gesehen', fixed: 'erledigt', spam: 'Spam' };
const FILTER = { open: r => r.status === 'new' || r.status === 'seen', fixed: r => r.status === 'fixed', spam: r => r.status === 'spam', all: () => true };
const LABEL = {
  ads: 'Werbung und Tracker', pop: 'Pop-ups', risk: 'Gefahren', cookies: 'Cookie-Banner', links: 'Link-Tracker', warning: 'Warnseite', why: 'Grund der Warnung',
  shield: 'Shield', chrome: 'Chrome', os: 'System', guard: 'Pop-up-Sperre', downloads: 'Downloads prüfen', toast: 'Kurze Meldung', fake: 'Fake-Warnung',
  shop: 'Shop-Hinweis', feed: 'Sicherheitswarnungen', notif: 'Benachrichtigungen gesperrt', dns: 'DNS', hint: 'Hinweise', paused: 'Auf dieser Seite pausiert',
};
let reports = [], filter = 'open';
const key = () => localStorage.getItem('shieldReportKey') || '';

const api = async (path, init = {}) => {
  const res = await fetch(path, { ...init, headers: { authorization: `Bearer ${key()}`, 'content-type': 'application/json' } });
  if (res.status === 401) throw Object.assign(new Error('auth'), { auth: true });
  return res.json();
};

const value = v => typeof v === 'boolean' ? (v ? 'an' : 'aus') : String(v);
const facts = (dl, title, obj) => {
  if (!obj) return;
  for (const [k, v] of Object.entries(obj)) {
    dl.append(Object.assign(document.createElement('dt'), { textContent: `${title}: ${LABEL[k] ?? k}` }), Object.assign(document.createElement('dd'), { textContent: value(v) }));
  }
};

const draw = () => {
  const shown = reports.filter(FILTER[filter]);
  $('summary').textContent = `${shown.length} von ${reports.length} Berichten. Alles wird nach 90 Tagen von selbst gelöscht.`;
  $('reports').replaceChildren(...shown.map(r => {
    const li = $('card').content.firstElementChild.cloneNode(true);
    li.dataset.status = r.status;
    li.querySelector('.rid').textContent = r.id;
    li.querySelector('.when').textContent = new Date(r.created).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' });
    li.querySelector('.chip').textContent = STATUS[r.status] ?? r.status;
    // without the tick the sender did not agree to AI processing, so this one stays out of Claude and every other AI
    li.querySelector('.lang').textContent = [r.lang, r.ai ? 'KI-Hilfe erlaubt' : 'nur für Menschen, nicht in eine KI kopieren'].filter(Boolean).join(' · ');
    // addresses stay plain text: a reported page can be a trap, so nothing here opens it by accident
    li.querySelector('.where').textContent = r.url ?? r.host ?? 'ohne Seite';
    li.querySelector('.text').textContent = r.text;
    const dl = li.querySelector('.facts');
    facts(dl, 'Gestoppt', r.stats);
    facts(dl, 'Technik', r.tech);
    facts(dl, 'Einstellung', r.settings);
    if (r.contact) {
      const dd = document.createElement('dd');
      dd.append(Object.assign(document.createElement('a'), { href: `mailto:${r.contact}?subject=${encodeURIComponent(`Shield, Bericht ${r.id}`)}`, textContent: r.contact }));
      dl.append(Object.assign(document.createElement('dt'), { textContent: 'Rückfragen an' }), dd);
    }
    li.querySelector('.note').textContent = r.note ? `Notiz: ${r.note}` : '';
    li.querySelectorAll('[data-s]').forEach(b => {
      b.hidden = b.dataset.s === r.status || (b.dataset.s === 'new' && r.status === 'new');
      b.onclick = async () => {
        await api(`/api/reports/${r.id}`, { method: 'POST', body: JSON.stringify({ status: b.dataset.s }) });
        r.status = b.dataset.s;
        draw();
      };
    });
    li.querySelector('[data-del]').onclick = async () => {
      if (!confirm(`Bericht ${r.id} endgültig löschen?`)) return;
      await api(`/api/reports/${r.id}`, { method: 'DELETE' });
      reports = reports.filter(x => x !== r);
      draw();
    };
    return li;
  }));
};

const load = async () => {
  try {
    ({ reports } = await api('/api/reports'));
    $('login').hidden = true;
    $('filters').hidden = $('actions').hidden = false;
    draw();
  } catch (e) {
    $('login').hidden = false;
    $('filters').hidden = $('actions').hidden = true;
    $('loginError').hidden = !(e.auth && key());
  }
};

$('login').onsubmit = e => {
  e.preventDefault();
  localStorage.setItem('shieldReportKey', $('key').value.trim());
  $('key').value = '';
  load();
};
$('logout').onclick = () => { localStorage.removeItem('shieldReportKey'); reports = []; draw(); load(); };
$('filters').onclick = e => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  filter = b.dataset.f;
  $('filters').querySelectorAll('[data-f]').forEach(x => x.ariaPressed = x === b);
  draw();
};
$('export').onclick = () => {
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([JSON.stringify(reports, null, 2)], { type: 'application/json' })),
    download: `shield-berichte-${new Date().toLocaleDateString('sv')}.json`,
  });
  a.click();
  URL.revokeObjectURL(a.href);
};
load();
