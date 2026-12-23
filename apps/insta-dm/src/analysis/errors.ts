/**
 * 업로드/파싱 실패 사유. 화면이 이 값으로 계측(upload_fail reason)과
 * 사용자 안내 문구를 분기한다. 지금까지 'parse_error' 하나로 뭉쳐 있던 걸 세분화.
 */
export type IngestFailReason =
  | 'not_a_zip' // zip 자체를 못 엶 (손상·비zip·잘못된 파일)
  | 'too_many_files' // zip 안의 항목 수가 한도를 넘음
  | 'too_large_unzipped' // 메시지 JSON을 푼 크기가 한도를 넘음
  | 'html_export' // zip은 열리나 message_1.html만 있음 = JSON 아닌 HTML로 내보냄
  | 'no_messages' // 메시지 파일이 없음 ('메시지' 미체크 / 빈 받은편지함 / 경로 변형)
  | 'json_parse' // 매칭된 message_1.json이 깨진 JSON
  | 'no_partners'; // 파싱은 됐으나 1:1 대화가 하나도 없음 (그룹 DM만 등)

/** ingest 파이프라인의 알려진 실패. reason으로 계측·안내를 분기한다. */
export class IngestError extends Error {
  constructor(public readonly reason: IngestFailReason) {
    super(reason);
    this.name = 'IngestError';
  }
}
