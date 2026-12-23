import type { ClassifiedMessage, Session } from './score-types';
import { median } from './scoreUtil';
import { computeTimeline } from './timeline';

export interface Signals {
  activeCount: number;
  latency: { mineMed: number | null; theirMed: number | null; mineN: number; theirN: number };
  init: { mine: number; theirs: number };
  ghost: { mine: number; theirs: number };
  reaction: { mine: number; theirs: number };
  story: { mine: number; theirs: number };
  share: { mine: number; theirs: number };
  photo: { mine: number; theirs: number };
  textN: { mine: number; theirs: number };
  avgLen: { mine: number; theirs: number };
  dawnFrac: { mine: number; theirs: number };
  qFrac: { mine: number; theirs: number };
  timelinePoints: number[];
  timelineBucket: 'day' | 'week' | 'month' | null;
}

const isText = (c: ClassifiedMessage) => c.kind === 'text' && typeof c.msg.content === 'string';

export function computeSignals(classified: ClassifiedMessage[], sessions: Session[], me: string): Signals {
  const mineMsgs = classified.filter((c) => c.msg.sender === me);
  const theirMsgs = classified.filter((c) => c.msg.sender !== me);
  const activeCount = classified.filter((c) => c.isActive).length;

  const myLat: number[] = [];
  const theirLat: number[] = [];
  for (const s of sessions) {
    const active = s.messages.filter((c) => c.isActive);
    for (let i = 1; i < active.length; i++) {
      if (active[i - 1].msg.sender !== active[i].msg.sender) {
        const lat = (active[i].msg.timestampMs - active[i - 1].msg.timestampMs) / 60000;
        if (active[i].msg.sender === me) myLat.push(lat);
        else theirLat.push(lat);
      }
    }
  }

  let initMine = 0, initTheirs = 0, ghostMine = 0, ghostTheirs = 0;
  for (const s of sessions) {
    if (s.initiator === me) initMine++;
    else if (s.initiator != null) initTheirs++;
    const active = s.messages.filter((c) => c.isActive);
    if (active.length === 0) continue;
    if (active[active.length - 1].msg.sender === me) ghostMine++;
    else ghostTheirs++;
  }

  let reactMine = 0, reactTheirs = 0;
  for (const c of classified) {
    for (const r of c.msg.reactions) {
      if (r.actor === me) reactMine++;
      else reactTheirs++;
    }
  }

  const cnt = (arr: ClassifiedMessage[], pred: (c: ClassifiedMessage) => boolean) => arr.filter(pred).length;
  const isStory = (c: ClassifiedMessage) => c.kind === 'story_reply' || c.kind === 'story_mention';
  const isShare = (c: ClassifiedMessage) => c.kind === 'post_share' || c.kind === 'reel_share';
  const textOf = (arr: ClassifiedMessage[]) => arr.filter(isText);
  const avgLen = (arr: ClassifiedMessage[]) => {
    const t = textOf(arr);
    return t.length === 0 ? 0 : t.reduce((sum, c) => sum + (c.msg.content as string).length, 0) / t.length;
  };
  const dawnFrac = (arr: ClassifiedMessage[]) => {
    if (arr.length === 0) return 0;
    return arr.filter((c) => { const h = new Date(c.msg.timestampMs).getHours(); return h >= 0 && h < 4; }).length / arr.length;
  };
  const qFrac = (arr: ClassifiedMessage[]) => {
    const t = textOf(arr);
    return t.length === 0 ? 0 : t.filter((c) => (c.msg.content as string).includes('?')).length / t.length;
  };

  const { points, bucket } = computeTimeline(sessions, me);

  return {
    activeCount,
    latency: { mineMed: median(myLat), theirMed: median(theirLat), mineN: myLat.length, theirN: theirLat.length },
    init: { mine: initMine, theirs: initTheirs },
    ghost: { mine: ghostMine, theirs: ghostTheirs },
    reaction: { mine: reactMine, theirs: reactTheirs },
    story: { mine: cnt(mineMsgs, isStory), theirs: cnt(theirMsgs, isStory) },
    share: { mine: cnt(mineMsgs, isShare), theirs: cnt(theirMsgs, isShare) },
    photo: { mine: cnt(mineMsgs, (c) => c.msg.hasPhoto), theirs: cnt(theirMsgs, (c) => c.msg.hasPhoto) },
    textN: { mine: textOf(mineMsgs).length, theirs: textOf(theirMsgs).length },
    avgLen: { mine: avgLen(mineMsgs), theirs: avgLen(theirMsgs) },
    dawnFrac: { mine: dawnFrac(mineMsgs), theirs: dawnFrac(theirMsgs) },
    qFrac: { mine: qFrac(mineMsgs), theirs: qFrac(theirMsgs) },
    timelinePoints: points,
    timelineBucket: bucket,
  };
}
