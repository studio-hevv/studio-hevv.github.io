import { describe, it, expect } from 'vitest';
import { computeTimeline } from './timeline';
import type { Session, ClassifiedMessage } from './score-types';

const DAY = 86400000;
function sess(initiator: string, tsMs: number): Session {
  const c: ClassifiedMessage = {
    msg: { sender: initiator, timestampMs: tsMs, reactions: [], hasPhoto: false },
    kind: 'text',
    isActive: true,
    affectionWeight: 0,
  };
  return { initiator, messages: [c] };
}

describe('computeTimeline', () => {
  it('단기(<3주)는 일 버킷, 먼저연락 비율 포인트', () => {
    // 같은 날: ME, ME (100%) / 다음 날: OTHER (0%)
    const base = new Date(2024, 0, 1, 12, 0, 0).getTime();
    const sessions = [sess('ME', base), sess('ME', base + 3600000), sess('OTHER', base + DAY + 3600000)];
    const { points, bucket } = computeTimeline(sessions, 'ME');
    expect(bucket).toBe('day');
    expect(points[0]).toBe(100); // 첫날 2세션 모두 ME
    expect(points[points.length - 1]).toBe(0); // 마지막날 OTHER
  });

  it('세션 부족하면 빈 결과', () => {
    expect(computeTimeline([sess('ME', 0)], 'ME')).toEqual({ points: [], bucket: null });
    expect(computeTimeline([], 'ME')).toEqual({ points: [], bucket: null });
  });
});
