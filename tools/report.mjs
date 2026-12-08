// Sets up and deploys the private report inbox (Cloudflare Pages + D1 in the EU).
// Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID, from the environment or from a .env file: node tools/report.mjs [path/to/.env]
// The two access keys live only in report/.secrets.json (never committed) and as encrypted secrets on Cloudflare.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const file = process.argv[2];
const env = { ...process.env, ...(file ? Object.fromEntries(readFileSync(file, 'utf8').split(/\r?\n/).filter(l => /^[A-Z_]+=/.test(l)).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()])) : {}) };
const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account } = env;
if (!token || !account) throw new Error('CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are needed');
const PROJECT = 'shield-report', DB = 'shield-reports';

const api = async (path, init = {}) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' } });
  const j = await r.json().catch(() => ({}));
  if (!j.success && !init.soft) throw new Error(`${path}: ${r.status} ${(j.errors || []).map(e => e.message).join('; ')}`);
  return j.result;
};

let db = (await api(`/d1/database?name=${DB}`)).find(d => d.name === DB);
if (!db) db = await api('/d1/database', { method: 'POST', body: JSON.stringify({ name: DB, jurisdiction: 'eu' }) });
const id = db.uuid;
const toml = at('report/wrangler.toml');
writeFileSync(toml, readFileSync(toml, 'utf8').replace(/database_id = "[^"]*"/, `database_id = "${id}"`));
const sql = q => api(`/d1/database/${id}/query`, { method: 'POST', body: JSON.stringify({ sql: q }) });
await sql(readFileSync(at('report/schema.sql'), 'utf8'));
// tables made before the AI consent tick existed get the column added once
const [{ results: cols }] = await sql('PRAGMA table_info(reports)');
if (!cols.some(c => c.name === 'ai')) await sql('ALTER TABLE reports ADD COLUMN ai INTEGER NOT NULL DEFAULT 0');
console.log('database', DB, id, db.jurisdiction ?? '', cols.some(c => c.name === 'ai') ? '' : '(ai column added)');

const project = await api(`/pages/projects/${PROJECT}`, { soft: true }) ?? await api('/pages/projects', { method: 'POST', body: JSON.stringify({ name: PROJECT, production_branch: 'main' }) });
console.log('project', project.name, project.subdomain);

const store = at('report/.secrets.json');
const keys = existsSync(store) ? JSON.parse(readFileSync(store, 'utf8')) : {};
keys.ADMIN_TOKEN ||= randomBytes(32).toString('base64url');
keys.ROUTINE_TOKEN ||= randomBytes(32).toString('base64url');
keys.url = `https://${project.subdomain}`;
writeFileSync(store, JSON.stringify(keys, null, 2) + '\n');
const secrets = { ADMIN_TOKEN: { type: 'secret_text', value: keys.ADMIN_TOKEN }, ROUTINE_TOKEN: { type: 'secret_text', value: keys.ROUTINE_TOKEN } };
await api(`/pages/projects/${PROJECT}`, { method: 'PATCH', body: JSON.stringify({ deployment_configs: { production: { env_vars: secrets }, preview: { env_vars: secrets } } }) });
console.log('secrets set (kept in report/.secrets.json)');

const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx';
execFileSync(npx, ['--yes', 'wrangler@4', 'pages', 'deploy', 'public', '--project-name', PROJECT, '--branch', 'main', '--commit-dirty=true'], {
  cwd: at('report'), stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: account },
});
console.log('inbox', keys.url);
