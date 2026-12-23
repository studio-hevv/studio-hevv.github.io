import type { AnalysisReport } from './analysis/report-types';
import { supportBlock } from './ai/view';
import type { Concern } from './ai/client';
import { h } from './dom';
import { balanceLabel, coverTitle, previewHook, relationContext, RELATION_LABEL, type Relation } from './present';
import { ANALYTICS_ENABLED } from './analytics';

export interface ResultView {
  partnerName: string;
  relation: Relation;
  report: AnalysisReport;
  /** 가짜 데이터 예시. 가격 버튼이 없고, 봤다는 것은 실제 결과와 따로 센다. */
  sample: boolean;
  onPriceClick: () => void;
  /** AI 해석 구역. 예시 결과에는 없다. */
  ai?: HTMLElement;
  /** AI가 폭력·자해 정황을 본 때: 점수와 상세 안내 대신 도움받을 곳을 보여준다. */
  concern?: Concern;
}

/** 준비 중 안내를 담는 바텀시트. */
function comingSoonSheet(): HTMLDialogElement {
  const close = h('button', { type: 'button', class: 'btn' }, '확인');
  const sheet = h(
    'dialog',
    { class: 'sheet', 'aria-labelledby': 'sheet-title' },
    h('span', { class: 'sheet-handle', 'aria-hidden': 'true' }),
    h('h3', { id: 'sheet-title' }, '상세 리포트는 아직 준비 중이에요'),
    h(
      'p',
      { role: 'status' },
      '결제되지 않았고, 연락처도 받지 않아요.' + (ANALYTICS_ENABLED ? ' 만들지 정하려고 버튼을 누른 것은 Google Analytics로 세요.' : '')
    ),
    close
  );
  close.addEventListener('click', () => sheet.close());
  // 바깥(어두운 곳)을 누르면 닫는다.
  sheet.addEventListener('click', (event) => {
    if (event.target === sheet) sheet.close();
  });
  return sheet;
}

export function renderResult(view: ResultView): Node[] {
  const { report, relation, partnerName, sample } = view;
  const { mine, theirs } = report.score.surface;
  const { mode } = relationContext(relation);
  const fill = h('span', { class: 'balance-fill' });
  fill.style.width = `${mine}%`;

  const content = h(
    'div',
    { class: mode === 'romance' ? 'screen result tone-romance' : 'screen result' },
    h('p', { class: 'eyebrow' }, sample ? '예시 · 가짜 데이터' : `${RELATION_LABEL[relation]} 모드 · ${partnerName}님과의 관계`),
    ...(view.concern
      ? [h('h2', { class: 'title', tabindex: '-1' }, '잠깐, 먼저 확인해 주세요'), supportBlock(view.concern)]
      : [
          h('h2', { class: 'title', tabindex: '-1' }, coverTitle(report, mode)),
          h('p', { class: 'caption' }, balanceLabel(mode)),
          h('p', { class: 'score', 'aria-label': `나 ${mine}, 상대 ${theirs}` }, `${mine}`, h('span', {}, ':'), `${theirs}`),
          h('div', { class: 'balance', 'aria-hidden': 'true' }, fill),
          h('p', { class: 'balance-legend' }, h('strong', {}, `나 ${mine}%`), h('span', {}, `${partnerName} ${theirs}%`)),
          h('p', { class: 'note' }, '먼저 연락한 횟수, 답장 속도, 메시지 수로 계산했어요.'),
          report.score.confidence === 'low' && h('p', { class: 'info-box' }, '메시지가 30개보다 적어서 참고만 해 주세요.'),
        ]),
    h('dl', { class: 'facts' }, ...report.facts.map((f) => h('div', {}, h('dt', {}, f.label), h('dd', {}, f.value))))
  );

  if (sample) {
    content.append(h('div', { class: 'cta' }, h('a', { class: 'btn', href: '#guide' }, '내 DM으로 해 보기')));
    return [content];
  }

  const sheet = comingSoonSheet();
  const price = h('button', { type: 'button', class: 'btn', id: 'price' }, '상세 리포트 990원');
  price.addEventListener('click', () => {
    sheet.showModal?.();
    view.onPriceClick();
  });

  const teaser = [
    h(
      'section',
      { class: 'hook' },
      h('h3', {}, previewHook(report)),
      report.insights[0] ? h('p', {}, report.insights[0].teaser) : null
    ),
    h(
      'ul',
      { class: 'unlocks' },
      h('li', {}, '하트·반응까지 반영한 비율'),
      h('li', {}, '먼저 연락하는 쪽이 어떻게 바뀌었는지'),
      h('li', {}, '근거가 되는 대표 메시지'),
      h('li', {}, '답장 속도·반응·공유 세부 지표')
    ),
  ];
  content.append(
    ...(view.concern ? [] : teaser),
    ...(view.ai ? [view.ai] : []),
    h('p', { class: 'cta-links' }, h('a', { href: '#partner' }, '다른 상대 분석하기'), h('a', { href: '#upload' }, '다른 파일 올리기')),
    h('div', { class: 'cta' }, price),
    sheet
  );
  return [content];
}
