import JSZip from 'jszip';
import type { RawThread } from './types';
import { IngestError } from './errors';

// 대화가 길면 인스타가 message_1.json, message_2.json …로 나눠 담는다. 모두 읽어 한 대화로 합친다.
const MSG_PATH = /messages\/inbox\/([^/]+)\/message_\d+\.json$/;
// HTML로 내보낸 경우 message_1.html이 있음. JSON 미체크(HTML 선택)를 콕 집어 안내하려 감지.
const HTML_MSG_PATH = /messages\/inbox\/[^/]+\/message_\d+\.html$/i;

/**
 * zip 바이트 → inbox 대화별 원본 JSON. 전량 클라이언트 사이드(서버 전송 0).
 * 실패는 IngestError(reason)로 던져 화면이 계측·안내를 분기한다.
 */
export async function unzipThreads(data: ArrayBuffer | Uint8Array): Promise<RawThread[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    // zip 자체를 못 엶: 손상·비zip·엉뚱한 파일
    throw new IngestError('not_a_zip');
  }

  const byFolder = new Map<string, any>();
  let sawHtml = false;
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    if (HTML_MSG_PATH.test(entry.name)) sawHtml = true;
    const m = entry.name.match(MSG_PATH);
    if (!m) continue;
    let parsed: any;
    try {
      parsed = JSON.parse(await entry.async('string')); // UTF-8
    } catch {
      throw new IngestError('json_parse');
    }
    const prev = byFolder.get(m[1]);
    if (!prev) byFolder.set(m[1], parsed);
    else if (Array.isArray(parsed?.messages)) {
      prev.messages = [...(prev.messages ?? []), ...parsed.messages];
    }
  }
  const out: RawThread[] = [...byFolder].map(([folder, data]) => ({ folder, data }));

  if (out.length === 0) {
    // JSON은 없는데 HTML이 보이면 = HTML로 내보낸 것. 아니면 메시지 미포함/경로 변형.
    throw new IngestError(sawHtml ? 'html_export' : 'no_messages');
  }
  return out;
}
