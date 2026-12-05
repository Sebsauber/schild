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

print(sorted(str(p.relative_to(out)) for p in out.rglob('*') if p.is_file()))
