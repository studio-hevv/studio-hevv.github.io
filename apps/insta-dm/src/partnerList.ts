import type { AnalysisPartner } from './analysis/types';
import { h } from './dom';

// 아바타 색은 장식일 뿐이라 대화마다 팔레트에서 돌려 쓴다(원본 앱의 팔레트).
const AVATAR_COLORS = ['#3182F6', '#15AABF', '#8B5CF6', '#15B76F', '#F59E0B', '#4E5968'];

export function partnerItems(
  partners: AnalysisPartner[],
  all: AnalysisPartner[],
  onSelect: (partner: AnalysisPartner) => void
): HTMLLIElement[] {
  return partners.map((p) => {
    const avatar = h('span', { class: 'avatar', 'aria-hidden': 'true' });
    avatar.style.background = AVATAR_COLORS[all.indexOf(p) % AVATAR_COLORS.length];
    const button = h(
      'button',
      { type: 'button', class: 'partner' },
      avatar,
      h('span', { class: 'partner-main' }, h('strong', {}, p.name), h('small', {}, `@${p.handle}`)),
      h(
        'span',
        { class: 'partner-count' },
        h('strong', {}, p.messageCount.toLocaleString('ko-KR')),
        h('small', {}, p.analyzable ? '메시지' : '메시지 · 적음')
      )
    );
    button.addEventListener('click', () => onSelect(p));
    return h('li', {}, button);
  });
}
