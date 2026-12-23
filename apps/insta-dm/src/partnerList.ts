import type { AnalysisPartner } from './analysis/types';
import { h } from './dom';

export function partnerItems(
  partners: AnalysisPartner[],
  selected: AnalysisPartner | null,
  onSelect: (partner: AnalysisPartner) => void
): HTMLLIElement[] {
  return partners.map((p) => {
    const button = h(
      'button',
      { type: 'button', class: 'partner', 'aria-pressed': String(p === selected) },
      h('span', { class: 'partner-name' }, p.name),
      h('span', { class: 'muted' }, `메시지 ${p.messageCount.toLocaleString('ko-KR')}개${p.analyzable ? '' : ' · 적음'}`)
    );
    button.addEventListener('click', () => onSelect(p));
    return h('li', {}, button);
  });
}
