import type { IngestResult, Thread } from './types';
import { unzipThreads } from './unzip';
import { parseThread } from './parse';
import { identifyMe, rankPartners } from './partners';
import { IngestError } from './errors';

/** zip 바이트 → 분석 입력(나·상대랭킹·스레드맵). 전량 클라이언트 사이드. */
export async function ingest(data: ArrayBuffer | Uint8Array): Promise<IngestResult> {
  const raws = await unzipThreads(data);
  const threads = raws.map(parseThread);
  const me = identifyMe(threads);
  const partners = rankPartners(threads, me);
  // 1:1 대화가 하나도 없으면(그룹 DM만 등) 진행 불가 — 빈 결과를 성공인 척 넘기지 않고 명시적 실패.
  if (partners.length === 0) throw new IngestError('no_partners');
  const byFolder: Record<string, Thread> = {};
  for (const t of threads) byFolder[t.folder] = t;
  return { me, partners, threads: byFolder };
}
