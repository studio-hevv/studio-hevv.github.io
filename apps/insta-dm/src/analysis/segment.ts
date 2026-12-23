import type { ClassifiedMessage, Session } from './score-types';
import { SESSION_GAP_MS } from './score-types';

/** 시간 gap(6h) 기준으로 세션 분절. 개시자 = 세션 내 첫 능동 메시지 발신자. */
export function segmentSessions(classified: ClassifiedMessage[]): Session[] {
  const sessions: Session[] = [];
  let current: Session | null = null;
  let lastTs = 0;

  for (const c of classified) {
    const ts = c.msg.timestampMs;
    if (current === null || ts - lastTs > SESSION_GAP_MS) {
      current = { messages: [], initiator: null };
      sessions.push(current);
    }
    current.messages.push(c);
    if (current.initiator === null && c.isActive) {
      current.initiator = c.msg.sender;
    }
    lastTs = ts;
  }
  return sessions;
}
