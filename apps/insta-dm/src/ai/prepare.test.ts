import { describe, expect, it } from 'vitest';
import type { Thread } from '../analysis/types';
import { MAX_MESSAGES, MAX_MESSAGE_CHARS, MAX_TOTAL_CHARS, prepare } from './prepare';

const thread = (messages: { sender: string; content?: string; share?: unknown; hasPhoto?: boolean }[]): Thread =>
  ({
    folder: 'seojun_1',
    title: '서준',
    participants: ['하늘', '서준'],
    messages: messages.map((m, i) => ({ timestampMs: 1_000 + i, reactions: [], hasPhoto: false, ...m })),
  }) as Thread;
const run = (t: Thread) => prepare(t, '하늘', { name: '서준', handle: 'seojun' });

describe('prepare', () => {
  it('글만, 오래된 것부터, 두 사람은 me·them 으로', () => {
    const got = run(
      thread([
        { sender: '하늘', content: '서준아 뭐해' },
        { sender: '서준', content: '서준님이 첨부 파일을 보냈습니다.' },
        { sender: '서준', content: '링크', share: { link: 'https://x.test' } },
        { sender: '하늘', content: 'Reacted ❤️ to your message' },
        { sender: '서준', content: '메시지에 ❤️ 공감했어요' },
        { sender: '서준', hasPhoto: true },
        { sender: '서준', content: '하늘이 생각' },
      ])
    );
    expect(got.messages).toEqual([
      { s: 'me', t: '[상대]아 뭐해' },
      { s: 'them', t: '[나]이 생각' },
    ]);
    expect(got).toMatchObject({ total: 2, from: 1_000, to: 1_006 });
    // 보내는 값에는 이름·시각·파일 이름이 없다.
    expect(JSON.stringify(got.messages)).not.toMatch(/하늘|서준|seojun|1000/);
  });

  it('알림 문구는 빼고, 비슷한 말을 한 글은 남긴다', () => {
    const notices = ['서준님이 사진을 보냈습니다.', '❤️로 공감했습니다', '스토리에 답장했습니다', '회원님의 메시지에 ❤️ 반응을 남겼습니다'];
    const written = ['메시지에 반응 좀 해줘', '사진 보냈어', '스토리에 답장해줘'];
    const got = run(thread([...notices, ...written].map((content) => ({ sender: '서준', content }))));
    expect(got.messages.map((m) => m.t)).toEqual(written);
  });

  it('최근 메시지부터 개수 한도까지', () => {
    const got = run(thread(Array.from({ length: MAX_MESSAGES + 20 }, (_, i) => ({ sender: '하늘', content: `m${i}` }))));
    expect(got.messages).toHaveLength(MAX_MESSAGES);
    expect(got.messages[0].t).toBe('m20');
    expect(got.messages[got.messages.length - 1].t).toBe(`m${MAX_MESSAGES + 19}`);
    expect(got.total).toBe(MAX_MESSAGES + 20);
  });

  it('한 메시지와 전체 글자 한도(코드 포인트 기준)', () => {
    const got = run(thread(Array.from({ length: 100 }, () => ({ sender: '서준', content: '😀'.repeat(MAX_MESSAGE_CHARS + 50) }))));
    expect([...got.messages[0].t]).toHaveLength(MAX_MESSAGE_CHARS);
    expect(got.chars).toBeLessThanOrEqual(MAX_TOTAL_CHARS);
    expect(got.messages).toHaveLength(Math.floor(MAX_TOTAL_CHARS / MAX_MESSAGE_CHARS));
  });

  it('자르기 전에 가려서 반쪽 번호가 남지 않는다', () => {
    const got = run(thread([{ sender: '서준', content: `${'가'.repeat(MAX_MESSAGE_CHARS - 6)} 010-1234-5678` }]));
    expect(got.messages[0].t).not.toContain('010');
  });
});
