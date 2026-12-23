// 인스타 DM export 원본에서 정규화한 타입들. 전량 클라이언트 사이드.

/** zip에서 꺼낸 대화 폴더 1개의 원본 JSON. */
export interface RawThread {
  folder: string; // 예: "saebom_100000000000001"
  data: unknown; // JSON.parse 결과
}

export interface InstaShare {
  link?: string;
  share_text?: string;
  original_content_owner?: string;
}

export interface InstaReaction {
  reaction: string;
  actor: string; // 복구 + NFC
}

export interface NormalizedMessage {
  sender: string; // 복구 + NFC
  timestampMs: number;
  content?: string; // 복구 + NFC
  share?: InstaShare; // link는 원본 유지, share_text/owner는 복구
  reactions: InstaReaction[];
  hasPhoto: boolean;
}

export interface Thread {
  folder: string;
  title: string; // 복구 + NFC
  participants: string[]; // 복구 + NFC
  messages: NormalizedMessage[]; // timestampMs 오름차순
}

export interface AnalysisPartner {
  id: string; // folder
  name: string; // 상대 표시명(나 아닌 참여자)
  handle: string; // folder 접두 username
  messageCount: number;
  myCount: number;
  theirCount: number;
  analyzable: boolean; // messageCount >= MIN_ANALYZABLE
  lastTs: number; // 마지막 메시지 시각(ms) — "최근 대화" 정렬용
}

export interface IngestResult {
  me: string; // 확정된 "나" (복구 + NFC)
  partners: AnalysisPartner[]; // messageCount 내림차순
  threads: Record<string, Thread>; // folder → Thread (계획 B에서 소비)
}

/** 분석가치 하한 (§13 confidence 하한과 정렬). */
export const MIN_ANALYZABLE = 30;
