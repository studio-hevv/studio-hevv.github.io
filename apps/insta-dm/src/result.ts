import type { AnalysisReport } from './analysis/report-types';
import { h } from './dom';
import { coverTitle, previewHook, relationContext, RELATION_LABEL, type Relation } from './present';
import { ANALYTICS_ENABLED } from './analytics';

export interface ResultView {
  partnerName: string;
  relation: Relation;
  report: AnalysisReport;
  /** 가짜 데이터 예시. 가격 버튼이 없고 측정에 넣지 않는다. */
  sample: boolean;
  onPriceClick: () => void;
}

export function renderResult(view: ResultView): Node[] {
  const { report, relation, partnerName, sample } = view;
  const { mine, theirs } = report.score.surface;
  const { mode } = relationContext(relation);
  const fill = h('span', { class: 'balance-fill' });
  fill.style.width = `${mine}%`;

  const nodes: Node[] = [
    h('p', { class: 'eyebrow' }, sample ? '예시 · 가짜 데이터' : `${RELATION_LABEL[relation]} · 무료 요약`),
    h('h2', { class: 'title', tabindex: '-1' }, coverTitle(report, mode)),
    h('p', { class: 'muted' }, `나와 ${partnerName}님의 1:1 대화`),
    h('p', { class: 'score', 'aria-label': `나 ${mine}, 상대 ${theirs}` }, `${mine} : ${theirs}`),
    h('div', { class: 'balance', 'aria-hidden': 'true' }, fill),
    h('p', { class: 'balance-legend' }, h('strong', {}, `나 ${mine}%`), h('span', {}, `${partnerName} ${theirs}%`)),
    h('p', { class: 'note' }, '먼저 연락한 횟수, 답장 속도, 메시지 수로 계산한 행동 기준이에요.'),
  ];

  if (report.score.confidence === 'low') {
    nodes.push(h('p', { class: 'notice' }, '메시지가 30개보다 적어서 참고만 해 주세요.'));
  }

  nodes.push(
    h('dl', { class: 'facts' }, ...report.facts.map((f) => h('div', {}, h('dt', {}, f.label), h('dd', {}, f.value))))
  );

  if (sample) {
    nodes.push(h('p', {}, h('a', { class: 'btn btn-wide', href: '#guide' }, '내 DM으로 해 보기')));
    return nodes;
  }

  const notice = h('p', { class: 'notice', role: 'status', hidden: '' });
  const price = h('button', { type: 'button', class: 'btn btn-wide', id: 'price' }, '상세 리포트 990원');
  price.addEventListener('click', () => {
    notice.textContent =
      '상세 리포트는 아직 준비 중이에요. 결제되지 않았고, 연락처도 받지 않아요.' +
      (ANALYTICS_ENABLED ? ' 만들지 정하려고 버튼을 누른 횟수만 세요.' : '');
    notice.hidden = false;
    view.onPriceClick();
  });

  nodes.push(
    h(
      'section',
      { class: 'locked' },
      h('h3', {}, previewHook(report)),
      report.insights[0] ? h('p', { class: 'muted' }, report.insights[0].teaser) : null,
      h(
        'ul',
        {},
        h('li', {}, '하트·반응까지 반영한 비율'),
        h('li', {}, '먼저 연락하는 쪽이 어떻게 바뀌었는지'),
        h('li', {}, '근거가 되는 대표 메시지'),
        h('li', {}, '답장 속도·반응·공유 세부 지표')
      ),
      price,
      notice
    ),
    h(
      'p',
      { class: 'actions' },
      h('a', { href: '#partner' }, '다른 상대 분석하기'),
      h('a', { href: '#upload' }, '다른 파일 올리기')
    )
  );
  return nodes;
}
