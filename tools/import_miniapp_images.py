#!/usr/bin/env python3
"""Turn mini app store images into the small WebP files the home page uses.

    python3 tools/import_miniapp_images.py <source-folder>

<source-folder> holds one folder per app, named by its Apps in Toss slug, with the
images registered in the console: icon.png (600x600) and preview-v-N.png
(1272x2096 app screens). Needs Pillow (pip install pillow).

Only screens listed in SCREENS are imported. Check every screen by eye first:
no personal data, no third-party ads, no prize or money wording.
"""
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets' / 'miniapps'
ICON_SIZE = 128       # shown at 32-40 CSS px
SCREEN_WIDTH = 560    # shown at up to 250 CSS px

# slug -> preview numbers to import, in the order the home page shows them.
SCREENS = {
    'diary-letter': [1], 'manito': [1], 'samhaengsi': [4], 'gender-reveal': [1],
    'pn-mania': [1], 'phone-kkabwa': [1],
}


def main(source):
    for folder in sorted(p for p in Path(source).iterdir() if (p / 'icon.png').is_file()):
        out = OUT / folder.name
        out.mkdir(parents=True, exist_ok=True)
        icon = Image.open(folder / 'icon.png').convert('RGBA')
        flat = Image.new('RGBA', icon.size, (255, 255, 255, 255))   # icons sit on white tiles
        flat.alpha_composite(icon)
        flat.convert('RGB').resize((ICON_SIZE, ICON_SIZE), Image.LANCZOS).save(out / 'icon.webp', quality=86, method=6)
        for index, number in enumerate(SCREENS.get(folder.name, []), start=1):
            screen = Image.open(folder / f'preview-v-{number}.png').convert('RGB')
            height = round(screen.height * SCREEN_WIDTH / screen.width)
            screen.resize((SCREEN_WIDTH, height), Image.LANCZOS).save(out / f'screen-{index}.webp', quality=80, method=6)
        print(folder.name, sorted(p.name for p in out.iterdir()))


if __name__ == '__main__':
    main(sys.argv[1])
