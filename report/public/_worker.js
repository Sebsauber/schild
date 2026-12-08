// Receives Shield problem reports and keeps them for 90 days in an EU database that only the maintainers can read.
const DAY = 864e5, KEEP = 90 * DAY, ROUTINE_WINDOW = 7 * DAY;
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const STATUS = ['new', 'seen', 'fixed', 'spam'];

const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex', ...extra },
});
const cors = origin => origin.startsWith('chrome-extension://')
  ? { 'access-control-allow-origin': origin, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type', vary: 'origin' }
  : {};

const newId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => ALPHABET[b & 31]).join('').replace(/^(.{4})/, '$1-');
const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
// only flat records of short plain values get through, nothing nested and no long strings
const flat = (v, max) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.entries(v).slice(0, max)
    .filter(([k, x]) => /^[A-Za-z_]{1,24}$/.test(k) && ['string', 'number', 'boolean'].includes(typeof x))
    .map(([k, x]) => [k, typeof x === 'string' ? x.slice(0, 80) : x]))
  : null;
const text = v => v ? JSON.stringify(v) : null;

const clean = body => {
  const out = { text: str(body?.text, 2000), lang: str(body?.lang, 12) || null };
  if (out.text.length < 3) return null;
  const host = str(body.host, 253).toLowerCase();
  if (/^[a-z0-9.-]+$/.test(host)) out.host = host;
  if (out.host && typeof body.url === 'string') {
    try {
      const u = new URL(body.url);
      // never the query or the fragment: that is where tokens and personal details live
      if (/^https?:$/.test(u.protocol) && u.hostname.replace(/^www\./, '') === out.host.replace(/^www\./, '')) out.url = (u.origin + u.pathname).slice(0, 500);
    } catch {}
  }
  out.stats = flat(body.stats, 20);
  out.tech = flat(body.tech, 10);
  out.settings = flat(body.settings, 30);
  const mail = str(body.contact, 254);
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) out.contact = mail;
  // only an explicit tick in the form lets the AI-assisted maintenance run read the report
  out.ai = body.ai === true ? 1 : 0;
  return out;
};

// what the daily maintenance run gets: no contact, no path, and no addresses or numbers from the free text
const redact = r => ({
  id: r.id, created: r.created, status: r.status, lang: r.lang, host: r.host, note: r.note,
  stats: parse(r.stats), tech: parse(r.tech), settings: parse(r.settings),
  text: r.text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[E-Mail]')
    .replace(/\bhttps?:\/\/\S+/gi, m => { try { return new URL(m).hostname; } catch { return '[Link]'; } })
    .replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}\b/g, '[Nummer]')
    .replace(/\+?\d[\d\s/().-]{5,}\d/g, '[Nummer]'),
});
const parse = v => { try { return v ? JSON.parse(v) : null; } catch { return null; } };
const full = r => ({ ...r, stats: parse(r.stats), tech: parse(r.tech), settings: parse(r.settings) });

const same = async (a, b) => {
  if (!a || !b) return false;
  const [x, y] = await Promise.all([a, b].map(s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
  return crypto.subtle.timingSafeEqual(x, y);
};
const who = async (request, env) => {
  const h = request.headers.get('authorization') || '';
  const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
  if (await same(token, env.ADMIN_TOKEN)) return 'admin';
  if (await same(token, env.ROUTINE_TOKEN)) return 'routine';
  return null;
};
const purge = env => env.DB.prepare('DELETE FROM reports WHERE created < ?').bind(Date.now() - KEEP);

async function receive(request, env) {
  const origin = request.headers.get('origin') || '';
  // reports come from the extension window; anything else is not a Shield user pressing send
  if (!origin.startsWith('chrome-extension://')) return json({ ok: false, error: 'origin' }, 403);
  const raw = await request.text();
  if (raw.length > 12000) return json({ ok: false, error: 'size' }, 413, cors(origin));
  let body;
  try { body = JSON.parse(raw); } catch { return json({ ok: false, error: 'json' }, 400, cors(origin)); }
  const r = clean(body);
  if (!r) return json({ ok: false, error: 'text' }, 400, cors(origin));
  const now = Date.now();
  const load = await env.DB.prepare('SELECT COUNT(*) AS day, SUM(created > ?1) AS recent FROM reports WHERE created > ?2').bind(now - 6e5, now - DAY).first();
  // a flood of reports must not fill the database, so there is a ceiling per ten minutes and per day
  if ((load?.recent ?? 0) >= 30 || (load?.day ?? 0) >= 500) return json({ ok: false, error: 'busy' }, 429, cors(origin));
  const id = newId();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO reports (id, created, status, lang, text, host, url, stats, tech, settings, contact, ai) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, now, 'new', r.lang, r.text, r.host ?? null, r.url ?? null, text(r.stats), text(r.tech), text(r.settings), r.contact ?? null, r.ai),
    purge(env),
  ]);
  return json({ ok: true, id }, 200, cors(origin));
}

async function list(request, env, role) {
  await purge(env).run();
  const since = Number(new URL(request.url).searchParams.get('since')) || 0;
  if (role === 'admin') {
    const { results } = await env.DB.prepare('SELECT * FROM reports WHERE created >= ? ORDER BY created DESC LIMIT 1000').bind(since).all();
    return json({ ok: true, reports: results.map(full) });
  }
  const { results } = await env.DB.prepare("SELECT * FROM reports WHERE created >= ? AND ai = 1 AND status IN ('new', 'seen') ORDER BY created DESC LIMIT 200")
    .bind(Math.max(since, Date.now() - ROUTINE_WINDOW)).all();
  return json({ ok: true, reports: results.map(redact) });
}

async function change(request, env, role, id) {
  if (request.method === 'DELETE') {
    if (role !== 'admin') return json({ ok: false }, 403);
    const r = await env.DB.prepare('DELETE FROM reports WHERE id = ?').bind(id).run();
    return json({ ok: true, deleted: r.meta.changes });
  }
  let body = {};
  try { body = await request.json(); } catch {}
  const status = STATUS.includes(body.status) ? body.status : null;
  // the maintenance run may mark what it looked at and leave a short note, nothing more
  if (role === 'routine' && status && !['seen', 'fixed'].includes(status)) return json({ ok: false }, 403);
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 300) : null;
  const r = await env.DB.prepare(`UPDATE reports SET status = COALESCE(?, status), note = COALESCE(?, note) WHERE id = ?${role === 'routine' ? ' AND ai = 1' : ''}`).bind(status, note, id).run();
  return json({ ok: true, changed: r.meta.changes });
}

const page = async (request, env) => {
  const res = await env.ASSETS.fetch(request);
  const headers = new Headers(res.headers);
  headers.set('x-robots-tag', 'noindex, nofollow');
  headers.set('referrer-policy', 'no-referrer');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  return new Response(res.body, { status: res.status, headers });
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    if (path === '/api/report') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(request.headers.get('origin') || '') });
      if (request.method === 'POST') return receive(request, env);
      return json({ ok: false }, 405);
    }
    if (path === '/api/reports' || path.startsWith('/api/reports/')) {
      const role = await who(request, env);
      if (!role) return json({ ok: false, error: 'auth' }, 401);
      const id = path.split('/')[3];
      if (!id && request.method === 'GET') return list(request, env, role);
      if (id && /^[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(id) && ['POST', 'DELETE'].includes(request.method)) return change(request, env, role, id);
      return json({ ok: false }, 405);
    }
    if (path.startsWith('/api/')) return json({ ok: false }, 404);
    return page(request, env);
  },
};
