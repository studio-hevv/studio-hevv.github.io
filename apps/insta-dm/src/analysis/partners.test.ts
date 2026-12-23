import { describe, it, expect } from 'vitest';
import { identifyMe } from './partners';
import type { Thread } from './types';

function thread(folder: string, senders: string[]): Thread {
  return {
    folder,
    title: '',
    participants: [],
    messages: senders.map((s, i) => ({
      sender: s,
      timestampMs: i,
      reactions: [],
      hasPhoto: false,
    })),
  };
}

describe('identifyMe', () => {
  it('가장 많은 스레드에 등장하는 발신자를 "나"로 뽑는다(빈도 방식)', () => {
    const threads = [
      thread('a', ['나', '철수']),
      thread('b', ['나', '영희']),
      thread('c', ['영희']), // 소량 스레드: "나" 미등장 → 교집합이면 실패할 케이스
    ];
    expect(identifyMe(threads)).toBe('나');
  });

  it('빈 입력에서 빈 문자열을 반환한다', () => {
    expect(identifyMe([])).toBe('');
  });
});

import { rankPartners } from './partners';

function threadWith(
  folder: string,
  participants: string[],
  senders: string[]
): Thread {
  return {
    folder,
    title: participants.find((p) => p !== '나') ?? '',
    participants,
    messages: senders.map((s, i) => ({
      sender: s,
      timestampMs: i,
      reactions: [],
      hasPhoto: false,
    })),
  };
}

describe('rankPartners', () => {
  it('메시지량 내림차순 정렬 + my/their 카운트 + analyzable 플래그', () => {
    const big = threadWith(
      'saebom_100000000000001',
      ['나', '이새봄'],
      Array.from({ length: 40 }, (_, i) => (i % 2 === 0 ? '나' : '이새봄'))
    );
    const small = threadWith('chulsoo_1', ['나', '철수'], ['나', '철수', '철수']);

    const ranked = rankPartners([small, big], '나');

    expect(ranked.map((p) => p.id)).toEqual([
      'saebom_100000000000001',
      'chulsoo_1',
    ]); // 큰 스레드가 앞
    const saebom = ranked[0];
    expect(saebom.name).toBe('이새봄');
    expect(saebom.handle).toBe('saebom');
    expect(saebom.messageCount).toBe(40);
    expect(saebom.myCount).toBe(20);
    expect(saebom.theirCount).toBe(20);
    expect(saebom.analyzable).toBe(true);
    expect(ranked[1].analyzable).toBe(false); // 3 < 30
  });

  it('그룹 DM(참여자>2)과 자기메모(참여자<2)는 1:1 대상에서 제외', () => {
    const oneOnOne = threadWith('chulsoo_1', ['나', '철수'], ['나', '철수']);
    const group = threadWith('saebomandyuna_9', ['나', '이새봄', '유나'], ['나', '이새봄', '유나']);
    const selfNote = threadWith('me_1', ['나'], ['나']);

    const ranked = rankPartners([oneOnOne, group, selfNote], '나');

    expect(ranked.map((p) => p.id)).toEqual(['chulsoo_1']); // 1:1만 남음
  });
});
