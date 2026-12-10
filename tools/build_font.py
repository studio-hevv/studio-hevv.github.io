#!/usr/bin/env python3
"""Cut the site's text font down to the characters the pages actually use.

    python3 tools/build_font.py <PretendardVariable.woff2>

Pretendard (SIL Open Font License 1.1, see brand/fonts/OFL.txt) covers 11,000+
Hangul syllables and weighs about 2 MB. The home, brand and 404 pages use a few
hundred characters, so this keeps only those and the weights 400-800. Run it
again after changing any wording on those pages, otherwise a new character falls
back to the system font.

The licence reserves the name "Pretendard" for the original files, so the cut
file is named "HEVV Text" inside as well. Its copyright and licence notes stay.

Get the source file from https://github.com/orioncactus/pretendard (release
v1.3.9, web/variable/woff2/PretendardVariable.woff2).
Needs fonttools and brotli (pip install fonttools brotli).
"""
import string
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'brand' / 'fonts' / 'hevv-text.woff2'
FAMILY = 'HEVV Text'
PAGES = ['index.html', 'en/index.html', 'es/index.html', 'pt-br/index.html', 'brand/index.html', '404.html']
ALWAYS = string.ascii_letters + string.digits + string.punctuation + ' ·—–‘’“”…↗↓←→✓©×'


def main(source):
    text = set(ALWAYS)
    for page in PAGES:
        text.update((ROOT / page).read_text())
    text.update((ROOT / 'tools' / 'social').joinpath('og.html').read_text() if (ROOT / 'tools' / 'social' / 'og.html').is_file() else '')
    text = ''.join(sorted(ch for ch in text if ch.isprintable()))

    font = TTFont(source)
    font = instancer.instantiateVariableFont(font, {'wght': (400, 800)})
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['kern', 'liga', 'calt', 'ccmp', 'locl', 'mark', 'mkmk', 'tnum', 'case']
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14, 16]   # keep the copyright and licence names
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=text)
    subsetter.subset(font)
    for record in font['name'].names:   # a changed copy may not keep the reserved name
        if record.nameID in (1, 4, 16):
            record.string = FAMILY
        elif record.nameID == 6:
            record.string = FAMILY.replace(' ', '')
        elif record.nameID == 3:
            record.string = f'{FAMILY} (subset of Pretendard Variable 1.3.9)'
    OUT.parent.mkdir(parents=True, exist_ok=True)
    font.flavor = 'woff2'
    font.save(OUT)
    print(f'wrote {OUT.relative_to(ROOT)}: {len(text)} characters, {OUT.stat().st_size / 1024:.1f} KB')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
