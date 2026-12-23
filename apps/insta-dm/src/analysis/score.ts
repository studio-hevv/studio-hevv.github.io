import type { Thread } from './types';
import type { RawScore, Confidence } from './score-types';
import { BLEND_K, BLEND_BETA_MAX } from './score-types';
import { classifyMessage } from './classify';
import { segmentSessions } from './segment';
import { computeEffort } from './effort';
import { computeAffection } from './affection';
import { toRatio } from './scoreUtil';

function confidenceOf(messageCount: number): Confidence {
  if (messageCount < 30) return 'low';
  if (messageCount < 100) return 'med';
  return 'high';
}

/** 한 상대의 Thread → 표면/진짜 저울 등 RawScore. 전량 온디바이스 순수 함수. */
export function scoreThread(thread: Thread, me: string): RawScore {
  const classified = thread.messages.map(classifyMessage);
  const sessions = segmentSessions(classified);

  const { surface, breakdown } = computeEffort(sessions, me);
  const affection = computeAffection(classified, me);

  // 표면 분수(내 비중) 복원
  const surfaceMineFrac = surface.mine / 100;

  // 가산점 분수: 이벤트 없으면 표면과 동일(이동 없음)
  const affTotal = affection.mine + affection.theirs;
  const affMineFrac = affTotal === 0 ? surfaceMineFrac : affection.mine / affTotal;

  // 블렌드: 이벤트 많을수록 영향 커짐
  const beta = Math.min(affection.eventCount / BLEND_K, BLEND_BETA_MAX);
  const realMineFrac = (1 - beta) * surfaceMineFrac + beta * affMineFrac;
  const real = toRatio(realMineFrac);

  const shiftMine = real.mine - surface.mine;
  const framing: RawScore['framing'] = Math.abs(shiftMine) >= 5 ? 'reversal' : 'evidence';

  return {
    surface,
    real,
    shiftMine,
    framing,
    effort: breakdown,
    affection,
    confidence: confidenceOf(thread.messages.length),
  };
}
