// 결과 맨 아래에서 권하는 우리 앱 하나. 주소는 홈(/index.html)에 있는 것과 같아야 한다(screens.test.ts가 확인).
// 토스 짧은 링크는 뒤에 붙인 유입 표시를 버리므로 붙이지 않는다. 누른 횟수까지만 여기서 센다.
import { h } from './dom';

export const PROMO = {
  name: '내폰까봐',
  line: '폰 홈화면이 알려주는 내 진짜 모습',
  href: 'https://minion.toss.im/l6wcL8Ie',
  icon: '/assets/miniapps/phone-kkabwa/icon.webp',
};

export interface PromoCounts {
  onView: () => void;
  onClick: () => void;
}

export function promoCard({ onView, onClick }: PromoCounts): HTMLElement {
  // 새 탭에서 연다. 같은 탭이면 메모리에만 있는 분석이 사라진다.
  const card = h(
    'a',
    { class: 'promo', href: PROMO.href, target: '_blank', rel: 'noopener' },
    h('img', { src: PROMO.icon, alt: '', width: '48', height: '48' }),
    h('span', {}, h('strong', {}, PROMO.name), h('small', {}, PROMO.line)),
    h('small', { class: 'open' }, '토스에서 열기')
  );
  card.addEventListener('click', onClick);
  // 화면에 절반 넘게 들어왔을 때만 본 것으로 친다.
  if (typeof IntersectionObserver === 'function') {
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        onView();
      },
      { threshold: 0.5 }
    );
    seen.observe(card);
  }
  return card;
}
