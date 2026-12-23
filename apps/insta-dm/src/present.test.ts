import { describe, it, expect } from 'vitest';
import { analyzeThread } from './analysis/report';
import { coverTitle, relationContext } from './present';
import { sampleThread, SAMPLE_ME } from './sample';

describe('예시 결과', () => {
  const report = analyzeThread(sampleThread(), SAMPLE_ME, relationContext('crush'));

  it('가짜 대화도 실제 엔진으로 계산해 볼거리가 있다', () => {
    const { mine, theirs } = report.score.surface;
    expect(mine + theirs).toBe(100);
    expect(mine).toBeGreaterThan(theirs + 6);
    expect(coverTitle(report, 'romance')).toBe('겉보기엔 당신이 더 마음을 써요');
    expect(report.insights.length).toBeGreaterThan(0);
  });
});
