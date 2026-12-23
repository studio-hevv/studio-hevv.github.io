import { describe, it, expect } from 'vitest';
import { computeSignals } from './signals';
import { classifyMessage } from './classify';
import { segmentSessions } from './segment';
import type { NormalizedMessage } from './types';

function msg(sender: string, tsMin: number, content = '안녕', extra: Partial<NormalizedMessage> = {}): NormalizedMessage {
  return { sender, timestampMs: tsMin * 60000, content, reactions: [], hasPhoto: false, ...extra };
}
function build(msgs: NormalizedMessage[]) {
  const classified = msgs.map(classifyMessage);
  return { classified, sessions: segmentSessions(classified) };
}

describe('computeSignals', () => {
  it('개시·읽씹·반응을 발신자/actor로 귀속한다', () => {
    // 세션1: me가 시작, 상대가 마지막(상대 읽씹). 세션2(6h+ 뒤): 상대 시작, me 마지막.
    const msgs = [
      msg('me', 0), msg('you', 5), msg('you', 10),
      msg('you', 10 + 7 * 60), msg('me', 10 + 7 * 60 + 5, '응', { reactions: [{ actor: 'me', reaction: '❤' } as any] }),
    ];
    const { classified, sessions } = build(msgs);
    const s = computeSignals(classified, sessions, 'me');
    expect(s.init.mine).toBe(1);
    expect(s.init.theirs).toBe(1);
    expect(s.ghost.theirs).toBe(1); // 세션1 마지막 = 상대
    expect(s.ghost.mine).toBe(1);   // 세션2 마지막 = me
    expect(s.reaction.mine).toBe(1);
    expect(s.activeCount).toBe(5);
  });

  it('답장 속도 중앙값과 표본 수를 좌우로 나눈다', () => {
    // me→you(응답), you→me(응답) 교대. 한 세션 유지(6h 이내).
    const msgs = [msg('me', 0), msg('you', 10), msg('me', 30), msg('you', 50)];
    const { classified, sessions } = build(msgs);
    const s = computeSignals(classified, sessions, 'me');
    expect(s.latency.theirN).toBeGreaterThanOrEqual(1); // you가 me에게 답
    expect(s.latency.mineN).toBeGreaterThanOrEqual(1);
    expect(s.latency.theirMed).not.toBeNull();
  });
});
