import { describe, it, expect } from 'vitest';
import { computeDetailMetrics } from './detailMetrics';
import { computeSignals } from './signals';
import type { ClassifiedMessage, Session } from './score-types';

const MIN = 60 * 1000;
function cm(
  sender: string,
  tsMin: number,
  over: Partial<ClassifiedMessage> & { content?: string; reactions?: { reaction: string; actor: string }[]; hasPhoto?: boolean } = {}
): ClassifiedMessage {
  const { content, reactions, hasPhoto, ...rest } = over;
  return {
    msg: { sender, timestampMs: tsMin * MIN, reactions: reactions ?? [], hasPhoto: hasPhoto ?? false, ...(content !== undefined ? { content } : {}) },
    kind: 'text',
    isActive: true,
    affectionWeight: 0,
    ...rest,
  };
}

function byKey(metrics: ReturnType<typeof computeDetailMetrics>, key: string) {
  const m = metrics.find((x) => x.key === key);
  if (!m) throw new Error(`metric ${key} not found`);
  return m;
}

describe('computeDetailMetrics', () => {
  it('먼저연락/대화시작/읽씹/길이/물음표를 계산한다', () => {
    // 세션1: ME 개시, ME가 마지막(=ME 읽씹 당함). 세션2: OTHER 개시, OTHER 마지막.
    const s1: Session = {
      initiator: 'ME',
      messages: [cm('ME', 0, { content: '자니?' }), cm('OTHER', 1, { content: 'ㅇㅇ' }), cm('ME', 2, { content: '뭐해 지금 심심한데 놀자' })],
    };
    const s2: Session = {
      initiator: 'OTHER',
      messages: [cm('OTHER', 1000, { content: '심심' })],
    };
    const classified = [...s1.messages, ...s2.messages];
    const metrics = computeDetailMetrics(computeSignals(classified, [s1, s2], 'ME'));

    expect(byKey(metrics, 'initiation')).toMatchObject({ mine: '50%', theirs: '50%' }); // 각 1회
    expect(byKey(metrics, 'convStart')).toMatchObject({ mine: '1', theirs: '1' });
    // 읽씹: s1 마지막=ME, s2 마지막=OTHER → 각 1
    expect(byKey(metrics, 'ghosted')).toMatchObject({ mine: '1', theirs: '1' });
    // 물음표: ME 메시지 2개 중 1개('자니?')에 ? → 50%. OTHER 2개 중 0 → 0%
    expect(byKey(metrics, 'question')).toMatchObject({ mine: '50%', theirs: '0%' });
    // 평균 길이: ME '자니?'=3, '뭐해 지금 심심한데 놀자'=12 → (3+12)/2=7.5→8자
    expect(byKey(metrics, 'msgLength').mine).toBe('8자');
  });

  it('하트반응은 actor, 새벽대화는 로컬 0~4시 비율', () => {
    // 하트: OTHER 메시지에 ME가 반응 → ME 반응 1
    // 새벽: ME 메시지 하나를 로컬 새벽 2시로
    const dawn = new Date(2024, 0, 1, 2, 0, 0).getTime();
    const noon = new Date(2024, 0, 1, 12, 0, 0).getTime();
    const classified: ClassifiedMessage[] = [
      { msg: { sender: 'OTHER', timestampMs: noon, reactions: [{ reaction: '❤', actor: 'ME' }], hasPhoto: false, content: 'hi' }, kind: 'text', isActive: true, affectionWeight: 0 },
      { msg: { sender: 'ME', timestampMs: dawn, reactions: [], hasPhoto: false, content: '안자?' }, kind: 'text', isActive: true, affectionWeight: 0 },
      { msg: { sender: 'ME', timestampMs: noon, reactions: [], hasPhoto: false, content: 'ㅎㅇ' }, kind: 'text', isActive: true, affectionWeight: 0 },
    ];
    const metrics = computeDetailMetrics(computeSignals(classified, [], 'ME'));
    expect(byKey(metrics, 'reaction')).toMatchObject({ mine: '1', theirs: '0' });
    // ME 메시지 2개 중 1개 새벽 → 50%
    expect(byKey(metrics, 'dawn').mine).toBe('50%');
  });

  it('post_share의 content는 msgLength·question에서 제외한다', () => {
    // ME: post_share('이거 봐 대박 아니야??') + text('응')
    // OTHER: text('좋아')
    // → msgLength.mine: 응(1) 만 계산 = 1자
    // → question.mine: 응(0개 ?) / text(1개) = 0%
    const classified: ClassifiedMessage[] = [
      { msg: { sender: 'ME', timestampMs: 0, reactions: [], hasPhoto: false, content: '이거 봐 대박 아니야??' }, kind: 'post_share', isActive: true, affectionWeight: 0 },
      { msg: { sender: 'ME', timestampMs: 1 * MIN, reactions: [], hasPhoto: false, content: '응' }, kind: 'text', isActive: true, affectionWeight: 0 },
      { msg: { sender: 'OTHER', timestampMs: 2 * MIN, reactions: [], hasPhoto: false, content: '좋아' }, kind: 'text', isActive: true, affectionWeight: 0 },
    ];
    const metrics = computeDetailMetrics(computeSignals(classified, [], 'ME'));
    expect(byKey(metrics, 'msgLength')).toMatchObject({ mine: '1자', theirs: '2자' });
    expect(byKey(metrics, 'question')).toMatchObject({ mine: '0%', theirs: '0%' });
  });
});
