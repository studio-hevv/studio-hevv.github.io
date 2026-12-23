import { describe, it, expect } from 'vitest';
import { parseThread } from './parse';
import type { RawThread } from './types';

const mojibake = (s: string) => String.fromCharCode(...new TextEncoder().encode(s));

describe('parseThread', () => {
  it('인코딩 복구, 시간 오름차순 정렬, share/reaction 정규화', () => {
    const raw: RawThread = {
      folder: 'saebom_100000000000001',
      data: {
        title: mojibake('이새봄'),
        participants: [{ name: mojibake('박하늘') }, { name: mojibake('이새봄') }],
        messages: [
          {
            sender_name: mojibake('이새봄'),
            timestamp_ms: 2000,
            content: mojibake('안녕'),
            reactions: [{ reaction: '❤', actor: mojibake('박하늘') }],
          },
          {
            sender_name: mojibake('박하늘'),
            timestamp_ms: 1000,
            share: { link: 'https://instagram.com/stories/x/1', original_content_owner: mojibake('이새봄') },
            photos: [{ uri: 'p.jpg' }],
          },
        ],
      },
    };

    const t = parseThread(raw);

    expect(t.folder).toBe('saebom_100000000000001');
    expect(t.title).toBe('이새봄'.normalize('NFC'));
    expect(t.participants).toEqual(['박하늘'.normalize('NFC'), '이새봄'.normalize('NFC')]);
    // 시간 오름차순
    expect(t.messages.map((m) => m.timestampMs)).toEqual([1000, 2000]);
    // 첫 메시지(share/photo)
    expect(t.messages[0].sender).toBe('박하늘'.normalize('NFC'));
    expect(t.messages[0].hasPhoto).toBe(true);
    expect(t.messages[0].share?.link).toBe('https://instagram.com/stories/x/1');
    expect(t.messages[0].share?.original_content_owner).toBe('이새봄'.normalize('NFC'));
    expect(t.messages[0].content).toBeUndefined();
    // 둘째 메시지(content/reaction)
    expect(t.messages[1].content).toBe('안녕'.normalize('NFC'));
    expect(t.messages[1].reactions).toEqual([{ reaction: '❤', actor: '박하늘'.normalize('NFC') }]);
    expect(t.messages[1].hasPhoto).toBe(false);
  });
});
