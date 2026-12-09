import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const id = process.argv[2];
if (!/^[a-p]{32}$/.test(id)) throw new Error('usage: npm run store -- <extension id>');

const url = `https://chromewebstore.google.com/detail/${id}`;
const edit = (file, fn) => writeFileSync(file, fn(readFileSync(file, 'utf8')));

for (const f of ['docs/index.html', 'docs/impressum.html', 'docs/datenschutz.html', 'docs/privacy.html', 'README.md'])
  edit(f, s => s.replaceAll('https://chromewebstore.google.com/search/Shield', url));
edit('helper/host.json', s => {
  const j = JSON.parse(s), origin = `chrome-extension://${id}/`;
  if (!j.allowed_origins.includes(origin)) j.allowed_origins.push(origin);
  return JSON.stringify(j, null, 2) + '\n';
});
const run = (cmd, ...a) => execFileSync(cmd, a, { stdio: 'inherit' });
run('node', 'tools/build.mjs', '--zip');
run('git', 'commit', '-am', 'Link the Chrome Web Store listing');
run('git', 'push');
const latest = execFileSync('gh', ['release', 'view', '--json', 'tagName', '--jq', '.tagName']).toString().trim();
run('gh', 'release', 'upload', latest, 'shield-dns.zip', '--clobber');
console.log(url);
