#!/usr/bin/env python3
"""Draw the Studio HEVV logo files from the text typeface.

    python3 tools/build_brand.py <PretendardVariable.woff2>

The logo is plain bold type: the words "Studio HEVV" set heavy and tight, with no
drawn mark. This script turns those letters into outlines so the SVG files look
the same everywhere, with or without the font installed. The small square symbol
is the letter H on a solid tile.

Get the source font from https://github.com/orioncactus/pretendard (release
v1.3.9, web/variable/woff2/PretendardVariable.woff2). Needs fonttools and brotli.
"""
import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'brand' / 'logo'

INK = '#151515'     # 먹
PAPER = '#F6F6F4'   # 종이

WEIGHT = 800
TRACKING = -0.035   # em, between letters
WORD_SPACE = 0.2    # em, between words (tighter than the font's own space)


class Type:
    def __init__(self, source):
        font = instancer.instantiateVariableFont(TTFont(source), {'wght': WEIGHT})
        self.glyphs = font.getGlyphSet()
        self.cmap = font.getBestCmap()
        self.em = font['head'].unitsPerEm
        self.cap = font['OS/2'].sCapHeight
        self.advance = font['hmtx']

    def outline(self, text, tracking=TRACKING):
        """Return (path data, ink bounds) for one line. The baseline sits at y = cap height."""
        x, parts, bounds = 0.0, [], BoundsPen(self.glyphs)
        for ch in text:
            if ch == ' ':
                x += (WORD_SPACE - tracking) * self.em
                continue
            name = self.cmap[ord(ch)]
            flip = (1, 0, 0, -1, x, self.cap)   # font y runs up, SVG y runs down
            pen = SVGPathPen(self.glyphs, ntos=lambda v: f'{v:.1f}'.rstrip('0').rstrip('.'))
            self.glyphs[name].draw(TransformPen(pen, flip))
            self.glyphs[name].draw(TransformPen(bounds, flip))
            parts.append(pen.getCommands())
            x += self.advance[name][0] + tracking * self.em
        return ''.join(parts), bounds.bounds


def svg(view_box, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view_box}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{body}</svg>\n')


def wordmark(type_, text, colour, title):
    d, (left, top, right, bottom) = type_.outline(text)
    box = f'{left:.0f} {top:.0f} {right - left:.0f} {bottom - top:.0f}'   # cropped to the ink
    return svg(box, f'<path fill="{colour}" d="{d}"/>', title)


def symbol(type_, tile, colour, shape='tile', adaptive=False):
    """The letter H on a 512 tile. `adaptive` swaps the colours in dark mode (for the favicon)."""
    d, (left, top, right, bottom) = type_.outline('H')
    width, height = right - left, bottom - top
    scale = (0.5 if shape == 'tile' else 0.44) * 512 / height
    x, y = (512 - width * scale) / 2 - left * scale, (512 - height * scale) / 2 - top * scale
    back = (f'<rect class="tile" width="512" height="512" rx="112" fill="{tile}"/>' if shape == 'tile'
            else f'<circle class="tile" cx="256" cy="256" r="256" fill="{tile}"/>' if shape == 'round'
            else f'<rect class="tile" width="512" height="512" fill="{tile}"/>')
    style = (f'<style>@media (prefers-color-scheme: dark){{.tile{{fill:{colour}}}.letter{{fill:{tile}}}}}</style>'
             if adaptive else '')
    letter = f'<path class="letter" fill="{colour}" transform="translate({x:.1f} {y:.1f}) scale({scale:.4f})" d="{d}"/>'
    return svg('0 0 512 512', style + back + letter, 'Studio HEVV')


def build(source):
    t = Type(source)
    files = {
        # The wordmark: the primary logo.
        'hevv-wordmark.svg': wordmark(t, 'Studio HEVV', INK, 'Studio HEVV'),
        'hevv-wordmark-dark.svg': wordmark(t, 'Studio HEVV', PAPER, 'Studio HEVV'),
        # The Korean name, for Korean-only settings.
        'hevv-wordmark-ko.svg': wordmark(t, '스튜디오 헤브', INK, '스튜디오 헤브'),
        'hevv-wordmark-ko-dark.svg': wordmark(t, '스튜디오 헤브', PAPER, '스튜디오 헤브'),
        # Square symbol for app-icon sized places, and its round cut for profile pictures.
        'hevv-symbol.svg': symbol(t, INK, PAPER),
        'hevv-symbol-dark.svg': symbol(t, PAPER, INK),
        'hevv-symbol-round.svg': symbol(t, INK, PAPER, shape='round'),
        # Full-bleed square: platforms that crop their own shape (touch icons, avatars).
        'hevv-symbol-square.svg': symbol(t, INK, PAPER, shape='square'),
    }
    OUT.mkdir(parents=True, exist_ok=True)
    for stale in OUT.glob('*.svg'):
        if stale.name not in files:
            stale.unlink()
    for name, text in files.items():
        (OUT / name).write_text(text)
    (ROOT / 'favicon.svg').write_text(symbol(t, INK, PAPER, adaptive=True))
    print(f'wrote {len(files)} logos and favicon.svg')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    build(sys.argv[1])
