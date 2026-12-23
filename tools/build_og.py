#!/usr/bin/env python3
"""Draw the home link preview (Open Graph) images, 1200x630, one per language.

    CHROME=/path/to/chrome python3 tools/build_og.py [name ...]

CHROME is any Chrome or Chromium binary that can run headless (chrome-headless-shell works).
Names (for example `og-home-v3-ko`) limit what is drawn.

The wording comes from tools/build_home.py. Chat apps cache a preview by image address: when a
published picture changes, give it a new file name (OG_IMAGE in tools/build_home.py).
"""
import importlib.util
import os
import subprocess
import sys
import tempfile
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHROME = os.environ.get('CHROME', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')

spec = importlib.util.spec_from_file_location('build_home', ROOT / 'tools' / 'build_home.py')
home = importlib.util.module_from_spec(spec)
spec.loader.exec_module(home)


def url(path):
    return (ROOT / path.lstrip('/')).as_uri()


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


def images():
    """Output path -> the picture's HTML page."""
    return {HOME_IMAGE.format(lang=code): home_card(code) for code in home.LOCALES}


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
