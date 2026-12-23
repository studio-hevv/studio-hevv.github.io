import type { NormalizedMessage } from './types';

export type EventKind =
  | 'text'
  | 'media'
  | 'story_reply'
  | 'story_mention'
  | 'post_share'
  | 'reel_share'
  | 'external_share';

export interface ClassifiedMessage {
  msg: NormalizedMessage;
  kind: EventKind;
  /** 능동 대화 메시지인가(노력축 카운트 대상). 자동알림(story_mention)=false. */
  isActive: boolean;
  /** 이 메시지가 발신자에게 주는 애정 가산 가중(0이면 없음). */
  affectionWeight: number;
}

/** 합이 100인 정수 비율. */
export interface Ratio {
  mine: number;
  theirs: number;
}

export interface Session {
  messages: ClassifiedMessage[];
  /** 세션 개시자 = 첫 능동 메시지 발신자. 능동 메시지가 없으면 null. */
  initiator: string | null;
}

export type Confidence = 'low' | 'med' | 'high';

export interface RawScore {
  surface: Ratio; // 표면 저울(기본 투자 신호만)
  real: Ratio; // 진짜 저울(가산점 반영)
  shiftMine: number; // real.mine - surface.mine (정수 포인트)
  framing: 'reversal' | 'evidence';
  effort: {
    initiation: Ratio;
    replySpeed: Ratio;
    volume: Ratio;
  };
  affection: {
    mine: number; // 가중 가산점
    theirs: number;
    eventCount: number; // 가중 전 이벤트 개수(블렌드·confidence용)
  };
  confidence: Confidence;
}

export const SESSION_GAP_MS = 6 * 60 * 60 * 1000; // 6시간
export const EFFORT_WEIGHTS = { initiation: 0.45, replySpeed: 0.3, volume: 0.25 };
export const AFFECTION_WEIGHTS: Record<string, number> = {
  story_reply: 3,
  story_mention: 3,
  post_share: 2,
  reel_share: 2,
  reaction: 1,
};
export const BLEND_K = 20;
export const BLEND_BETA_MAX = 0.5;

// NormalizedMessage를 재노출(모듈 사용 편의)
export type { NormalizedMessage };
