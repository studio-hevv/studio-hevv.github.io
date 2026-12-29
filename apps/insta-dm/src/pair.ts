// 두 사람의 비율을 구름 두 개의 넓이로 그린다. 상대는 왼쪽 위, 나는 오른쪽 아래(DM 화면과 같은 자리).
// 색은 두 구름이 같다. 사람은 크기·자리·이름표로만 나눈다.
import { h } from './dom';

// scripts/build-art.py가 출력하는 값. area: 그림에서 구름이 차지하는 넓이, c: 무게중심, box: 좌·위·우·아래 끝.
// text: 꼬리와 번진 가장자리를 뺀 몸통의 가운데(이름과 숫자 자리).
const SHAPE = {
  me: { area: 0.3285, c: [0.508, 0.535], box: [0.133, 0.217, 0.889, 0.918], text: [0.474, 0.535] },
  you: { area: 0.3211, c: [0.5, 0.534], box: [0.15, 0.197, 0.9, 0.918], text: [0.5, 0.535] },
};
/** 구름이 이보다 작으면 이름표를 구름 밖에 둔다. */
const MIN_INSIDE = 118;
const LABEL_HEIGHT = 84;

interface Cloud {
  who: 'me' | 'you';
  side: 1 | -1;
  part: number;
  image: HTMLElement;
  label?: HTMLElement;
  name: string;
}

const stages = new WeakMap<Element, Cloud[]>();

/** names가 없으면 구름만 그린다(첫 화면). 그린 뒤 화면에 붙이고 layoutPairs()를 불러야 자리가 잡힌다. */
export function pairStage(mine: number, names?: { me: string; you: string }): HTMLElement {
  const cloud = (who: Cloud['who'], side: Cloud['side'], part: number): Cloud => ({
    who,
    side,
    part,
    image: h('span', { class: `cloud ${who}` }),
    label: names && h('p', {}, h('span', {}, names[who]), h('b', {}, String(part))),
    name: names?.[who] ?? '',
  });
  const you = cloud('you', -1, 100 - mine);
  const me = cloud('me', 1, mine);
  const stage = h('div', { class: 'stage', ...(names ? { role: 'img', 'aria-label': `${names.me} ${mine}, ${names.you} ${100 - mine}` } : { 'aria-hidden': 'true' }) });
  const backToFront = [you, me].sort((a, b) => b.part - a.part);
  stage.append(...backToFront.map((c) => c.image), ...[you, me].flatMap((c) => c.label ?? []));
  stages.set(stage, [you, me]);
  return stage;
}

function place(clouds: Cloud[], scale: number, tilt: number) {
  const radius = (c: Cloud) => Math.sqrt(c.part / Math.PI);
  const reach = (radius(clouds[0]) + radius(clouds[1])) / 2;
  const edge = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
  const spots = clouds.map((c) => {
    const { area, c: center, box } = SHAPE[c.who];
    const width = Math.sqrt(c.part / area) * scale;
    const x = c.side * reach * Math.cos(tilt) * scale - center[0] * width;
    const y = c.side * reach * Math.sin(tilt) * scale - center[1] * width;
    const diameter = 2 * radius(c) * scale;
    const outside = !!c.label && diameter < MIN_INSIDE;
    const spot = { width, x, y, diameter, outside, top: y + box[1] * width, bottom: y + box[3] * width };
    edge.l = Math.min(edge.l, x + box[0] * width);
    edge.r = Math.max(edge.r, x + box[2] * width);
    edge.t = Math.min(edge.t, spot.top - (outside && c.side < 0 ? LABEL_HEIGHT : 0));
    edge.b = Math.max(edge.b, spot.bottom + (outside && c.side > 0 ? LABEL_HEIGHT : 0));
    return spot;
  });
  return { spots, edge };
}

function layout(stage: HTMLElement, clouds: Cloud[]): void {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (!width || !height) return;

  // 칸 안에 가장 크게 들어가는 기울기와 배율을 고른다.
  let best = { scale: 0, tilt: 0.9 };
  for (const tilt of [0.6, 0.75, 0.9, 1.05, 1.2]) {
    let scale = 40;
    for (; scale > 0.1; scale *= 0.985) {
      const { edge } = place(clouds, scale, tilt);
      if (edge.r - edge.l <= width - 20 && edge.b - edge.t <= height - 12) break;
    }
    if (scale > best.scale * 1.01) best = { scale, tilt };
  }
  const { spots, edge } = place(clouds, best.scale, best.tilt);
  const dx = width / 2 - (edge.l + edge.r) / 2;
  const dy = height / 2 - (edge.t + edge.b) / 2;

  clouds.forEach(({ who, side, image, label, name }, i) => {
    const s = spots[i];
    Object.assign(image.style, { width: `${s.width}px`, height: `${s.width}px`, left: `${s.x + dx}px`, top: `${s.y + dy}px` });
    if (!label) return;
    const inner = s.diameter * 0.86;
    label.className = s.outside ? 'out' : name.length * 17 > inner ? 'long' : '';
    label.style.cssText = '';
    label.style.setProperty('--size', `${s.outside ? 44 : Math.max(44, Math.min(150, s.diameter * 0.5))}px`);
    if (!s.outside) {
      const [cx, cy] = SHAPE[who].text;
      Object.assign(label.style, { left: `${s.x + cx * s.width + dx}px`, top: `${s.y + cy * s.width + dy}px`, width: `${inner}px` });
    } else if (side < 0) {
      Object.assign(label.style, { left: '24px', bottom: `${height - (s.top + dy) + 6}px`, textAlign: 'left', maxWidth: `${width - 48}px` });
    } else {
      Object.assign(label.style, { right: '24px', top: `${s.bottom + dy + 6}px`, textAlign: 'right', maxWidth: `${width - 48}px` });
    }
  });
}

/** 지금 보이는 구름의 자리를 잡는다. 화면을 바꾼 뒤와 창 크기가 바뀔 때 부른다. */
export function layoutPairs(): void {
  for (const stage of document.querySelectorAll<HTMLElement>('.stage')) {
    const clouds = stages.get(stage);
    if (clouds) layout(stage, clouds);
  }
}
