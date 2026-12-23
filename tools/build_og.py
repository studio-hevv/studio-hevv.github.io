#!/usr/bin/env python3
"""Draw the link preview (Open Graph) images, all 1200x630.

    CHROME=/path/to/chrome PRETENDARD=/path/to/PretendardVariable.woff2 python3 tools/build_og.py [name ...]

CHROME is any Chrome or Chromium binary that can run headless (chrome-headless-shell works).
PRETENDARD is the full font (see tools/build_font.py for where to get it); without it the text
falls back to installed fonts. Names (for example `home` or `receipt-cam`) limit what is drawn.

Home wording comes from tools/build_home.py, product wording from each page's <h1>.
Chat apps cache a preview by image address: when a published picture changes, give it a new
file name here and in the page that uses it.
"""
import importlib.util
import os
import re
import subprocess
import sys
import tempfile
from html import escape, unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
PRETENDARD = os.environ.get('PRETENDARD')

INK, PAPER, GRAY, LINE = '#151515', '#F6F6F4', '#6B6B6B', '#E4E4E0'

spec = importlib.util.spec_from_file_location('build_home', ROOT / 'tools' / 'build_home.py')
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)


def url(path):
    return (ROOT / path.lstrip('/')).as_uri()


def icon(path, size, x=None, y=None, extra=''):
    place = f'position:absolute;left:{x}px;top:{y}px;' if x is not None else ''
    return (f'<img src="{url(path)}" style="{place}width:{size}px;height:{size}px;border-radius:22%;'
            f'background:#fff;object-fit:cover;{extra}">')


def mini(slug):
    return f'assets/miniapps/{slug}/icon.webp'


def wordmark(height, dark=False, extra=''):
    name = 'hevv-wordmark-dark.svg' if dark else 'hevv-wordmark.svg'
    return f'<img src="{url("brand/logo/" + name)}" style="height:{height}px;{extra}">'


def lines(parts):
    return ''.join(f'<span>{escape(p)}</span>' for p in parts)


# ── Home: three directions ──

def home_a(lang):
    """Icon wall: every product on ink, the headline beside it."""
    columns = [
        (668, -58, [mini('manito'), 'assets/icons/biblical-dict.png', mini('pn-mania'), mini('my-type')]),
        (846, 40, [mini('diary-letter'), 'assets/icons/receipt-cam.png', mini('space-goldrush'), mini('wish-paper-crane')]),
        (1024, -96, [mini('quick-shower'), mini('gender-reveal'), mini('ddabongdochi'), mini('phone-kkabwa'), mini('samhaengsi')]),
    ]
    wall = ''.join(icon(p, 160, x, top + i * 178) for x, top, items in columns for i, p in enumerate(items))
    return f'''<body style="background:{INK};color:#fff">{wall}
      {wordmark(48, dark=True, extra='position:absolute;left:64px;top:64px;')}
      <h1 class="fit" data-width="548" data-height="350" style="position:absolute;left:64px;bottom:64px;font-size:112px">{lines(home.TEXT[lang]['h1'])}</h1>
    </body>'''


def home_b(lang):
    """Real screens: what the apps look like."""
    phones = [('manito', 560, 150, -7), ('diary-letter', 755, 76, 0), ('samhaengsi', 950, 150, 7)]
    screens = ''.join(
        f'<img src="{url(f"assets/miniapps/{slug}/screen-1.webp")}" style="position:absolute;left:{x}px;top:{y}px;'
        f'width:300px;border:9px solid {INK};border-radius:38px;transform:rotate({r}deg);'
        f'box-shadow:0 18px 40px rgb(0 0 0 / .22);z-index:{2 if r == 0 else 1}">' for slug, x, y, r in phones)
    return f'''<body style="background:{PAPER};color:{INK}">{screens}
      {wordmark(40, extra='position:absolute;left:64px;top:64px;')}
      <h1 class="fit" data-width="450" data-height="360" style="position:absolute;left:64px;bottom:64px;font-size:96px">{lines(home.TEXT[lang]['h1'])}</h1>
    </body>'''


def home_c(lang):
    """Icons in the sentence: poster typography with the products as punctuation."""
    marks = [mini('manito'), mini('diary-letter'), mini('my-type')]
    rows = ''.join(
        f'<span style="display:flex;align-items:center;gap:.22em">{escape(part)}'
        f'{icon(marks[i], 1, extra="width:.94em;height:.94em;box-shadow:0 0 0 2px " + LINE)}</span>'
        for i, part in enumerate(home.TEXT[lang]['h1']))
    return f'''<body style="background:#fff;color:{INK}">
      {wordmark(42, extra='position:absolute;left:64px;top:56px;')}
      <h1 class="fit" data-width="1072" data-height="420" style="position:absolute;left:64px;bottom:52px;font-size:142px">{rows}</h1>
    </body>'''


# ── Products ──

def page_heading(path):
    """The page's <h1> as (name, what it is)."""
    inner = re.search(r'<h1>(.*?)</h1>', (ROOT / path).read_text(), re.S).group(1)
    name, _, what = inner.partition('<br />')
    return unescape(name).strip(), unescape(what).strip().lstrip('—').strip()


def crop(path, box, width, style):
    """Show the box (left, top, right, bottom in source pixels) of a 1242x2688 screenshot."""
    left, top, right, bottom = box
    scale = width / (right - left)
    return (f'<div style="position:absolute;overflow:hidden;box-sizing:content-box;width:{width}px;height:{(bottom - top) * scale:.0f}px;{style}">'
            f'<img src="{url(path)}" style="position:absolute;width:{1242 * scale:.1f}px;'
            f'left:{-left * scale:.1f}px;top:{-top * scale:.1f}px"></div>')


def product(lang, name, what, mark, shot, background):
    return f'''<body lang="{lang}" style="background:{background};color:{INK}">{shot}
      {icon(mark, 128, 72, 66, extra=f'box-shadow:0 0 0 1px {LINE}')}
      <div style="position:absolute;left:72px;bottom:64px">
        <h1 class="fit" data-width="640" data-height="110" data-nowrap style="font-size:100px">{escape(name)}</h1>
        <p class="fit" data-width="620" data-height="170" style="margin-top:22px;font-size:54px;font-weight:600;line-height:1.28;color:#3a3a3a;width:620px;text-wrap:balance">{escape(what)}</p>
      </div>
    </body>'''


def receipt_cam(lang, page):
    name, what = page_heading(page)
    shot_lang = 'ko' if lang == 'ko' else 'en'
    shot = crop(f'assets/screenshots/receipt-cam-{shot_lang}.png', (164, 576, 1076, 2548), 400,
                'left:742px;top:52px;transform:rotate(4deg);box-shadow:0 20px 50px rgb(0 0 0 / .2)')
    return product(lang, name, what, 'assets/icons/receipt-cam.png', shot, '#E9E9E5')


def biblical_dict():
    name, what = page_heading('biblical-dict/index.html')
    shot = crop('assets/screenshots/biblical-dict-ko.png', (192, 642, 1050, 2512), 400,
                f'left:728px;top:48px;border-radius:52px;border:9px solid {INK};box-shadow:0 20px 50px rgb(0 0 0 / .2)')
    return product('ko', name, what, 'assets/icons/biblical-dict.png', shot, PAPER)


def insta_dm():
    bubble = 'position:absolute;border-radius:76px;font-weight:700;letter-spacing:-.035em;white-space:nowrap'
    return f'''<body style="background:#fff;color:{INK}">
      <div style="{bubble};left:60px;top:40px;padding:40px 66px 46px;border:4px solid {LINE};font-size:100px;line-height:1.26">
        우리 둘 중<br>누가 더 진심일까?</div>
      <div style="{bubble};right:60px;bottom:40px;padding:36px 60px;background:#EFEFEF;font-size:68px;line-height:1.2">인스타 DM 분석하기</div>
    </body>'''


def gender_reveal():
    """The existing 1932x828 picture cut to 1200x630; the patch covers a stray mark in the source."""
    scale = 630 / 828
    left = (1200 - 1932 * scale) / 2
    return f'''<body style="background:#FFF6EB">
      <img src="{url('assets/og/gender-reveal.png')}" style="position:absolute;top:0;left:{left:.1f}px;height:630px">
      <i style="position:absolute;left:{left + 581 * scale:.1f}px;top:{376 * scale:.1f}px;width:10px;height:22px;background:#FFF6EB"></i>
    </body>'''


RECEIPT_PAGES = {'en': '', 'ko': 'ko/', 'ja': 'ja/', 'zh-hans': 'zh-hans/', 'zh-hant': 'zh-hant/',
                 'pt-pt': 'pt-pt/', 'es': 'es/'}
HOME_HTML_LANG = {code: values[0] for code, values in home.LOCALES.items()}


def images():
    """Output path -> the picture's HTML body."""
    out = {f'brand/social/og-home-v2-{code}.png': home_a(code).replace('<body ', f'<body lang="{lang}" ', 1)
           for code, lang in HOME_HTML_LANG.items()}
    for key, draw in {'a': home_a, 'b': home_b, 'c': home_c}.items():
        out[f'docs/screenshots/og-2026-12/home-{key}.png'] = draw('ko')
    for slug, folder in RECEIPT_PAGES.items():
        page = f'receipt-cam/{folder}index.html'
        lang = re.search(r'<html lang="([^"]+)"', (ROOT / page).read_text()).group(1)
        out[f'assets/og/receipt-cam-v2-{slug}.png'] = receipt_cam(lang, page)
    out['assets/og/biblical-dict-v2.png'] = biblical_dict()
    out['assets/og/insta-dm-v2.png'] = insta_dm()
    out['assets/og/gender-reveal-v2.png'] = gender_reveal()
    return out


def document(body):
    face = (f'@font-face{{font-family:"OG";src:url("{Path(PRETENDARD).resolve().as_uri()}");font-weight:100 900}}'
            if PRETENDARD else '')
    # .fit shrinks text until it sits inside its box, so long translations never get cut off.
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>{face}
*{{box-sizing:border-box;margin:0;padding:0}}
body{{position:relative;width:1200px;height:630px;overflow:hidden;font-family:"OG","Pretendard Variable",Pretendard,"Apple SD Gothic Neo",sans-serif;
word-break:keep-all;-webkit-font-smoothing:antialiased}}
h1{{font-weight:700;line-height:1.13;letter-spacing:-.045em}}
h1 span{{display:block;white-space:nowrap;width:max-content}}
:lang(ja),:lang(zh){{word-break:normal;line-break:strict}}
[data-nowrap]{{white-space:nowrap;width:max-content}}
</style></head>{body}
<script>
document.fonts.ready.then(() => document.querySelectorAll('.fit').forEach(el => {{
  let size = parseFloat(el.style.fontSize);
  const wide = () => Math.max(el.scrollWidth, ...[...el.querySelectorAll('span')].map(s => s.scrollWidth));
  while (size > 20 && (wide() > +el.dataset.width || el.offsetHeight > +el.dataset.height)) el.style.fontSize = --size + 'px';
}}));
</script></html>'''


def main(names):
    with tempfile.TemporaryDirectory() as tmp:
        for target, body in images().items():
            if names and not any(n in target for n in names):
                continue
            source = Path(tmp) / 'card.html'
            source.write_text(document(body))
            out = ROOT / target
            out.parent.mkdir(parents=True, exist_ok=True)
            out.unlink(missing_ok=True)
            subprocess.run([CHROME, '--headless', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
                            '--allow-file-access-from-files', '--virtual-time-budget=4000', '--window-size=1200,630',
                            f'--screenshot={out}', source.as_uri()], check=True, capture_output=True, timeout=90)
            if not out.is_file():
                sys.exit(f'not written: {target}')
            print(f'wrote {target}')


if __name__ == '__main__':
    main(sys.argv[1:])
