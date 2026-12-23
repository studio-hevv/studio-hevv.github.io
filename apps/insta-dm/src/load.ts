import { ingest } from './analysis/ingest';
import { IngestError } from './analysis/errors';
import type { IngestResult } from './analysis/types';
import type { UploadFailReason } from './analytics';

/** 브라우저가 통째로 메모리에 올릴 수 있는 한도를 넘는 파일은 읽기 전에 거른다. */
export const MAX_ZIP_BYTES = 1024 * 1024 * 1024;

export type LoadResult = { ok: true; data: IngestResult } | { ok: false; reason: UploadFailReason };

export async function loadExport(file: Pick<Blob, 'size' | 'arrayBuffer'>): Promise<LoadResult> {
  if (file.size > MAX_ZIP_BYTES) return { ok: false, reason: 'too_large' };
  try {
    return { ok: true, data: await ingest(await file.arrayBuffer()) };
  } catch (error) {
    // 오류 객체에는 파일 내용이 섞일 수 있어 로그로 남기지 않는다.
    return { ok: false, reason: error instanceof IngestError ? error.reason : 'unknown' };
  }
}

export const FAIL_MESSAGES: Record<UploadFailReason, string> = {
  not_a_zip: 'ZIP 파일을 열지 못했어요. 인스타그램에서 받은 .zip 파일을 압축을 풀지 말고 그대로 올려 주세요.',
  too_many_files: '파일 안의 항목이 너무 많아요. 내보낼 때 ‘메시지’만 선택하고 기간을 줄여서 다시 받아 주세요.',
  too_large_unzipped: '대화 데이터를 풀면 너무 커서 이 브라우저에서 읽을 수 없어요. 내보낼 때 기간을 줄여서 다시 받아 주세요.',
  html_export: 'HTML 형식으로 내보낸 파일이에요. 내보낼 때 형식을 ‘JSON’으로 바꿔서 다시 받아 주세요.',
  no_messages: '파일 안에 DM이 없어요. 내보낼 때 ‘메시지’를 선택하고 형식은 ‘JSON’으로 해 주세요.',
  json_parse: '파일 안의 대화 데이터가 손상됐어요. 내보내기를 다시 받아 주세요.',
  no_partners: '1:1 대화를 찾지 못했어요. 단체방만 있는 파일은 분석할 수 없어요.',
  too_large: '파일이 1GB를 넘어요. 내보낼 때 ‘메시지’만 선택하고 기간을 줄여서 다시 받아 주세요.',
  unknown: '파일을 읽지 못했어요. 인스타그램에서 받은 JSON 형식 ZIP인지 확인해 주세요.',
};
