import { describe, it, expect } from 'vitest';
import { computeFacts } from './facts';
import type { Thread, NormalizedMessage } from './types';

function m(ts: number): NormalizedMessage {
  return { sender: 'X', timestampMs: ts, reactions: [], hasPhoto: false };
}
function byKey(facts: ReturnType<typeof computeFacts>, key: string) {
  const f = facts.find((x) => x.key === key);
  if (!f) throw new Error(key);
  return f;
}

describe('computeFacts', () => {
  it('총 메시지 / 기간 / 최장 공백 / 활발 시간대', () => {
    const base = new Date(2024, 0, 1, 23, 0, 0).getTime(); // 밤 11시
    const msgs: NormalizedMessage[] = [
      m(base),
      m(base + 1000),
      m(base + 1 * 86400000), // +1일
      m(base + 6 * 86400000), // +5일 공백(최장)
    ];
    const thread: Thread = { folder: 'x_1', title: 'X', participants: ['ME', 'X'], messages: msgs };
    const facts = computeFacts(thread);
    expect(byKey(facts, 'total').value).toBe('4개');
    expect(byKey(facts, 'span').value).toBe('6일'); // 첫~마지막 6일
    expect(byKey(facts, 'longestGap').value).toBe('5일');
    expect(byKey(facts, 'peakHour').value).toBe('밤 11시');
  });
});
