"""앱 글꼴(src/assets/hevv-dm-sans.woff2)을 다시 만든다. 화면 문구에 새 글자가 생겨 font.test.ts가 실패하면 실행한다.

  node scripts/ui-chars.ts | uv run --with fonttools --with brotli scripts/build-font.py <SUIT-Variable.ttf>

원본: https://github.com/sun-typeface/SUIT (v2, fonts/variable/ttf/SUIT-Variable.ttf), SIL OFL 1.1.
SUIT는 예약된 글꼴 이름이라 부분집합은 이름을 바꾼다. 라이선스 전문은 public/licenses/SUIT-OFL.txt."""
import sys
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

NAME = 'HEVV DM Sans'
OUT = Path(__file__).parent.parent / 'src/assets/hevv-dm-sans.woff2'
chars = sys.stdin.read()
font = TTFont(sys.argv[1])
missing = [c for c in chars if ord(c) not in font.getBestCmap()]
options = subset.Options()
options.layout_features = ['kern', 'liga', 'lnum', 'pnum', 'ccmp', 'locl', 'mark']
options.hinting = False
subsetter = subset.Subsetter(options)
subsetter.populate(text=chars)
subsetter.subset(font)
instantiateVariableFont(font, {'wght': (200, 500)}, inplace=True)
for record in font['name'].names:
    if record.nameID in (1, 3, 4, 6, 16, 25):
        record.string = NAME.replace(' ', '') if record.nameID == 6 else NAME
font.flavor = 'woff2'
font.save(OUT)
print(len(chars), '자', OUT.stat().st_size, 'bytes', '원본에 없는 글자:', missing or '없음')
