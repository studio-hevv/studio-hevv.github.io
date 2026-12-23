#!/usr/bin/env python3
"""Draw the link preview (Open Graph) images, all 1200x630.

    CHROME=/path/to/chrome PRETENDARD=/path/to/PretendardVariable.woff2 python3 tools/build_og.py [name ...]

CHROME is any Chrome or Chromium binary that can run headless (chrome-headless-shell works).
PRETENDARD is the full font (see tools/build_font.py for where to get it), used for the product
pictures; without it their text falls back to installed fonts. The home pictures use the site's font.
Names (for example `home` or `receipt-cam`) limit what is drawn.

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

INK, PAPER, LINE = '#151515', '#F6F6F4', '#E4E4E0'

spec = importlib.util.spec_from_file_location('build_home', ROOT / 'tools' / 'build_home.py')
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)


def url(path):
    return (ROOT / path.lstrip('/')).as_uri()


def icon(path, size, x=None, y=None, extra=''):
    place = f'position:absolute;left:{x}px;top:{y}px;' if x is not None else ''
    return (f'<img src="{url(path)}" style="{place}width:{size}px;height:{size}px;border-radius:22%;'
            f'background:#fff;object-fit:cover;{extra}">')


# ── Home ──

# The mini apps in the bottom row of the home picture, left to right. When an app is shut down,
# delete its name here, draw again under a new file name (HOME_IMAGE) and run tools/build_home.py.
HOME_ICONS = ['manito', 'samhaengsi', 'ddabongdochi', 'gender-reveal', 'pn-mania', 'phone-kkabwa',
              'space-goldrush', 'my-type', 'wish-paper-crane']
HOME_IMAGE = home.OG_IMAGE


def home_card(lang):
    """A whole page, styled with the brand files the site itself uses. Always the light palette."""
    t = home.TEXT[lang]
    first, second, third = t['h1']
    # Two lines of headline: es and pt read better broken after the second part.
    heading = [f'{first} {second}', third] if lang in ('es', 'pt') else [first, f'{second} {third}']
    icons = ''.join(f'<img src="{url(f"assets/miniapps/{slug}/icon.webp")}" alt="">' for slug in HOME_ICONS)
    return f'''<!doctype html>
<html lang="{home.LOCALES[lang][0]}"><head><meta charset="utf-8">
<link rel="stylesheet" href="{url('brand/tokens.css')}">
<style>
  :root {{ color-scheme: light; }}
  * {{ box-sizing: border-box; margin: 0; }}
  body {{ width: 1200px; height: 630px; overflow: hidden; background: var(--hevv-paper); color: var(--hevv-ink);
    font-family: var(--font-sans); letter-spacing: var(--tracking-text); word-break: keep-all; -webkit-font-smoothing: antialiased; }}
  .card {{ display: flex; flex-direction: column; height: 100%; padding: 60px 72px 52px; }}
  .top {{ display: flex; align-items: center; justify-content: space-between; color: var(--hevv-gray); font-size: 22px; font-weight: 500; }}
  .logo {{ width: auto; height: 30px; }}
  h1 {{ margin-top: auto; font-size: 112px; font-weight: 700; line-height: 1.12; letter-spacing: var(--tracking-display); white-space: nowrap; }}
  .foot {{ display: flex; align-items: center; gap: 12px; margin-top: 48px; padding-top: 28px; border-top: 2px solid var(--hevv-ink); }}
  .foot img {{ width: 44px; height: 44px; border-radius: 22%; outline: 1px solid var(--hevv-line); outline-offset: -1px; background: #fff; }}
  .foot span {{ margin-left: auto; color: var(--hevv-ink); font-size: 22px; font-weight: 700; letter-spacing: var(--tracking-title); }}
</style></head>
<body><div class="card">
  <p class="top"><img class="logo" src="{url('brand/logo/hevv-wordmark.svg')}" alt="Studio HEVV"><span>{escape(t['eyebrow'][0])}</span></p>
  <h1>{'<br>'.join(escape(line) for line in heading)}</h1>
  <p class="foot">{icons}<span>studio-hevv.com</span></p>
</div>
<script>
// A longer translation gets smaller letters rather than a cut line.
document.fonts.ready.then(() => {{
  const h1 = document.querySelector('h1');
  for (let size = 112; size > 40 && h1.scrollWidth > h1.clientWidth; ) h1.style.fontSize = --size + 'px';
}});
</script></body></html>'''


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


def images():
    """Output path -> the picture's HTML page."""
    out = {HOME_IMAGE.format(lang=code): home_card(code) for code in home.LOCALES}
    cards = {}
    for slug, folder in RECEIPT_PAGES.items():
        page = f'receipt-cam/{folder}index.html'
        lang = re.search(r'<html lang="([^"]+)"', (ROOT / page).read_text()).group(1)
        cards[f'assets/og/receipt-cam-v2-{slug}.png'] = receipt_cam(lang, page)
    cards['assets/og/biblical-dict-v2.png'] = biblical_dict()
    cards['assets/og/insta-dm-v2.png'] = insta_dm()
    cards['assets/og/gender-reveal-v2.png'] = gender_reveal()
    out.update({target: document(body) for target, body in cards.items()})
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
        for target, page in images().items():
            if names and not any(n in target for n in names):
                continue
            source = Path(tmp) / 'card.html'
            source.write_text(page)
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
