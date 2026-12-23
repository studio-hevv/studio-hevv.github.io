import type { Session, Ratio } from './score-types';
import { EFFORT_WEIGHTS } from './score-types';
import { toRatio, median } from './scoreUtil';

interface Metric {
  key: 'initiation' | 'replySpeed' | 'volume';
  mineFrac: number | null; // 내 비중 분수. null이면 정의 안 됨(가중 재정규화 대상)
  weight: number;
}

/** 노력축(표면 저울): 먼저연락·답장속도·빈도의 가중 평균. */
export function computeEffort(
  sessions: Session[],
  me: string
): { surface: Ratio; breakdown: { initiation: Ratio; replySpeed: Ratio; volume: Ratio } } {
  // 먼저 연락
  let initMine = 0;
  let initOther = 0;
  for (const s of sessions) {
    if (s.initiator === null) continue;
    if (s.initiator === me) initMine++;
    else initOther++;
  }
  const initFrac = initMine + initOther === 0 ? null : initMine / (initMine + initOther);

  // 답장 속도 + 빈도 (능동 메시지 기준)
  const myLatencies: number[] = [];
  const otherLatencies: number[] = [];
  let volMine = 0;
  let volOther = 0;
  for (const s of sessions) {
    const active = s.messages.filter((c) => c.isActive);
    for (let i = 0; i < active.length; i++) {
      const cur = active[i];
      if (cur.msg.sender === me) volMine++;
      else volOther++;
      if (i > 0) {
        const prev = active[i - 1];
        if (prev.msg.sender !== cur.msg.sender) {
          const lat = cur.msg.timestampMs - prev.msg.timestampMs;
          if (cur.msg.sender === me) myLatencies.push(lat);
          else otherLatencies.push(lat);
        }
      }
    }
  }
  const volFrac = volMine + volOther === 0 ? null : volMine / (volMine + volOther);

  const medMine = median(myLatencies);
  const medOther = median(otherLatencies);
  let speedFrac: number | null;
  if (medMine === null && medOther === null) speedFrac = null;
  else if (medMine === null) speedFrac = 0; // 나는 답장 안 함
  else if (medOther === null) speedFrac = 1; // 상대는 답장 안 함
  else if (medMine + medOther === 0) speedFrac = 0.5; // 양쪽 다 즉답(중앙값 0) → 0/0 방어, 중립
  else speedFrac = medOther / (medMine + medOther); // 빠를수록(낮을수록) 내 비중↑

  const metrics: Metric[] = [
    { key: 'initiation', mineFrac: initFrac, weight: EFFORT_WEIGHTS.initiation },
    { key: 'replySpeed', mineFrac: speedFrac, weight: EFFORT_WEIGHTS.replySpeed },
    { key: 'volume', mineFrac: volFrac, weight: EFFORT_WEIGHTS.volume },
  ];

  const defined = metrics.filter((m) => m.mineFrac !== null);
  const totalW = defined.reduce((s, m) => s + m.weight, 0);
  const surfaceFrac =
    totalW === 0 ? 0.5 : defined.reduce((s, m) => s + (m.weight / totalW) * (m.mineFrac as number), 0);

  const ratioOf = (f: number | null): Ratio => toRatio(f ?? 0.5);
  return {
    surface: toRatio(surfaceFrac),
    breakdown: {
      initiation: ratioOf(initFrac),
      replySpeed: ratioOf(speedFrac),
      volume: ratioOf(volFrac),
    },
  };
}
