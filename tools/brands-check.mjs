// Checks the lookalike data after tools/brands.mjs: fixed cases, plus today's numbers on fresh feeds.
//   node tools/brands-check.mjs        -> prints the numbers, exits 1 when a fixed case breaks or false alarms jump
// The phishing feeds of today are new to the rules only in part (brands are mined from them), so the run also
// reports how many of today's hosts are new since the last run: those are the honest test.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { setData, twin } from '../src/app/twin.js';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const cache = at('.cache/brands');
const d = JSON.parse(readFileSync(at('src/app/data/brands.json'), 'utf8'));
const k = readFileSync(at('src/app/data/known.bin'));
setData({ ...d, known: new Uint32Array(k.buffer, k.byteOffset, k.length / 4) });

const MUST = ['paypa1.com', 'pаypal.com', 'sparkasse-login.xyz', 'amazon-verify-account.top', 'secure-paypal-login.pages.dev',
  'dhl-paket-zustellung.info', 'googie-login.com', 'coinbase-walletsupport.com', 'micros0ft-login.com', 'netflix-billing-update.click'];
const NEVER = ['paypal.com', 'sparkasse.de', 'google.com', 'amazon.de', 'clientportal.link', 'kleiner-laden-muenchen.de',
  'informaconnect.com', 'pcloud.com', 'cryptoid.info', 'online-banking.de'];
const broken = [...MUST.filter(h => !twin(h)).map(h => `erkennt ${h} nicht mehr`), ...NEVER.filter(h => twin(h)).map(h => `warnt bei ${h}`)];

const lines = p => existsSync(p) ? readFileSync(p, 'utf8').split('\n').map(s => s.trim()).filter(Boolean) : [];
const hostOf = u => { try { return new URL(u).hostname; } catch { return ''; } };
let seed = 42;   // same pseudo random sample every day, so the numbers compare
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = (arr, n) => arr.length <= n ? arr : Array.from({ length: n }, () => arr[Math.floor(rnd() * arr.length)]);

const all = [...new Set([...lines(`${cache}/openphish.txt`).map(hostOf), ...lines(`${cache}/pdb.txt`)].filter(Boolean))];
const seenFile = `${cache}/seen-phish.json`, seen = new Set(existsSync(seenFile) ? JSON.parse(readFileSync(seenFile, 'utf8')) : []);
const fresh = pick(seen.size ? all.filter(h => !seen.has(h)) : [], 5000), phish = pick(all, 5000);
writeFileSync(seenFile, JSON.stringify(all));

const tranco = lines(`${cache}/top-1m.csv`).map(l => l.split(',')[1]);
const legit = Array.from({ length: 20000 }, () => tranco[100000 + Math.floor(rnd() * (tranco.length - 100000))]).filter(Boolean);

const rate = hosts => hosts.length ? hosts.filter(h => { try { return twin(h); } catch { return false; } }).length : 0;
const p = (n, of) => `${n} / ${of} (${of ? (100 * n / of).toFixed(1) : '0'} %)`;
const caught = rate(phish), caughtFresh = rate(fresh), alarms = legit.filter(h => twin(h));

console.log(`Daten vom ${d.updated}: ${d.targets.length} Marken, ${d.real.length} geprüfte Ausnahmen`);
console.log(`Phishing heute erkannt (nur Adresse): ${p(caught, phish.length)}`);
if (fresh.length) console.log(`davon neu seit dem letzten Lauf:     ${p(caughtFresh, fresh.length)}`);
console.log(`Fehlalarme auf echten Seiten (Rang 100 000 bis 1 Mio): ${p(alarms.length, legit.length)}`);
for (const h of alarms.slice(0, 15)) console.log('  ', h, JSON.stringify(twin(h)));
if (broken.length) console.log('KAPUTT:', broken.join('; '));
// more than 1 in 1000 real sites flagged is a jump worth a look
if (broken.length || alarms.length > legit.length / 1000) process.exit(1);
