#!/usr/bin/env python3
"""Write the Studio HEVV logo SVGs from one set of coordinates.

Run from the repository root:  python3 tools/build_brand.py

Every mark is one thin line with round ends. The two V's of HEVV are drawn as
check marks: a short down-stroke, then a long up-stroke. Keeping the geometry in
one place stops the wordmark, symbol and favicon from drifting apart.
"""
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'brand' / 'logo'

INK = '#1A1A1A'    # 먹
PAPER = '#F7F7F5'  # 종이

CAP = 190          # cap height every letter is drawn to
GAP = 46           # space between letters
WORD_GAP = 128      # space between STUDIO and HEVV
LINE = 18          # stroke of the wordmark at cap height 190


def _s(x):
    r = CAP / 4
    cx = x + r
    dx, dy = r * math.cos(math.radians(30)), r * math.sin(math.radians(30))
    return (f'M{cx + dx:.1f} {r - dy:.1f}A{r} {r} 0 1 0 {cx} {2 * r}'
            f'A{r} {r} 0 1 1 {cx - dx:.1f} {3 * r + dy:.1f}'), 2 * r


def _t(x): return f'M{x} 0H{x + 120}M{x + 60} 0V{CAP}', 120
def _u(x): return f'M{x} 0V132a58 58 0 0 0 116 0V0', 116
def _d(x): return f'M{x} {CAP}V0h25a95 95 0 0 1 0 {CAP}Z', 120
def _i(x): return f'M{x} 0V{CAP}', 0
def _o(x): return f'M{x} 95a95 95 0 1 0 190 0a95 95 0 1 0 -190 0Z', 190
def _h(x): return f'M{x} 0V{CAP}M{x} 95H{x + 120}M{x + 120} 0V{CAP}', 120
def _e(x): return f'M{x + 100} 0H{x}V{CAP}H{x + 100}M{x} 95H{x + 84}', 100
def _check(x): return f'M{x} 86L{x + 36} {CAP}L{x + 100} 0', 100


def word(letters, gap=GAP):
    """Lay letters on a line. Returns (path data, total width)."""
    x, parts = 0, []
    for letter in letters:
        if letter is None:
            x += WORD_GAP - gap
            continue
        d, width = letter(x)
        parts.append(d)
        x += width + gap
    return ''.join(parts), x - gap


def svg(view_box, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{view_box}" fill="none" role="img" aria-label="{title}">'
            f'<title>{title}</title>{body}</svg>\n')


def line(d, colour, width, extra=''):
    return (f'<path d="{d}" stroke="{colour}" stroke-width="{width}" '
            f'stroke-linecap="round" stroke-linejoin="round"{extra}/>')


def wordmark(letters, colour, title, width=LINE):
    d, total = word(letters)
    pad = width / 2
    return svg(f'{-pad} {-pad} {total + width} {CAP + width}', line(d, colour, width), title)


def mark(colour, width=20):
    """The two checks alone, on no background."""
    d, total = word([_check, _check], gap=40)
    pad = width / 2
    return svg(f'{-pad} {-pad} {total + width} {CAP + width}', line(d, colour, width), 'Studio HEVV')


def symbol(tile, colour, shape='tile', width=26):
    """The two checks on a square tile or a circle, in a 512 box."""
    d, total = word([_check, _check], gap=40)
    scale = 1 if shape == 'tile' else .86   # a round crop needs more room at the corners
    back = (f'<rect width="512" height="512" rx="116" fill="{tile}"/>' if shape == 'tile'
            else f'<circle cx="256" cy="256" r="256" fill="{tile}"/>')
    move = f' transform="translate(256 256) scale({scale}) translate({-total / 2} {-CAP / 2})"'
    return svg('0 0 512 512', back + line(d, colour, width, move), 'Studio HEVV')


STUDIO_HEVV = [_s, _t, _u, _d, _i, _o, None, _h, _e, _check, _check]
HEVV = [_h, _e, _check, _check]

FILES = {
    # One-line lockup: the primary logo.
    'hevv-lockup.svg': wordmark(STUDIO_HEVV, INK, 'Studio HEVV'),
    'hevv-lockup-dark.svg': wordmark(STUDIO_HEVV, PAPER, 'Studio HEVV'),
    # Short wordmark for tight spaces.
    'hevv-wordmark.svg': wordmark(HEVV, INK, 'HEVV', width=20),
    'hevv-wordmark-dark.svg': wordmark(HEVV, PAPER, 'HEVV', width=20),
    # The checks alone, used as a small sign and as a CSS mask.
    'hevv-mark.svg': mark(INK),
    'hevv-mark-dark.svg': mark(PAPER),
    # A hairline cut of the checks for large display sizes (CSS mask only).
    'hevv-mark-line.svg': mark(INK, width=5),
    # Square symbol and its round version for profile pictures.
    'hevv-symbol.svg': symbol(INK, PAPER),
    'hevv-symbol-dark.svg': symbol(PAPER, INK),
    'hevv-symbol-round.svg': symbol(INK, PAPER, shape='round'),
    'hevv-symbol-round-dark.svg': symbol(PAPER, INK, shape='round'),
}

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for stale in OUT.glob('*.svg'):
        if stale.name not in FILES:
            stale.unlink()
    for name, text in FILES.items():
        (OUT / name).write_text(text)
    # The favicon is the symbol with a heavier line so it holds at 16px.
    (ROOT / 'favicon.svg').write_text(symbol(INK, PAPER, width=38))
    print(f'wrote {len(FILES)} logos and favicon.svg')
