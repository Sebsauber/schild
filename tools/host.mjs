import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const reg = (...a) => { try { return execFileSync('reg', a, { stdio: 'pipe' }).toString(); } catch { return ''; } };
const KEY = 'HKCU\\Software\\Chromium\\NativeMessagingHosts\\de.schild.dns';
export const POLICY = 'HKCU\\Software\\Policies\\Shield\\Test';

// The test browser is Chromium and reads only the Chromium key, so a real helper installed for Chrome stays
// untouched. unregister() still checks that the real Chrome policy is the same as before the test.
const CHROME = 'HKCU\\Software\\Policies\\Google\\Chrome';
const real = () => reg('query', CHROME, '/v', 'DnsOverHttpsTemplates').match(/REG_SZ\s+(\S+)/)?.[1] ?? '';
let before;

export function register() {
  before = real();
  writeFileSync(at('.cache/dns-test.cmd'), `@powershell -NoProfile -ExecutionPolicy Bypass -File "${at('helper/dns.ps1')}" -Browser "Shield\\Test"\r\n`);
  writeFileSync(at('.cache/host.json'), JSON.stringify({ ...JSON.parse(readFileSync(at('helper/host.json'))), path: 'dns-test.cmd' }));
  reg('add', KEY, '/ve', '/d', at('.cache/host.json'), '/f');
}

export const policy = () => reg('query', POLICY).match(/DnsOverHttpsTemplates\s+REG_SZ\s+(\S+)/)?.[1] ?? '';

export function unregister() {
  reg('delete', KEY, '/f');
  reg('delete', 'HKCU\\Software\\Policies\\Shield', '/f');
  if (before !== undefined && real() !== before) throw new Error(`Chrome-Richtlinie verändert: ${before} -> ${real()}`);
}
