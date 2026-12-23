import type { RawScore } from './score-types';

export type RelationshipMode = 'romance' | 'friend';
export type RelationshipStage = 'crush' | 'couple';

export interface Verdict {
  conclusion: string;
  evidence: string[];
  action: string;
}

/** 양측 비교 지표(표시용 문자열). */
export interface DetailMetric {
  key: string;
  label: string;
  mine: string;
  theirs: string;
}

/** 단일 값 팩트. */
export interface FactHighlight {
  key: string;
  label: string;
  value: string;
}

export type RepKind = 'firstContact' | 'fastReply' | 'heart' | 'affection' | 'longMessage';

/** 대표 메시지(증거 인용). */
export interface RepQuote {
  key: string; // 어떤 지표/순간의 근거인지
  kind: RepKind; // 안정 id — insight.repKey 링크용
  label: string; // 예: "답장 없이 끝난 대화"
  sender: string; // 발신자 표시명
  timeLabel: string; // 예: "새벽 2시"
  text: string; // 원문 (기기 내 렌더 전용)
}

export interface Insight {
  key: string;
  headline: string;
  teaser: string;
  evidence: string;
  lean: 'me' | 'them' | 'even';
  metricRefs?: string[];
  repKey?: string;
  rank: number;
}

export interface Survey {
  period?: string;
  otherChannel?: string;
  offline?: string;
}

export interface AnalysisContext {
  partnerName?: string;
  survey?: Survey;
  mode?: RelationshipMode;
  stage?: RelationshipStage;
}

export interface AnalysisReport {
  score: RawScore;
  metrics: DetailMetric[];
  facts: FactHighlight[];
  timeline: number[]; // 버킷별 '내가 먼저 연락' 비율(0~100)
  timelineBucket: 'day' | 'week' | 'month' | null;
  representatives: RepQuote[];
  temperature: number; // 0~100 관계 강도
  insights: Insight[]; // 판정 문장(rank 오름차순). 트리거 없으면 []
  caveats: string[]; // 설문 기반 단서(무료·유료 상단). 없으면 []
  verdict: Verdict; // 종합 결론 + 증거 + 액션
}
