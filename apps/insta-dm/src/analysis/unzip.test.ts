import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { unzipThreads, UNZIP_LIMITS } from './unzip';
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

  const inbox = 'your_instagram_activity/messages/inbox';
  const padded = (bytes: number) => JSON.stringify({ messages: [], pad: 'a'.repeat(bytes) });
  async function deflated(files: Record<string, string>): Promise<Uint8Array> {
    const zip = new JSZip();
    for (const [path, content] of Object.entries(files)) zip.file(path, content);
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  it('메시지 JSON 하나나 전체를 푼 크기가 한도를 넘으면 too_large_unzipped', async () => {
    const one = await deflated({ [`${inbox}/a_1/message_1.json`]: padded(2000) });
    const two = await deflated({ [`${inbox}/a_1/message_1.json`]: padded(600), [`${inbox}/b_2/message_1.json`]: padded(600) });
    const reason = { reason: 'too_large_unzipped' };
    await expect(unzipThreads(one, { ...UNZIP_LIMITS, fileBytes: 1000 })).rejects.toMatchObject(reason);
    await expect(unzipThreads(two, { ...UNZIP_LIMITS, totalBytes: 1000 })).rejects.toMatchObject(reason);
    await expect(unzipThreads(two, { ...UNZIP_LIMITS, fileBytes: 1000 })).resolves.toHaveLength(2);
  });

  it('zip에 적힌 크기를 속여도 실제로 푼 크기로 막는다', async () => {
    const buf = await deflated({ [`${inbox}/a_1/message_1.json`]: padded(100_000) });
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    for (let i = 0; i + 30 < buf.length; i++) {
      const signature = view.getUint32(i, true);
      if (signature === 0x04034b50) view.setUint32(i + 22, 10, true);
      if (signature === 0x02014b50) view.setUint32(i + 24, 10, true);
    }
    await expect(unzipThreads(buf, { ...UNZIP_LIMITS, fileBytes: 1000 })).rejects.toMatchObject({
      reason: 'too_large_unzipped',
    });
  });

  it('항목 수가 한도를 넘으면 too_many_files', async () => {
    const buf = await deflated({ a: '', b: '', c: '' });
    await expect(unzipThreads(buf, { ...UNZIP_LIMITS, entries: 2 })).rejects.toMatchObject({ reason: 'too_many_files' });
  });

  it('사진·영상은 풀지 않는다 (압축 데이터가 깨져 있어도 영향 없음)', async () => {
    const buf = await deflated({
      [`${inbox}/a_1/photos/1.jpg`]: 'x'.repeat(10_000),
      [`${inbox}/a_1/message_1.json`]: '{"messages":[]}',
    });
    // 첫 항목(사진)의 압축 데이터를 망가뜨린다. 풀었다면 실패한다.
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const firstFile = [...Array(buf.length - 30).keys()].find(
      (i) => view.getUint32(i, true) === 0x04034b50 && view.getUint16(i + 8, true) === 8
    )!;
    const start = firstFile + 30 + view.getUint16(firstFile + 26, true) + view.getUint16(firstFile + 28, true);
    buf.fill(0xff, start, start + view.getUint32(firstFile + 18, true));
    await expect((await JSZip.loadAsync(buf)).file(`${inbox}/a_1/photos/1.jpg`)!.async('uint8array')).rejects.toThrow();
    await expect(unzipThreads(buf)).resolves.toHaveLength(1);
  });
});
