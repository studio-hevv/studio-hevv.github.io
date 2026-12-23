import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { unzipThreads } from './unzip';
import { IngestError } from './errors';

/** 임의 경로/내용으로 zip 생성 (에러 케이스용). */
async function makeRawZip(files: Record<string, string>): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  return zip.generateAsync({ type: 'uint8array' });
}

async function makeZip(folders: Record<string, unknown>): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const [folder, data] of Object.entries(folders)) {
    zip.file(
      `your_instagram_activity/messages/inbox/${folder}/message_1.json`,
      JSON.stringify(data)
    );
  }
  // 잡음 파일(무시돼야 함)
  zip.file('your_instagram_activity/messages/secret_conversations.json', '{}');
  return zip.generateAsync({ type: 'uint8array' });
}

describe('unzipThreads', () => {
  it('inbox 대화별 message_1.json만 추출해 folder+data로 반환', async () => {
    const buf = await makeZip({
      saebom_1: { title: 'a', messages: [] },
      chulsoo_2: { title: 'b', messages: [] },
    });
    const threads = await unzipThreads(buf);
    const byFolder = Object.fromEntries(threads.map((t) => [t.folder, t.data]));
    expect(Object.keys(byFolder).sort()).toEqual(['chulsoo_2', 'saebom_1']);
    expect((byFolder['saebom_1'] as any).title).toBe('a');
  });

  it('zip이 아닌 바이트 → IngestError(not_a_zip)', async () => {
    const notZip = new TextEncoder().encode('this is definitely not a zip file');
    await expect(unzipThreads(notZip)).rejects.toMatchObject({ reason: 'not_a_zip' });
    await expect(unzipThreads(notZip)).rejects.toBeInstanceOf(IngestError);
  });

  it('HTML로 내보낸 zip (message_1.html) → IngestError(html_export)', async () => {
    const buf = await makeRawZip({
      'your_instagram_activity/messages/inbox/saebom_1/message_1.html': '<html>대화</html>',
    });
    await expect(unzipThreads(buf)).rejects.toMatchObject({ reason: 'html_export' });
  });

  it('메시지 파일이 없는 zip (다른 섹션만) → IngestError(no_messages)', async () => {
    const buf = await makeRawZip({
      'your_instagram_activity/posts/posts_1.json': '{}',
      'personal_information/profile.json': '{}',
    });
    await expect(unzipThreads(buf)).rejects.toMatchObject({ reason: 'no_messages' });
  });

  it('message_1.json이 깨진 JSON → IngestError(json_parse)', async () => {
    const buf = await makeRawZip({
      'your_instagram_activity/messages/inbox/saebom_1/message_1.json': '{ broken json,,,',
    });
    await expect(unzipThreads(buf)).rejects.toMatchObject({ reason: 'json_parse' });
  });

  it('message_1.json, message_2.json으로 나뉜 대화는 하나로 합친다', async () => {
    const buf = await makeRawZip({
      'your_instagram_activity/messages/inbox/a_1/message_1.json': JSON.stringify({ title: 'a', messages: [{ timestamp_ms: 2 }] }),
      'your_instagram_activity/messages/inbox/a_1/message_2.json': JSON.stringify({ title: 'a', messages: [{ timestamp_ms: 1 }] }),
    });
    const threads = await unzipThreads(buf);
    expect(threads).toHaveLength(1);
    expect((threads[0].data as any).messages).toHaveLength(2);
  });
});
