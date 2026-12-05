// Looks for a newer uBlock Origin Lite release and moves the build onto it.
// node tools/ubol.mjs          -> engine and patch version bumped when a newer release exists
// node tools/ubol.mjs --engine -> engine only, version left alone
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const at = p => fileURLToPath(new URL(`../${p}`, import.meta.url));
const out = (k, v) => process.env.GITHUB_OUTPUT && appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
const newer = (a, b) => {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};

const headers = { accept: 'application/vnd.github+json', ...process.env.GH_TOKEN && { authorization: `Bearer ${process.env.GH_TOKEN}` } };
const res = await fetch('https://api.github.com/repos/uBlockOrigin/uBOL-home/releases/latest', { headers });
if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
const { tag_name: tag, assets = [] } = await res.json();
if (!assets.some(a => a.name === `uBOLite_${tag}.chromium.zip`)) throw new Error(`release ${tag} has no chromium zip`);

const build = readFileSync(at('tools/build.mjs'), 'utf8');
const pinned = build.match(/const UBOL = '([\d.]+)';/)[1];
if (!newer(tag, pinned)) {
  console.log(`uBOL ${pinned} is current`);
  process.exit(0);
}
writeFileSync(at('tools/build.mjs'), build.replace(`const UBOL = '${pinned}';`, `const UBOL = '${tag}';`));

const manifest = JSON.parse(readFileSync(at('src/manifest.json'), 'utf8'));
let version = manifest.version;
if (!process.argv.includes('--engine')) {
  const [a, b, c] = version.split('.').map(Number);
  version = `${a}.${b}.${c + 1}`;
  // only the version lines change, the files keep their layout; the lock file has it twice at the top
  const set = (file, times) => {
    let text = readFileSync(at(file), 'utf8');
    for (let i = 0; i < times; i++) text = text.replace(`"version": "${manifest.version}"`, `"version": "${version}"`);
    writeFileSync(at(file), text);
  };
  set('src/manifest.json', 1);
  set('package.json', 1);
  set('package-lock.json', 2);
}
console.log(`uBOL ${pinned} -> ${tag}, Schild ${version}`);
out('ubol', tag);
out('old', pinned);
out('version', version);
