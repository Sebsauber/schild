"""Collect everything the Chrome Web Store form needs into ./hochladen."""
import re
import shutil
from pathlib import Path

out = Path('hochladen')
shutil.rmtree(out, ignore_errors=True)
for d in ('englisch', 'deutsch'):
    (out / d).mkdir(parents=True)

shutil.copy('store/icon-128.png', out / 'symbol-128.png')
shutil.copy('store/ANLEITUNG.txt', out / 'ANLEITUNG.txt')
for src, dst in (('en', 'englisch'), ('de', 'deutsch')):
    for i in range(1, 6):
        shutil.copy(f'store/{src}/screenshot-{i}.png', out / dst / f'screenshot-{i}.png')
shutil.copy('store/en/promo-small.png', out / 'werbekachel-klein-440x280.png')
shutil.copy('store/en/promo-marquee.png', out / 'werbekachel-gross-1400x560.png')

listing = Path('store/LISTING.md').read_text(encoding='utf-8')
for head, dst in (('Englisch', 'englisch'), ('Deutsch', 'deutsch')):
    text = re.search(r'### Beschreibung \(' + head + r'\)\s*```\n(.*?)\n```', listing, re.S).group(1)
    (out / dst / 'beschreibung.txt').write_text(text + '\n', encoding='utf-8', newline='\r\n')
    print(dst, len(text), 'Zeichen')

# Opera and Opera GX (addons.opera.com, see store/OPERA.md): their own package, four screenshots and the texts to paste
op = out / 'opera'
for d in ('englisch', 'deutsch'):
    (op / d).mkdir(parents=True)
zips = sorted(Path('.').glob('shield-opera-*.zip'), key=lambda p: [int(n) for n in re.findall(r'\d+', p.stem)])
if zips:
    shutil.copy(zips[-1], op / zips[-1].name)
shutil.copy('store/icon-128.png', op / 'symbol-128.png')
opera = Path('store/OPERA.md').read_text(encoding='utf-8')
for src, dst, head in (('en', 'englisch', 'Englisch'), ('de', 'deutsch', 'Deutsch')):
    for i in range(1, 5):
        shutil.copy(f'store/opera/{src}/screenshot-{i}.png', op / dst / f'screenshot-{i}.png')
    text = re.search(r'### Beschreibung \(' + head + r'\)\s*```\n(.*?)\n```', opera, re.S).group(1)
    (op / dst / 'beschreibung.txt').write_text(text + '\n', encoding='utf-8', newline='\r\n')
summary = re.search(r'### Kurzbeschreibung \(Summary\)\s*```\n(.*?)\n```\s*```\n(.*?)\n```', opera, re.S)
for i, dst in ((1, 'englisch'), (2, 'deutsch')):
    (op / dst / 'kurzbeschreibung.txt').write_text(summary.group(i) + '\n', encoding='utf-8', newline='\r\n')
notes = re.search(r'### Hinweise an die Prüfer.*?```\n(.*?)\n```', opera, re.S).group(1)
(op / 'hinweise-pruefer.txt').write_text(notes + '\n', encoding='utf-8', newline='\r\n')
shutil.copytree('store/opera/texte', op / 'weitere-sprachen')

print(sorted(str(p.relative_to(out)) for p in out.rglob('*') if p.is_file()))
