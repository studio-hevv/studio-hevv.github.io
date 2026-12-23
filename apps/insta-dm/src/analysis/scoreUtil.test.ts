import { describe, it, expect } from 'vitest';
import { toRatio, median } from './scoreUtil';

describe('toRatio', () => {
  it('내 비중 분수를 합 100 정수 비율로', () => {
    expect(toRatio(0.65)).toEqual({ mine: 65, theirs: 35 });
    expect(toRatio(0.5)).toEqual({ mine: 50, theirs: 50 });
    expect(toRatio(0)).toEqual({ mine: 0, theirs: 100 });
    expect(toRatio(1)).toEqual({ mine: 100, theirs: 0 });
  });
  it('반올림해도 합은 항상 100', () => {
    const r = toRatio(0.666);
    expect(r.mine + r.theirs).toBe(100);
    expect(r.mine).toBe(67);
  });
});

describe('median', () => {
  it('홀수 개수는 가운데 값', () => {
    expect(median([3, 1, 2])).toBe(2);
  });
  it('짝수 개수는 가운데 두 값 평균', () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
  it('빈 배열은 null', () => {
    expect(median([])).toBeNull();
  });
});
