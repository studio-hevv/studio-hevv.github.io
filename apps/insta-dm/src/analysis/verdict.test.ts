import { describe, it, expect } from 'vitest';
import { computeVerdict, type VerdictInput } from './verdict';
import type { Insight } from './report-types';

const ins = (headline: string): Insight => ({ key: 'k', headline, teaser: '', evidence: '', lean: 'even', rank: 0 });

function base(over: Partial<VerdictInput> = {}): VerdictInput {
  return { real: { mine: 50, theirs: 50 }, temperature: 60, framing: 'evidence', mode: 'romance', stage: 'crush', insights: [], ...over };
}

describe('computeVerdict 유형 판정', () => {
  it('내가 더+뜨거움+썸', () => {
    const v = computeVerdict(base({ real: { mine: 65, theirs: 35 }, temperature: 70, stage: 'crush' }));
    expect(v.conclusion).toBe('당신이 더 적극적이지만, 서로 활발하게 주고받는 썸이에요');
    expect(v.action).toBe('지금처럼 표현하되, 상대가 다가올 여지도 남겨보세요');
  });
  it('상대가 더+미지근+연인', () => {
    const v = computeVerdict(base({ real: { mine: 35, theirs: 65 }, temperature: 40, mode: 'romance', stage: 'couple' }));
    expect(v.conclusion).toBe('상대가 더 마음 쓰지만, 요즘은 둘 다 잔잔한 시기예요');
  });
  it('비슷+뜨거움+친구(friend는 stage 무시하고 friend 칸)', () => {
    const v = computeVerdict(base({ real: { mine: 52, theirs: 48 }, temperature: 60, mode: 'friend', stage: undefined }));
    expect(v.conclusion).toBe('서로 잘 주고받는, 돈독한 사이예요');
  });
  it('경계: 차이 10이면 me, 9면 even', () => {
    expect(computeVerdict(base({ real: { mine: 55, theirs: 45 }, stage: 'crush', temperature: 70 })).conclusion)
      .toBe('당신이 더 적극적이지만, 서로 활발하게 주고받는 썸이에요');
    expect(computeVerdict(base({ real: { mine: 54.5, theirs: 45.5 }, stage: 'crush', temperature: 70 })).conclusion)
      .toBe('서로 비슷하게 빠져 있는, 뜨거운 썸이에요');
  });
  it('경계: 온도 55는 hot, 54는 warm', () => {
    expect(computeVerdict(base({ temperature: 55, real: { mine: 50, theirs: 50 }, stage: 'crush' })).conclusion)
      .toBe('서로 비슷하게 빠져 있는, 뜨거운 썸이에요');
    expect(computeVerdict(base({ temperature: 54, real: { mine: 50, theirs: 50 }, stage: 'crush' })).conclusion)
      .toBe('서로 비슷한 온도의, 아직 잔잔한 썸이에요');
  });
  it('reversal이면 evidence 첫 항목이 반전 문구(mode별)', () => {
    const v = computeVerdict(base({ framing: 'reversal', mode: 'romance', insights: [ins('A'), ins('B')] }));
    expect(v.evidence[0]).toBe('겉보기랑 달리, 하트·반응까지 보면 마음의 무게가 조금 달라요');
    expect(v.evidence).toContain('A');
  });
  it('reversal 아니면 evidence는 상위 인사이트 headline만', () => {
    const v = computeVerdict(base({ framing: 'evidence', insights: [ins('A'), ins('B'), ins('C')] }));
    expect(v.evidence).toEqual(['A', 'B']);
  });
  it('romance+stage 없으면 couple로 폴백', () => {
    const v = computeVerdict(base({ mode: 'romance', stage: undefined, real: { mine: 65, theirs: 35 }, temperature: 70 }));
    expect(v.conclusion).toBe('당신이 더 표현하는 편이지만, 둘 다 자주 붙어 있는 사이예요');
  });
});
