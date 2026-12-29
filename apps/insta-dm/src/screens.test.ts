// @vitest-environment jsdom
// 결과 화면에서 빠지면 안 되는 안내를 본다.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { analyzeThread } from './analysis/report';
import type { AnalysisReport } from './analysis/report-types';
import { FAIL_MESSAGES } from './load';
import { PROMO } from './promo';
import { renderResult } from './result';
import { sampleThread, SAMPLE_ME, SAMPLE_PARTNER } from './sample';

const report = analyzeThread(sampleThread(), SAMPLE_ME, { mode: 'romance', stage: 'crush' });

function render(score: Partial<AnalysisReport['score']> = {}, sample = false, onPriceClick = () => {}): HTMLElement {
  const root = document.createElement('div');
  root.append(
    ...renderResult({ partnerName: SAMPLE_PARTNER, relation: 'crush', report: { ...report, score: { ...report.score, ...score } }, sample, onPriceClick, promo: { onView: () => {}, onClick: () => {} } })
  );
  return root;
}

describe('결과 화면', () => {
  it('비율과 표면 기준이라는 뜻을 보여준다', () => {
    const { mine, theirs } = report.score.surface;
    expect(render().querySelector('.stage')!.getAttribute('aria-label')).toBe(`나 ${mine}, ${SAMPLE_PARTNER} ${theirs}`);
    expect(render().textContent).toContain('겉으로 드러난');
  });

  it('메시지가 적을 때만 참고하라고 말한다', () => {
    expect(render({ confidence: 'low' }).textContent).toContain('메시지가 30개보다 적어');
    expect(render({ confidence: 'high' }).textContent).not.toContain('30개보다');
  });

  it('반전이 있을 때만 하트·반응 이야기를 한다', () => {
    expect(render({ framing: 'reversal' }).textContent).toContain('하트·반응까지 넣으면 달라져요');
    expect(render({ framing: 'evidence' }).textContent).not.toContain('하트·반응');
  });

  it('가격 버튼은 결제되지 않았다고 알리고, 예시에는 없다', () => {
    let clicks = 0;
    const root = render({}, false, () => clicks++);
    root.querySelector<HTMLButtonElement>('#price')!.click();
    expect(clicks).toBe(1);
    expect(root.querySelector('dialog')!.textContent).toContain('결제되지 않았고');
    expect(render({}, true).querySelector('#price')).toBeNull();
    expect(render({}, true).textContent).toContain('가짜 대화');
  });
});

describe('다른 앱 카드', () => {
  it('내 결과에만 있고, 주소는 홈에 있는 것과 같고, 새 탭에서 연다', () => {
    const card = render().querySelector<HTMLAnchorElement>('.promo')!;
    const home = readFileSync(resolve(__dirname, '../../../index.html'), 'utf8');
    expect(home).toContain(`href="${PROMO.href}" rel="noopener" aria-label="토스에서 열기: ${PROMO.name}"`);
    expect(home).toContain(PROMO.icon);
    expect(card.getAttribute('href')).toBe(PROMO.href);
    expect(card.target).toBe('_blank');
    expect(render({}, true).querySelector('.promo')).toBeNull();
  });
});

describe('실패 안내', () => {
  it('제목과 할 일이 모두 있다', () => {
    for (const { title, fix } of Object.values(FAIL_MESSAGES)) {
      expect(title).toBeTruthy();
      expect(fix).toBeTruthy();
    }
  });
});
