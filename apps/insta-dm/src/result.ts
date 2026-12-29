import type { AnalysisReport } from './analysis/report-types';
import { ANALYTICS_ENABLED } from './analytics';
import { closable } from './dialogs';
import { h } from './dom';
import { pairStage } from './pair';
import { promoCard, type PromoCounts } from './promo';
import { coverTitle, previewHook, relationContext, type Relation } from './present';

export interface ResultView {
  partnerName: string;
  relation: Relation;
  report: AnalysisReport;
  /** 가짜 데이터 예시. 가격 버튼과 다른 앱 카드가 없고, 봤다는 것은 실제 결과와 따로 센다. */
  sample: boolean;
  onPriceClick: () => void;
  promo: PromoCounts;
}

/** 결과 화면에 보여 주는 사실(analysis/facts.ts의 key)과 짧은 이름 */
const FACTS = [
  ['total', '메시지'],
  ['peakHour', '활발한 때'],
];

/** 준비 중 안내를 담는 안내 창. */
function comingSoonSheet(): HTMLDialogElement {
  return closable(
    h(
      'dialog',
      { 'aria-labelledby': 'soon-title' },
      h('h2', { id: 'soon-title' }, '아직 준비 중이에요'),
      h(
        'p',
        { role: 'status' },
        '결제되지 않았고, 연락처도 받지 않아요.' + (ANALYTICS_ENABLED ? ' 만들지 정하려고 버튼을 누른 것은 Google Analytics로 세요.' : '')
      ),
      h('button', { type: 'button', class: 'btn', 'data-close': '' }, '확인')
    )
  );
}

export function renderResult(view: ResultView): Node[] {
  const { report, relation, partnerName, sample } = view;
  const { mode } = relationContext(relation);

  const nodes: Node[] = [
    h(
      'div',
      { class: 'first' },
      sample && h('p', { class: 'tag' }, '예시'),
      h('h2', { class: 'title', tabindex: '-1' }, coverTitle(report, mode)),
      pairStage(report.score.surface.mine, { me: '나', you: partnerName }),
      h('span', { class: 'more', 'aria-hidden': 'true' })
    ),
    h(
      'dl',
      { class: 'facts' },
      ...FACTS.map(([key, label]) => {
        const fact = report.facts.find((f) => f.key === key);
        return fact && h('div', {}, h('dt', {}, label), h('dd', {}, fact.value));
      })
    ),
    h(
      'p',
      { class: 'basis' },
      '겉으로 드러난 먼저 연락, 답장 속도, 메시지 수로 계산',
      report.score.confidence === 'low' && h('strong', {}, '메시지가 30개보다 적어 참고만 하세요'),
      sample && h('strong', {}, '가짜 대화로 만든 예시예요')
    ),
  ];
  if (sample) return [...nodes, h('a', { class: 'btn', href: '#guide' }, '내 DM으로 하기')];

  const sheet = comingSoonSheet();
  const price = h('button', { type: 'button', class: 'btn', id: 'price' }, '상세 리포트 990원');
  price.addEventListener('click', () => {
    sheet.showModal?.();
    view.onPriceClick();
  });
  const links = h('p', { class: 'links' }, h('a', { class: 'link', href: '#partner' }, '다른 상대'), h('a', { class: 'link', href: '#upload' }, '다른 파일'));
  const veil = h('div', { class: 'veil', 'aria-hidden': 'true' });
  return [...nodes, h('div', { class: 'paid' }, veil, h('h3', {}, previewHook(report)), price, links), promoCard(view.promo), sheet];
}
