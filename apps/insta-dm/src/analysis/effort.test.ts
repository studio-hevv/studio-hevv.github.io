import { describe, it, expect } from 'vitest';
import { computeEffort } from './effort';
import type { ClassifiedMessage, Session } from './score-types';

const H = 60 * 60 * 1000;
function cm(sender: string, tsMs: number, active = true): ClassifiedMessage {
  return {
    msg: { sender, timestampMs: tsMs, reactions: [], hasPhoto: false },
    kind: 'text',
    isActive: active,
    affectionWeight: 0,
  };
}
function session(msgs: ClassifiedMessage[]): Session {
  const initiator = msgs.find((m) => m.isActive)?.msg.sender ?? null;
  return { messages: msgs, initiator };
}

describe('computeEffort', () => {
  it('내가 항상 먼저·빨리·많이면 표면 저울이 나에게 크게 기운다', () => {
    // 두 세션 모두 ME가 개시. ME 답장 빠름(1분), 상대 느림(60분). ME 메시지 많음.
    const s1 = session([
      cm('ME', 0),
      cm('OTHER', 10 * 60 * 1000), // 상대가 10분 뒤
      cm('ME', 11 * 60 * 1000), // ME가 1분 뒤 답장
    ]);
    const s2 = session([
      cm('ME', 5 * H),
      cm('OTHER', 5 * H + 60 * 60 * 1000), // 상대 60분 뒤
      cm('ME', 5 * H + 61 * 60 * 1000), // ME 1분 뒤
    ]);
    const { surface, breakdown } = computeEffort([s1, s2], 'ME');
    expect(surface.mine).toBeGreaterThan(60);
    expect(surface.mine + surface.theirs).toBe(100);
    expect(breakdown.initiation).toEqual({ mine: 100, theirs: 0 }); // 두 세션 다 ME 개시
  });

  it('한 지표라도 정의 안 되면 나머지로 재정규화(크래시 없음)', () => {
    // 상대가 한 번도 답장 안 함 → replySpeed 상대 median null이지만 크래시 없이 처리
    const s = session([cm('ME', 0), cm('ME', 60 * 1000)]);
    const { surface } = computeEffort([s], 'ME');
    expect(surface.mine + surface.theirs).toBe(100);
    expect(Number.isFinite(surface.mine)).toBe(true);
  });

  it('세션·메시지 없으면 50:50', () => {
    const { surface } = computeEffort([], 'ME');
    expect(surface).toEqual({ mine: 50, theirs: 50 });
  });
});
