import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { ingest } from './ingest';
import { IngestError } from './errors';

const mojibake = (s: string) => String.fromCharCode(...new TextEncoder().encode(s));

async function makeZip(folders: Record<string, unknown>): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const [folder, data] of Object.entries(folders)) {
    zip.file(
      `your_instagram_activity/messages/inbox/${folder}/message_1.json`,
      JSON.stringify(data)
    );
  }
  return zip.generateAsync({ type: 'uint8array' });
}

describe('ingest', () => {
  it('end-to-end: 압축해제→파싱→나 판별→랭킹', async () => {
    const msg = (sender: string, ts: number) => ({
      sender_name: mojibake(sender),
      timestamp_ms: ts,
    });
    const buf = await makeZip({
      saebom_1: {
        title: mojibake('이새봄'),
        participants: [{ name: mojibake('박하늘') }, { name: mojibake('이새봄') }],
        messages: [msg('박하늘', 1), msg('이새봄', 2), msg('박하늘', 3)],
      },
      chulsoo_2: {
        title: mojibake('철수'),
        participants: [{ name: mojibake('박하늘') }, { name: mojibake('철수') }],
        messages: [msg('철수', 1)],
      },
    });

    const result = await ingest(buf);

    expect(result.me).toBe('박하늘'.normalize('NFC')); // 2 스레드 모두 등장
    expect(result.partners[0].id).toBe('saebom_1'); // 메시지 많은 순
    expect(result.partners[0].name).toBe('이새봄'.normalize('NFC'));
    expect(result.partners[0].myCount).toBe(2);
    expect(result.threads['saebom_1'].messages).toHaveLength(3);
  });

  it('1:1 대화가 없으면(그룹 DM만) IngestError(no_partners)', async () => {
    const buf = await makeZip({
      group_1: {
        title: mojibake('단톡방'),
        participants: [
          { name: mojibake('박하늘') },
          { name: mojibake('철수') },
          { name: mojibake('영희') },
        ],
        messages: [{ sender_name: mojibake('철수'), timestamp_ms: 1 }],
      },
    });
    await expect(ingest(buf)).rejects.toMatchObject({ reason: 'no_partners' });
    await expect(ingest(buf)).rejects.toBeInstanceOf(IngestError);
  });

  it('대화가 하나뿐이고 상대만 말을 걸었어도 "나"는 대화 제목이 아닌 쪽', async () => {
    const buf = await makeZip({
      a_1: {
        title: mojibake('이새봄'),
        participants: [{ name: mojibake('이새봄') }, { name: mojibake('박하늘') }],
        messages: [{ sender_name: mojibake('이새봄'), timestamp_ms: 1 }],
      },
    });
    const result = await ingest(buf);
    expect(result.me).toBe('박하늘');
    expect(result.partners[0].name).toBe('이새봄');
  });
});
