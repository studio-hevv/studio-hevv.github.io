import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { loadExport, MAX_ZIP_BYTES } from './load';

async function zipBlob(files: Record<string, string>): Promise<Blob> {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  return new Blob([(await zip.generateAsync({ type: 'arraybuffer' })) as ArrayBuffer]);
}

describe('loadExport', () => {
  it('실패 사유를 코드로 돌려준다', async () => {
    const html = await zipBlob({ 'your_instagram_activity/messages/inbox/a_1/message_1.html': '<p></p>' });
    const none = await zipBlob({ 'personal_information/profile.json': '{}' });
    expect(await loadExport(new Blob(['not a zip']))).toEqual({ ok: false, reason: 'not_a_zip' });
    expect(await loadExport(html)).toEqual({ ok: false, reason: 'html_export' });
    expect(await loadExport(none)).toEqual({ ok: false, reason: 'no_messages' });
  });

  it('너무 큰 파일은 읽지 않는다', async () => {
    const huge = { size: MAX_ZIP_BYTES + 1, arrayBuffer: () => Promise.reject(new Error('read')) };
    expect(await loadExport(huge)).toEqual({ ok: false, reason: 'too_large' });
  });
});
