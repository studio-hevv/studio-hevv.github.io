import { describe, it, expect } from 'vitest';
import { computeAffection } from './affection';
import type { ClassifiedMessage } from './score-types';

function cm(
  sender: string,
  affectionWeight: number,
  reactions: { reaction: string; actor: string }[] = []
): ClassifiedMessage {
  return {
    msg: { sender, timestampMs: 1, reactions, hasPhoto: false },
    kind: 'text',
    isActive: true,
    affectionWeight,
  };
}

describe('computeAffection', () => {
  it('메시지 애정 가중은 발신자에게 귀속', () => {
    const r = computeAffection([cm('ME', 3), cm('OTHER', 2)], 'ME');
    expect(r.mine).toBe(3);
    expect(r.theirs).toBe(2);
    expect(r.eventCount).toBe(2);
  });

  it('반응(하트)은 actor에게 가중 1로 귀속', () => {
    // OTHER가 보낸 메시지에 ME가 하트 → ME 애정 +1
    const r = computeAffection([cm('OTHER', 0, [{ reaction: '❤', actor: 'ME' }])], 'ME');
    expect(r.mine).toBe(1);
    expect(r.theirs).toBe(0);
    expect(r.eventCount).toBe(1);
  });

  it('메시지 가중 + 반응을 합산', () => {
    const r = computeAffection(
      [cm('ME', 2, [{ reaction: '❤', actor: 'OTHER' }])], // ME 공유(2) + OTHER 반응(1)
      'ME'
    );
    expect(r.mine).toBe(2);
    expect(r.theirs).toBe(1);
    expect(r.eventCount).toBe(2);
  });

  it('애정 이벤트 없으면 0', () => {
    const r = computeAffection([cm('ME', 0), cm('OTHER', 0)], 'ME');
    expect(r).toEqual({ mine: 0, theirs: 0, eventCount: 0 });
  });
});
