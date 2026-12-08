// Checks the live report inbox end to end with a marked test report and removes it again.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const keys = JSON.parse(readFileSync(fileURLToPath(new URL('../report/.secrets.json', import.meta.url)), 'utf8'));
const base = process.argv[2] || keys.url;
const call = (path, { key, origin, ...init } = {}) => fetch(base + path, {
  ...init,
  headers: { 'content-type': 'application/json', ...(key ? { authorization: `Bearer ${key}` } : {}), ...(origin ? { origin } : {}) },
});
let failed = 0;
const check = (name, ok, extra = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, extra); if (!ok) failed++; };

const report = {
  text: 'Testbericht (wird sofort gelöscht): Testkaffee test@example.org +49 170 1234567 https://example.org/a?token=geheim',
  lang: 'de', host: 'example.org', url: 'https://example.org/pfad/seite?token=geheim#frag',
  stats: { ads: 3, pop: 1, risk: 0, nested: { no: 1 } }, tech: { shield: '0.0.0-test', chrome: '1', os: 'win' },
  settings: { guard: true, shop: false, dns: 'AdGuard DNS' }, contact: 'test@example.org', ai: true,
};
// the same report without the AI tick: the maintenance run must never see or touch it
const quiet = { ...report, ai: false, text: 'Testbericht ohne KI-Haken (wird sofort gelöscht): Testkaffee' };
check('no origin is refused', (await call('/api/report', { method: 'POST', body: JSON.stringify(report) })).status === 403);
check('web page origin is refused', (await call('/api/report', { method: 'POST', origin: 'https://evil.example', body: JSON.stringify(report) })).status === 403);
check('empty text is refused', (await call('/api/report', { method: 'POST', origin: 'chrome-extension://test', body: JSON.stringify({ text: ' ' }) })).status === 400);
const sent = await (await call('/api/report', { method: 'POST', origin: 'chrome-extension://test', body: JSON.stringify(report) })).json();
check('report is taken', sent.ok && /^[0-9A-Z]{4}-[0-9A-Z]{4}$/.test(sent.id), sent.id);
const hush = await (await call('/api/report', { method: 'POST', origin: 'chrome-extension://test', body: JSON.stringify(quiet) })).json();
check('report without AI tick is taken', hush.ok, hush.id);

check('list needs a key', (await call('/api/reports')).status === 401);
check('wrong key is refused', (await call('/api/reports', { key: 'x'.repeat(43) })).status === 401);
const admin = (await (await call('/api/reports', { key: keys.ADMIN_TOKEN })).json()).reports.find(r => r.id === sent.id);
check('admin sees the report', !!admin);
check('address keeps no query or fragment', admin?.url === 'https://example.org/pfad/seite', admin?.url);
check('nested values are dropped', admin && !('nested' in admin.stats));
check('admin sees the contact', admin?.contact === 'test@example.org');
const adminQuiet = (await (await call('/api/reports', { key: keys.ADMIN_TOKEN })).json()).reports.find(r => r.id === hush.id);
check('admin sees both, with the AI tick stored', admin?.ai === 1 && adminQuiet?.ai === 0, `${admin?.ai}/${adminQuiet?.ai}`);

const seenByRoutine = (await (await call('/api/reports', { key: keys.ROUTINE_TOKEN })).json()).reports;
const routine = seenByRoutine.find(r => r.id === sent.id);
check('routine sees the report with AI tick', !!routine);
check('routine never sees a report without AI tick', !seenByRoutine.some(r => r.id === hush.id));
check('routine cannot change a report without AI tick', (await (await call(`/api/reports/${hush.id}`, { method: 'POST', key: keys.ROUTINE_TOKEN, body: JSON.stringify({ status: 'seen' }) })).json()).changed === 0);
check('routine gets no contact and no path', routine && !('contact' in routine) && !('url' in routine));
check('routine text has no mail, number or link details', routine && !/test@example|1234567|token=geheim/.test(routine.text), routine?.text);
check('routine may mark it seen', (await (await call(`/api/reports/${sent.id}`, { method: 'POST', key: keys.ROUTINE_TOKEN, body: JSON.stringify({ status: 'seen', note: 'Testnotiz' }) })).json()).changed === 1);
check('routine may not mark spam', (await call(`/api/reports/${sent.id}`, { method: 'POST', key: keys.ROUTINE_TOKEN, body: JSON.stringify({ status: 'spam' }) })).status === 403);
check('routine may not delete', (await call(`/api/reports/${sent.id}`, { method: 'DELETE', key: keys.ROUTINE_TOKEN })).status === 403);
check('admin deletes it', (await (await call(`/api/reports/${sent.id}`, { method: 'DELETE', key: keys.ADMIN_TOKEN })).json()).deleted === 1);
check('admin deletes the second', (await (await call(`/api/reports/${hush.id}`, { method: 'DELETE', key: keys.ADMIN_TOKEN })).json()).deleted === 1);
check('both are gone', !(await (await call('/api/reports', { key: keys.ADMIN_TOKEN })).json()).reports.some(r => [sent.id, hush.id].includes(r.id)));

const page = await call('/');
check('inbox page loads, not indexed', page.status === 200 && /noindex/.test(page.headers.get('x-robots-tag') || ''), page.headers.get('content-security-policy')?.slice(0, 40));
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
