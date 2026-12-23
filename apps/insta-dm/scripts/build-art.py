"""구름 두 덩어리, 바탕 번짐, 버튼 면을 계산해 src/assets/에 만든다. 외부 이미지를 쓰지 않는다.

  uv run --with pillow --with numpy --with scipy scripts/build-art.py

구름의 넓이와 끝(SHAPE)이 바뀌면 출력된 값을 src/pair.ts에 옮긴다."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

OUT = Path(__file__).parent.parent / 'src/assets'
N = 720  # 계산하는 크기
SIZE = 560  # 저장하는 크기. 첫 화면 용량 때문에 줄였다.

def rgb(h): return np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], float)
def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def noise(rng, n, cell, h=None):
    """부드러운 저주파 잡음 -1..1"""
    h = h or n
    g = rng.standard_normal((h // cell + 4, n // cell + 4))
    z = zoom(g, cell, order=3)[:h, :n]
    return z / np.abs(z).max()
def smin(ds, k):
    d = ds[0]
    for e in ds[1:]:
        h = np.clip(.5 + .5 * (e - d) / k, 0, 1)
        d = e * (1 - h) + d * h - k * h * (1 - h)
    return d

def cloud(seed, lobes, tail, turn, light, fuzz_dir):
    """파랑과 핑크가 반씩 섞인 구름. 두 사람 모두 같은 색 구성이고, 도는 각도(turn)와 밝기(light)만 다르다."""
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:N, 0:N] / N
    wx = x + .014 * noise(rng, N, 170) + .007 * noise(rng, N, 60)
    wy = y + .014 * noise(rng, N, 170) + .007 * noise(rng, N, 60)
    d = smin([np.hypot((wx - a) / s, wy - b) - r for a, b, r, s in lobes], .040)
    d = smin([d] + [np.hypot(wx - a, wy - b) - r for a, b, r in tail], .060)
    # 한쪽은 또렷하고 한쪽은 흩어지는 가장자리
    side = ((x - .5) * fuzz_dir[0] + (y - .5) * fuzz_dir[1]) / .4
    w = .020 + .075 * step(-.4, 1.0, side + .25 * noise(rng, N, 160))
    for tx, ty, tr in tail: w = w * (1 - .75 * np.exp(-(np.hypot(x - tx, y - ty) / (tr * 1.9)) ** 2))
    g1 = rng.standard_normal((N, N)); g2 = gaussian_filter(rng.standard_normal((N, N)), .8) * 3
    grain = g1 * .5 + g2 * .7
    a = 1 - step(-w, w * .9, d + grain * w * .13)
    # 색: 대각선을 따라 파랑 -> 젖빛 -> 핑크 -> 살구. 면적이 반반이 되도록 가운데값에서 나눈다.
    c1, s1 = .34 * np.cos(turn), .34 * np.sin(turn)
    near = np.hypot(x - .5 + c1, y - .5 + s1); far = np.hypot(x - .5 - c1, y - .5 - s1)
    t = near / (near + far) + .10 * noise(rng, N, 200) + .03 * noise(rng, N, 90)
    m = a > .5
    lo, mid, hi = np.quantile(t[m], [.04, .5, .96])
    u = np.where(t < mid, .5 * (t - lo) / (mid - lo), .5 + .5 * (t - mid) / (hi - mid)).clip(0, 1)
    stops = [0, .28, .52, .76, 1]
    cols = np.array([rgb(h) for h in ('#86a9f2', '#9fb8f7', '#d9bbe4', '#f9a9bf', '#fcb3a3')])
    c = np.dstack([np.interp(u, stops, cols[:, i]) for i in range(3)])
    c = gaussian_filter(c, (26, 26, 0))
    # 가장자리로 갈수록 옅다. 하이라이트로 만든 광택은 없다.
    rim = 1 - step(-.02, .10, -d)
    c = c + (255 - c) * (rim * .34 + light)[..., None]
    c += (grain * 5.0)[..., None]
    img = np.dstack([np.clip(c, 0, 255), a * 255]).astype('uint8')
    return Image.fromarray(img, 'RGBA'), a

def wash():
    """바탕: 한쪽은 또렷하고 한쪽은 번지는 색 (옅게)"""
    W, H = 390, 844
    rng = np.random.default_rng(5)
    y, x = np.mgrid[0:H, 0:W].astype(float); x /= W; y /= W
    c = np.zeros((H, W, 3)) + rgb('#f7f5f6')
    def add(col, px, py, sx, sy, k, edge=None):
        nonlocal c
        m = np.exp(-(((x - px) / sx) ** 2 + ((y - py) / sy) ** 2)) * k
        if edge is not None: m = m * edge
        c = c + (rgb(col) - c) * m[..., None]
    # 핑크는 오른쪽 위, 파랑은 왼쪽 아래. 두 덩어리가 놓이는 대각선과 엇갈려 어느 쪽 색도 되지 않는다.
    edge = step(-.02, .05, x - (.50 + .34 * np.sin(y * 4.2 + .4)))
    add('#f9e8bd', .70, -.05, .55, .22, .55)
    add('#f8c6d1', 1.08, .30, .62, .30, .80, .35 + .65 * edge)
    add('#c3d8f8', -.08, .74, .66, .30, .85)
    add('#fbe0d2', 1.05, 1.0, .5, .22, .5)
    c = gaussian_filter(c, (2.2, 2.2, 0))
    c += (rng.standard_normal((H, W)) * 2.2)[..., None]
    return Image.fromarray(np.clip(c, 0, 255).astype('uint8'))

def veil():
    """가려진 대화 미리보기: 말풍선 두 개 속 글줄을 읽을 수 없게 뭉갠 그림. 실제 글자는 들어 있지 않다."""
    W, H = 700, 330
    rng = np.random.default_rng(3)
    y, x = np.mgrid[0:H, 0:W].astype(float)
    def box(x0, y0, x1, y1, r):
        qx = np.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r; qy = np.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + r
        return np.hypot(np.maximum(qx, 0), np.maximum(qy, 0)) + np.minimum(np.maximum(qx, qy), 0) - r
    bub = smin([smin([box(14, 16, 470, 150, 60), np.hypot(x - 46, y - 146) - 18], 22),
                smin([box(200, 178, 686, 312, 60), np.hypot(x - 654, y - 306) - 18], 22)], 2)
    ink = np.zeros((H, W))
    for x0, y0, end in ((62, 64, 410), (62, 104, 300), (250, 226, 630), (250, 266, 500)):
        p = x0
        while p < end:
            w = int(rng.integers(34, 84)); ink = np.maximum(ink, (box(p, y0 - 11, min(p + w, end), y0 + 11, 9) < 0) * 1.); p += w + 14
    ink = gaussian_filter(ink, 10)
    a = (1 - step(-3, 3, bub)) * .9
    c = np.zeros((H, W, 3)) + 255
    c += (rgb('#6d688f') - c) * (ink * .95)[..., None]
    c += (rng.standard_normal((H, W)) * 3)[..., None]
    return Image.fromarray(np.dstack([np.clip(c, 0, 255), a * 255]).astype('uint8'), 'RGBA')

def smear():
    """안내에서 누를 메뉴 뒤에 까는 넓은 얼룩. 같은 색 섞임을 옅게 쓴다."""
    W, H = 640, 210
    rng = np.random.default_rng(8)
    y, x = np.mgrid[0:H, 0:W].astype(float)
    wy = y + 9 * noise(rng, W, 90, H); wx = x + 12 * noise(rng, W, 90, H)
    qx = np.maximum(np.abs(wx - W / 2) - 205, 0); qy = wy - H / 2
    grain = rng.standard_normal((H, W)) * .5 + gaussian_filter(rng.standard_normal((H, W)), .8) * 2.1
    d = np.hypot(qx, qy) - 68
    w = 8 + 20 * step(.2, 1, x / W)
    a = 1 - step(-w, w, d + grain * w * .13)
    u = np.clip(x / W * .9 + y / H * .25 - .08 + .07 * noise(rng, W, 120, H), 0, 1)
    cols = np.array([rgb(h) for h in ('#a9c5fb', '#b9ccfb', '#e3cdec', '#fdbfcf', '#ffc9ba')])
    c = np.dstack([np.interp(u, [0, .28, .52, .76, 1], cols[:, i]) for i in range(3)]) + (grain * 4)[..., None]
    return Image.fromarray(np.dstack([np.clip(c, 0, 255), a * 255]).astype('uint8'), 'RGBA')

def button(left, right, k):
    """버튼 바탕: 구름의 파랑과 핑크를 낮은 대비로 이은 면에 같은 입자"""
    W, H = 684, 116
    rng = np.random.default_rng(12)
    y, x = np.mgrid[0:H, 0:W].astype(float)
    u = np.clip(x / W + .18 * noise(rng, W, 116, H), 0, 1)[..., None]
    c = rgb(left) * (1 - u) + rgb(right) * u
    g = rng.standard_normal((H, W)) * .5 + gaussian_filter(rng.standard_normal((H, W)), .8) * 2.1
    return Image.fromarray(np.clip(c + (g * k)[..., None], 0, 255).astype('uint8'))

SHAPES = {
 'me': dict(seed=11, turn=.95, light=.02, fuzz_dir=(.75, .35),
   lobes=[(.50,.56,.245,1.30),(.29,.50,.150,1),(.45,.38,.165,1.15),(.67,.43,.150,1.08),(.33,.61,.135,1.1),(.67,.60,.145,1.1)],
   tail=[(.760,.825,.052),(.835,.892,.025)]),
 'you': dict(seed=29, turn=1.30, light=.11, fuzz_dir=(.80, -.55),
   lobes=[(.51,.56,.240,1.34),(.31,.47,.150,1.05),(.55,.37,.165,1.18),(.74,.52,.145,1),(.32,.60,.135,1.1),(.67,.60,.140,1.15)],
   tail=[(.245,.825,.050),(.170,.890,.024)]),
}
if __name__ == '__main__':
    info = {}
    for k, s in SHAPES.items():
        im, a = cloud(**s)
        im.resize((SIZE, SIZE), Image.LANCZOS).save(OUT / f'{k}.webp', quality=55, alpha_quality=40, method=6)
        m = a > .5; ys, xs = np.nonzero(m)
        cy, cx = ys.mean() / N, xs.mean() / N
        info[k] = dict(area=round(float(m.mean()), 4), cx=round(float(cx), 3), cy=round(float(cy), 3),
                       box=[round(float(v) / N, 3) for v in (xs.min(), ys.min(), xs.max(), ys.max())])
    veil().save(OUT / 'veil.webp', quality=70, method=6)
    smear().save(OUT / 'hot.webp', quality=55, alpha_quality=40, method=6)
    button('#60659f', '#6b5f94', 2.2).save(OUT / 'btn.webp', quality=92, method=6)
    wash().save(OUT / 'wash.webp', quality=88, method=6)
    print(info, {p.name: p.stat().st_size for p in OUT.glob('*.webp')})
