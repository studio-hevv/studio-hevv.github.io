import { describe, it, expect } from 'vitest';
import { interactionBonus, TEMP_BONUS_MAX } from './report';
import type { Signals } from './signals';

function mkSignals(over: Partial<Signals> = {}): Signals {
  return {
    activeCount: 100,
    latency: { mineMed: 10, theirMed: 10, mineN: 10, theirN: 10 },
    init: { mine: 0, theirs: 0 }, ghost: { mine: 0, theirs: 0 },
    reaction: { mine: 0, theirs: 0 }, story: { mine: 0, theirs: 0 },
    share: { mine: 0, theirs: 0 }, photo: { mine: 0, theirs: 0 },
    textN: { mine: 0, theirs: 0 }, avgLen: { mine: 0, theirs: 0 },
    dawnFrac: { mine: 0, theirs: 0 }, qFrac: { mine: 0, theirs: 0 },
    timelinePoints: [], timelineBucket: null, ...over,
  };
}

describe('interactionBonus', () => {
  it('상호작용 0이면 보너스 0', () => {
    expect(interactionBonus(mkSignals())).toBe(0);
  });
  it('상호 story/share/photo면 보너스 > 0', () => {
    const b = interactionBonus(mkSignals({ story: { mine: 5, theirs: 5 } }));
    expect(b).toBeGreaterThan(0); // affScore 5/5 → mutual 5 → density .05 → 25×.5 = 12.5
    expect(b).toBeCloseTo(12.5, 5);
  });
  it('대충 하트(한쪽만)면 mutual≈0 → 보너스 0', () => {
    const b = interactionBonus(mkSignals({ reaction: { mine: 20, theirs: 0 } }));
    expect(b).toBe(0);
  });
  it('하트는 약하게: 같은 개수라도 story가 하트보다 높은 보너스', () => {
    const heart = interactionBonus(mkSignals({ reaction: { mine: 10, theirs: 10 } })); // affScore 3
    const story = interactionBonus(mkSignals({ story: { mine: 10, theirs: 10 } }));     // affScore 10
    expect(story).toBeGreaterThan(heart);
  });
  it('photo도 반영된다', () => {
    expect(interactionBonus(mkSignals({ photo: { mine: 5, theirs: 5 } }))).toBeGreaterThan(0);
  });
  it('보너스는 BONUS_MAX로 상한', () => {
    const b = interactionBonus(mkSignals({ story: { mine: 50, theirs: 50 } })); // density .5 → min(1,5)=1
    expect(b).toBe(TEMP_BONUS_MAX);
  });
});
