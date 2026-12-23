import { describe, it, expect } from 'vitest';
import { segmentSessions } from './segment';
import type { ClassifiedMessage } from './score-types';

const H = 60 * 60 * 1000;

function cm(sender: string, tsHours: number, over: Partial<ClassifiedMessage> = {}): ClassifiedMessage {
  return {
    msg: { sender, timestampMs: tsHours * H, reactions: [], hasPhoto: false },
    kind: 'text',
    isActive: true,
    affectionWeight: 0,
    ...over,
  };
}

describe('segmentSessions', () => {
  it('6시간 이내는 한 세션, 초과하면 분리', () => {
    const sessions = segmentSessions([
      cm('A', 0),
      cm('B', 1), // +1h → 같은 세션
      cm('A', 10), // +9h → 새 세션
    ]);
    expect(sessions).toHaveLength(2);
    expect(sessions[0].messages).toHaveLength(2);
    expect(sessions[1].messages).toHaveLength(1);
  });

  it('개시자는 첫 능동 메시지 발신자(자동알림은 개시자 아님)', () => {
    const autoNotif = cm('A', 0, { kind: 'story_mention', isActive: false });
    const sessions = segmentSessions([autoNotif, cm('B', 1)]);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].initiator).toBe('B'); // A의 자동알림은 개시로 안 셈
  });

  it('빈 입력은 빈 세션 배열', () => {
    expect(segmentSessions([])).toEqual([]);
  });
});
