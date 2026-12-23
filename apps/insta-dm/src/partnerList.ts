import type { AnalysisPartner } from './analysis/types';
import { h } from './dom';

export function partnerItems(
  partners: AnalysisPartner[],
  all: AnalysisPartner[],
  onSelect: (partner: AnalysisPartner) => void
): HTMLLIElement[] {
  const most = Math.max(1, ...all.map((p) => p.messageCount));
  return partners.map((p) => {
    // 구름은 메시지가 많을수록 크다. 색은 모두 같다.
    const size = Math.round(24 + 32 * Math.sqrt(p.messageCount / most));
    const cloud = h('span', { class: 'cloud you' });
    cloud.style.width = cloud.style.height = `${size}px`;
    const sameName = all.some((other) => other !== p && other.name === p.name);
    const button = h(
      'button',
      { type: 'button', class: 'partner' },
      h('span', { class: 'puff', 'aria-hidden': 'true' }, cloud),
      h('strong', {}, p.name, sameName && h('small', {}, `@${p.handle}`)),
      h('span', { class: 'count' }, `${p.messageCount.toLocaleString('ko-KR')}개`)
    );
    button.addEventListener('click', () => onSelect(p));
    return h('li', {}, button);
  });
}
