import JSZip from 'jszip';
import type { RawThread } from './types';
import { IngestError } from './errors';

// 대화가 길면 인스타가 message_1.json, message_2.json …로 나눠 담는다. 모두 읽어 한 대화로 합친다.
const MSG_PATH = /messages\/inbox\/([^/]+)\/message_\d+\.json$/;
// HTML로 내보낸 경우 message_1.html이 있음. JSON 미체크(HTML 선택)를 콕 집어 안내하려 감지.
const HTML_MSG_PATH = /messages\/inbox\/[^/]+\/message_\d+\.html$/i;

/**
 * 탭이 메모리 부족으로 죽지 않게 두는 한도. 인스타는 대화를 1만 개씩 나눠 담아 파일 하나가
 * 보통 수 MB다. 사진·영상은 풀지 않으므로 크기 한도는 메시지 JSON에만 적용한다.
 */
export interface UnzipLimits {
  entries: number; // zip 안의 전체 항목 수
  fileBytes: number; // 메시지 JSON 하나를 푼 크기
  totalBytes: number; // 메시지 JSON 전체를 푼 크기
}
export const UNZIP_LIMITS: UnzipLimits = {
  entries: 200_000,
  fileBytes: 50 * 1024 * 1024,
  totalBytes: 300 * 1024 * 1024,
};

/** 중앙 디렉터리 항목 수. JSZip이 항목마다 객체를 만들기 전에 센다(끝 레코드의 개수는 믿지 않는다). */
function countEntries(bytes: Uint8Array, stopAfter: number): number {
  let count = 0;
  for (let i = bytes.indexOf(0x50); i !== -1 && count <= stopAfter; i = bytes.indexOf(0x50, i + 1)) {
    if (bytes[i + 1] === 0x4b && bytes[i + 2] === 0x01 && bytes[i + 3] === 0x02) count++;
  }
  return count;
}

/**
 * 조금씩 풀면서 실제 크기를 센다. zip에 적힌 크기는 틀릴 수 있어, 한도를 넘는 순간 멈춘다.
 */
function inflate(entry: JSZip.JSZipObject, maxBytes: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const stream = (entry as unknown as { internalStream(type: 'uint8array'): InflateStream }).internalStream(
      'uint8array'
    );
    const chunks: Uint8Array[] = [];
    let size = 0;
    stream
      .on('data', (chunk: Uint8Array) => {
        size += chunk.length;
        if (size > maxBytes) {
          stream.pause();
          chunks.length = 0;
          reject(new IngestError('too_large_unzipped'));
        } else chunks.push(chunk);
      })
      .on('error', reject)
      .on('end', () => {
        const out = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) {
          out.set(chunk, offset);
          offset += chunk.length;
        }
        resolve(out);
      })
      .resume();
  });
}

interface InflateStream {
  on(event: 'data', fn: (chunk: Uint8Array) => void): InflateStream;
  on(event: 'error', fn: (error: Error) => void): InflateStream;
  on(event: 'end', fn: () => void): InflateStream;
  resume(): InflateStream;
  pause(): InflateStream;
}

/**
 * zip 바이트 → inbox 대화별 원본 JSON. 전량 클라이언트 사이드(서버 전송 0).
 * 실패는 IngestError(reason)로 던져 화면이 계측·안내를 분기한다.
 */
export async function unzipThreads(
  data: ArrayBuffer | Uint8Array,
  limits: UnzipLimits = UNZIP_LIMITS
): Promise<RawThread[]> {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (countEntries(bytes, limits.entries) > limits.entries) throw new IngestError('too_many_files');
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    // zip 자체를 못 엶: 손상·비zip·엉뚱한 파일
    throw new IngestError('not_a_zip');
  }

  const byFolder = new Map<string, any>();
  let sawHtml = false;
  let totalBytes = 0;
  for (const entry of Object.values(zip.files)) {
    if (entry.dir) continue;
    if (HTML_MSG_PATH.test(entry.name)) sawHtml = true;
    const m = entry.name.match(MSG_PATH);
    if (!m) continue;
    let parsed: any;
    try {
      const json = await inflate(entry, Math.min(limits.fileBytes, limits.totalBytes - totalBytes));
      totalBytes += json.length;
      parsed = JSON.parse(new TextDecoder().decode(json)); // UTF-8
    } catch (error) {
      throw error instanceof IngestError ? error : new IngestError('json_parse');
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
