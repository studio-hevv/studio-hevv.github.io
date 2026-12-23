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

/** 실패 화면의 제목(무슨 일인지)과 한 줄(무엇을 하면 되는지) */
export const FAIL_MESSAGES: Record<UploadFailReason, { title: string; fix: string }> = {
  not_a_zip: { title: 'ZIP을 열 수 없어요', fix: '압축을 풀지 말고 받은 그대로 올려 주세요' },
  too_many_files: { title: '파일이 너무 많아요', fix: '‘메시지’만 골라 기간을 줄여 다시 받아 주세요' },
  too_large_unzipped: { title: '대화가 너무 많아요', fix: '기간을 줄여 다시 받아 주세요' },
  html_export: { title: 'HTML 파일이에요', fix: '형식을 JSON으로 바꿔 다시 받아 주세요' },
  no_messages: { title: 'DM이 없는 파일이에요', fix: '‘메시지’를 골라 JSON으로 다시 받아 주세요' },
  json_parse: { title: '파일이 손상됐어요', fix: '내보내기를 다시 받아 주세요' },
  no_partners: { title: '1:1 대화가 없어요', fix: '단체방만으로는 분석할 수 없어요' },
  too_large: { title: '1GB가 넘는 파일이에요', fix: '‘메시지’만 골라 기간을 줄여 다시 받아 주세요' },
  unknown: { title: '파일을 읽지 못했어요', fix: '인스타에서 받은 JSON 형식 ZIP인지 확인해 주세요' },
};
