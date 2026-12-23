import type { ClassifiedMessage } from './score-types';
import { AFFECTION_WEIGHTS } from './score-types';

/**
 * 가산점(애정 표현) 집계. 메시지 자체 가중은 발신자에게, 반응(하트)은 actor에게 귀속.
 * eventCount는 가중 전 이벤트 개수(블렌드·confidence용).
 */
export function computeAffection(
  classified: ClassifiedMessage[],
  me: string
): { mine: number; theirs: number; eventCount: number } {
  let mine = 0;
  let theirs = 0;
  let eventCount = 0;

  for (const c of classified) {
    if (c.affectionWeight > 0) {
      eventCount++;
      if (c.msg.sender === me) mine += c.affectionWeight;
      else theirs += c.affectionWeight;
    }
    for (const r of c.msg.reactions) {
      const w = AFFECTION_WEIGHTS.reaction;
      eventCount++;
      if (r.actor === me) mine += w;
      else theirs += w;
    }
  }

  return { mine, theirs, eventCount };
}
