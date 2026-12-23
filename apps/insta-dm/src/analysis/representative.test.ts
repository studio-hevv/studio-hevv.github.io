import { describe, it, expect } from 'vitest';
import { selectRepresentatives } from './representative';
import type { ClassifiedMessage, Session } from './score-types';

const MIN = 60000;
const DAY = 86400000;

function cm(
  sender: string,
  tsMs: number,
  over: { content?: string; reactions?: { reaction: string; actor: string }[]; isActive?: boolean } = {}
): ClassifiedMessage {
  return {
    msg: {
      sender,
      timestampMs: tsMs,
      reactions: over.reactions ?? [],
      hasPhoto: false,
      ...(over.content !== undefined ? { content: over.content } : {}),
    },
    kind: 'text',
    isActive: over.isActive ?? true,
    affectionWeight: 0,
  };
}

function session(msgs: ClassifiedMessage[]): Session {
  return { messages: msgs, initiator: msgs.find((m) => m.isActive)?.msg.sender ?? null };
}

describe('selectRepresentatives', () => {
  it('먼저 연락(공백 뒤)·빠른 답장·하트 태그를 붙여 뽑는다', () => {
    const s1 = session([
      cm('ME', 0, { content: '안녕' }),
      cm('OTHER', 30 * MIN, { content: '어 왜', reactions: [{ reaction: '❤', actor: 'ME' }] }),
      cm('ME', 32 * MIN, { content: '심심해서' }), // ME가 2분 만에 답장(가장 빠름)
    ]);
    const s2 = session([cm('ME', 5 * DAY, { content: '오랜만에 연락해봐 잘 지내?' })]); // 5일 만에 먼저 연락
    const classified = [...s1.messages, ...s2.messages];

    const reps = selectRepresentatives(classified, [s1, s2], 'ME');
    const labels = reps.map((r) => r.label);

    expect(labels).toContain('5일 만에 먼저 연락했어요'); // 가장 긴 공백 뒤 개시
    expect(reps.some((r) => r.label.startsWith('답장'))).toBe(true); // 빠른 답장 태그
    expect(labels).toContain('내가 하트를 눌렀어요'); // ME가 OTHER 메시지에 하트 → 내 애정
    expect(reps.length).toBeLessThanOrEqual(4);
    // 각 항목은 sender·timeLabel·원문을 담는다
    for (const r of reps) {
      expect(r.text.length).toBeGreaterThan(0);
      expect(r.timeLabel.length).toBeGreaterThan(0);
    }
  });

  it('애정 키워드가 담긴 말도 태그로 뽑는다(하트 없을 때)', () => {
    // 키워드 메시지를 개시·최속답장이 아니게 배치 → 애정 규칙에서 잡히도록
    const s1 = session([cm('ME', 0, { content: '안녕' }), cm('OTHER', 1 * MIN, { content: 'ㅇㅇ' })]);
    const s2 = session([
      cm('ME', 1 * DAY, { content: '뭐하지' }),
      cm('OTHER', 1 * DAY + 20 * MIN, { content: '자니? 보고싶다' }),
    ]);
    const reps = selectRepresentatives([...s1.messages, ...s2.messages], [s1, s2], 'ME');
    expect(reps.map((r) => r.label)).toContain('마음이 드러난 말');
  });

  it('텍스트 없는 메시지는 인용하지 않는다', () => {
    const noText: ClassifiedMessage = {
      msg: { sender: 'ME', timestampMs: 0, reactions: [], hasPhoto: true },
      kind: 'media',
      isActive: true,
      affectionWeight: 0,
    };
    expect(selectRepresentatives([noText], [session([noText])], 'ME')).toEqual([]);
  });
});
