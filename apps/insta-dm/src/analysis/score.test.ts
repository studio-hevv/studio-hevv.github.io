import { describe, it, expect } from 'vitest';
import { scoreThread } from './score';
import type { Thread, NormalizedMessage } from './types';

const H = 60 * 60 * 1000;
function msg(over: Partial<NormalizedMessage>): NormalizedMessage {
  return { sender: 'ME', timestampMs: 1, reactions: [], hasPhoto: false, ...over };
}
function thread(messages: NormalizedMessage[]): Thread {
  return { folder: 'x_1', title: 'OTHER', participants: ['ME', 'OTHER'], messages };
}

describe('scoreThread', () => {
  it('가산 이벤트가 희소하면 이동폭 작고 framing=evidence', () => {
    // 텍스트만, 애정 이벤트 0 → real ≈ surface
    const msgs: NormalizedMessage[] = [];
    for (let i = 0; i < 10; i++) {
      msgs.push(msg({ sender: i % 2 === 0 ? 'ME' : 'OTHER', timestampMs: i * 60 * 1000, content: 'hi' }));
    }
    const s = scoreThread(thread(msgs), 'ME');
    expect(s.surface.mine + s.surface.theirs).toBe(100);
    expect(s.real.mine + s.real.theirs).toBe(100);
    expect(Math.abs(s.shiftMine)).toBeLessThanOrEqual(2);
    expect(s.framing).toBe('evidence');
    expect(s.confidence).toBe('low'); // 10 < 30
  });

  it('상대가 가산점 폭발이면 진짜 저울이 상대 쪽으로 이동, framing=reversal', () => {
    const msgs: NormalizedMessage[] = [];
    // ME가 대화를 더 많이 주도(표면은 ME 우위)
    for (let i = 0; i < 40; i++) {
      msgs.push(msg({ sender: 'ME', timestampMs: i * 60 * 1000, content: 'hi' }));
    }
    // OTHER가 스토리 답장 25번(가산점 폭발, K=20 초과 → β 큼)
    for (let i = 0; i < 25; i++) {
      msgs.push(
        msg({
          sender: 'OTHER',
          timestampMs: (100 + i) * H, // 세션 흩어짐
          share: { link: 'https://instagram.com/stories/me/9', original_content_owner: 'ME' },
        })
      );
    }
    const s = scoreThread(thread(msgs), 'ME');
    // 표면은 ME 우위인데, 진짜 저울은 상대 쪽으로 크게 이동
    expect(s.surface.mine).toBeGreaterThan(50);
    expect(s.shiftMine).toBeLessThan(-5); // real.mine < surface.mine
    expect(s.framing).toBe('reversal');
  });

  it('confidence: 메시지 수 임계', () => {
    const mk = (n: number) => {
      const arr: NormalizedMessage[] = [];
      for (let i = 0; i < n; i++) arr.push(msg({ sender: i % 2 ? 'OTHER' : 'ME', timestampMs: i * 1000, content: 'x' }));
      return scoreThread(thread(arr), 'ME').confidence;
    };
    expect(mk(20)).toBe('low');
    expect(mk(60)).toBe('med');
    expect(mk(120)).toBe('high');
  });
});
