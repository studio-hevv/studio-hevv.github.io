import type { Signals } from './signals';
import type { RawScore } from './score-types';
import type { Insight, AnalysisContext, RelationshipMode } from './report-types';
import { OLD_PERIODS } from './survey';

type InsightSeed = Omit<Insight, 'rank'> & { strength: number; categoryBase: number };

function partnerLabel(ctx?: AnalysisContext): string {
  const n = ctx?.partnerName?.trim();
  // 폴백은 '상대방'(받침 ㅇ). '상대'(모음종성)면 하드코딩된 조사(으로/은/이)가 어긋남.
  // '…님'도 받침 ㅁ → 두 경우 모두 받침 있음 → 조사 고정 안전.
  return n ? `${n}님` : '상대방';
}

function tryFirstContactShift(s: Signals): InsightSeed | null {
  const pts = s.timelinePoints;
  if (pts.length < 3) return null;
  const third = Math.max(1, Math.floor(pts.length / 3));
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const early = Math.round(avg(pts.slice(0, third)));
  const recent = Math.round(avg(pts.slice(-third)));
  const delta = recent - early;
  if (Math.abs(delta) < 20) return null;
  const meWard = delta > 0;
  return {
    key: 'firstContactShift',
    headline: meWard
      ? '요즘 들어 먼저 연락하는 쪽이 당신으로 확 기울었어요'
      : `요즘 들어 먼저 연락하는 쪽이 __P__으로 확 기울었어요`,
    teaser: '요즘 먼저 연락하는 쪽은…',
    evidence: `내가 먼저 연락한 비율: 처음 ${early}% → 요즘 ${recent}%`,
    lean: meWard ? 'me' : 'them',
    metricRefs: ['initiation'],
    strength: Math.min(Math.abs(delta) / 50, 1),
    categoryBase: 100,
  };
}

function tryGhostedGap(s: Signals): InsightSeed | null {
  const { mine, theirs } = s.ghost;
  const diff = mine - theirs;
  if (Math.abs(diff) < 3 || Math.max(mine, theirs) < 3) return null;
  const mineDom = mine > theirs;
  return {
    key: 'ghostedGap',
    headline: mineDom ? `답장 없이 끝난 당신 메시지가 ${mine}번이에요` : `__P__ 메시지 ${theirs}번은 당신이 답 없이 넘겼어요`,
    teaser: '답장 없이 끝난 메시지…',
    evidence: `당신 ${mine}번 · __P__ ${theirs}번`,
    lean: mineDom ? 'me' : 'them',
    repKey: 'ghosted',
    strength: Math.min(Math.abs(diff) / 8, 1),
    categoryBase: 95,
  };
}

function tryHeartOneSided(s: Signals, mode?: RelationshipMode): InsightSeed | null {
  const { mine, theirs } = s.reaction;
  const max = Math.max(mine, theirs), min = Math.min(mine, theirs);
  if (max < 5) return null;
  if (min !== 0 && max / min < 3) return null;
  const meMore = mine > theirs;
  const rom = mode === 'romance';
  return {
    key: 'heartOneSided',
    headline: rom
      ? (meMore ? `애정 표현은 거의 당신이 해요. __P__은 ${theirs}번뿐이에요` : `애정 표현은 거의 __P__이 해요. 당신은 ${mine}번뿐이에요`)
      : (meMore ? `하트를 누른 건 거의 당신이에요. __P__은 ${theirs}번뿐이에요` : `하트를 누른 건 거의 __P__이에요. 당신은 ${mine}번뿐이에요`),
    teaser: rom ? '애정 표현이 더 많은 쪽은…' : '하트를 거의 안 누른 쪽은…',
    evidence: `당신 ${mine}번 · __P__ ${theirs}번`,
    lean: meMore ? 'me' : 'them',
    repKey: 'heart',
    metricRefs: ['reaction'],
    strength: Math.min((max / (min + 1)) / 5, 1),
    categoryBase: 90,
  };
}

function tryHiddenAffection(_s: Signals, score: RawScore): InsightSeed | null {
  if (score.framing !== 'reversal') return null;
  const { surface, real, shiftMine } = score;
  const meWard = shiftMine > 0;
  return {
    key: 'hiddenAffection',
    headline: meWard
      ? `겉보기엔 __P__이 더 챙기는 것 같지만, 하트·반응까지 보면 사실 당신이에요`
      : `겉보기엔 당신이 더 챙기는 것 같지만, 하트·반응까지 보면 사실 __P__이에요`,
    teaser: '겉보기랑 실제가 다른 반전이 있어요',
    evidence: `행동만 보면 ${surface.mine}:${surface.theirs}, 하트·반응까지 넣으면 ${real.mine}:${real.theirs}`,
    lean: meWard ? 'me' : 'them',
    metricRefs: ['reaction', 'story', 'share'],
    strength: Math.min(Math.abs(shiftMine) / 15, 1),
    categoryBase: 88,
  };
}

function tryReplySpeedGap(s: Signals, _score: RawScore, lowConf: boolean, mode?: RelationshipMode): InsightSeed | null {
  const { mineMed, theirMed, mineN, theirN } = s.latency;
  if (mineMed == null || theirMed == null || mineN < 5 || theirN < 5) return null;
  const fast = Math.min(mineMed, theirMed), slow = Math.max(mineMed, theirMed);
  const need = lowConf ? 2.5 : 2;
  if (fast === 0 || slow / fast < need) return null;
  // 둘 다 1분 미만이면 사실상 즉답 → 속도 차가 무의미하고 "0분 vs 0분"으로 표시돼 자기모순.
  if (slow < 1) return null;
  const lat = (m: number) => (Math.round(m) < 1 ? '1분 이내' : `${Math.round(m)}분`);
  const meFaster = mineMed < theirMed;
  const rm = lat(mineMed), rt = lat(theirMed);
  const rom = mode === 'romance';
  return {
    key: 'replySpeedGap',
    headline: rom
      ? (meFaster ? `설레서 바로 답하는 쪽은 당신이에요. 평균 ${rm}, __P__은 ${rt} 걸려요` : `설레서 바로 답하는 쪽은 __P__이에요. 평균 ${rt}, 당신은 ${rm} 걸려요`)
      : (meFaster ? `당신이 훨씬 빨리 답해요. 평균 ${rm}, __P__은 ${rt} 걸려요` : `__P__이 훨씬 빨리 답해요. 평균 ${rt}, 당신은 ${rm} 걸려요`),
    teaser: rom ? '설레서 바로 답하는 쪽은…' : '답장이 훨씬 빠른 쪽은…',
    evidence: `당신 ${rm} · __P__ ${rt}`,
    lean: meFaster ? 'me' : 'them',
    repKey: 'fastReply',
    metricRefs: ['replySpeed'],
    strength: Math.min((slow / fast) / 4, 1),
    categoryBase: 80,
  };
}

function tryInitiationLopsided(s: Signals, mode?: RelationshipMode): InsightSeed | null {
  const { mine, theirs } = s.init;
  const total = mine + theirs;
  if (total < 8) return null;
  const share = Math.max(mine, theirs) / total;
  if (share < 0.65) return null;
  const meDom = mine >= theirs;
  const p = Math.round(share * 100);
  const rom = mode === 'romance';
  return {
    key: 'initiationLopsided',
    headline: rom
      ? (meDom ? `먼저 마음 여는 쪽은 당신이에요. 대화의 ${p}%를 당신이 시작했어요` : `먼저 마음 여는 쪽은 __P__이에요. 대화의 ${p}%를 __P__이 시작했어요`)
      : (meDom ? `대화의 ${p}%를 당신이 먼저 걸었어요` : `대화의 ${p}%를 __P__이 먼저 걸었어요`),
    teaser: rom ? '먼저 마음 여는 쪽은…' : '대화를 먼저 거는 쪽은…',
    evidence: `당신 ${mine}번 · __P__ ${theirs}번`,
    lean: meDom ? 'me' : 'them',
    repKey: 'firstContact',
    metricRefs: ['initiation', 'convStart'],
    strength: Math.min((share - 0.5) / 0.4, 1),
    categoryBase: 75,
  };
}

function tryVolumeGap(s: Signals): InsightSeed | null {
  if (s.textN.mine < 10 || s.textN.theirs < 10) return null;
  const mineLen = Math.round(s.avgLen.mine), theirLen = Math.round(s.avgLen.theirs);
  const longer = Math.max(mineLen, theirLen), shorter = Math.min(mineLen, theirLen);
  if (shorter === 0 || longer / shorter < 1.6) return null;
  const meLonger = mineLen >= theirLen;
  return {
    key: 'volumeGap',
    headline: meLonger ? `당신 메시지가 평균 ${mineLen}자로 훨씬 길어요 (__P__ ${theirLen}자)` : `__P__ 메시지가 평균 ${theirLen}자로 훨씬 길어요 (당신 ${mineLen}자)`,
    teaser: '메시지가 훨씬 긴 쪽은…',
    evidence: `당신 ${mineLen}자 · __P__ ${theirLen}자`,
    lean: meLonger ? 'me' : 'them',
    metricRefs: ['msgLength'],
    strength: Math.min((longer / shorter - 1) / 1.5, 1),
    categoryBase: 60,
  };
}

function tryOvertSignals(s: Signals): InsightSeed | null {
  const mineC = s.story.mine + s.share.mine;
  const theirsC = s.story.theirs + s.share.theirs;
  const max = Math.max(mineC, theirsC), min = Math.min(mineC, theirsC);
  if (max < 3) return null;
  if (min !== 0 && max / min < 2) return null;
  const meMore = mineC >= theirsC;
  return {
    key: 'overtSignals',
    headline: meMore ? `당신이 __P__ 스토리·게시물에 ${mineC}번 반응했어요` : `__P__이 당신 스토리·게시물에 ${theirsC}번 반응했어요`,
    teaser: '스토리·게시물에 더 반응하는 쪽은…',
    evidence: `당신 ${mineC}번 · __P__ ${theirsC}번`,
    lean: meMore ? 'me' : 'them',
    metricRefs: ['story', 'share'],
    strength: Math.min((max / (min + 1)) / 4, 1),
    categoryBase: 55,
  };
}

function tryCuriosity(s: Signals, mode?: RelationshipMode): InsightSeed | null {
  if (s.textN.mine < 10 || s.textN.theirs < 10) return null;
  const m = s.qFrac.mine, t = s.qFrac.theirs;
  const hi = Math.max(m, t), lo = Math.min(m, t);
  if (hi < 0.20) return null;
  if (lo === 0 ? false : hi / lo < 1.5) return null;
  const meMore = m >= t;
  const rom = mode === 'romance';
  return {
    key: 'curiosity',
    headline: rom
      ? (meMore ? '당신이 더 많이 궁금해해요. __P__한테 빠져 있다는 신호예요' : '__P__이 더 많이 궁금해해요. 당신한테 빠져 있다는 신호예요')
      : (meMore ? '당신이 질문을 훨씬 많이 던져요. 더 알고 싶다는 신호예요' : '__P__이 질문을 훨씬 많이 던져요. 더 알고 싶다는 신호예요'),
    teaser: rom ? '더 궁금해하고 빠져 있는 쪽은…' : '질문을 더 많이 던지는 쪽은…',
    evidence: `물음표 비율 당신 ${Math.round(m * 100)}% · __P__ ${Math.round(t * 100)}%`,
    lean: meMore ? 'me' : 'them',
    metricRefs: ['question'],
    strength: Math.min((hi / (lo || 0.01) - 1) / 1, 1),
    categoryBase: 50,
  };
}

function tryDawnIntimacy(s: Signals): InsightSeed | null {
  const m = s.dawnFrac.mine, t = s.dawnFrac.theirs;
  const maxD = Math.max(m, t);
  if (maxD < 0.15) return null;
  let headline = '새벽 시간에도 대화가 이어졌어요';
  if (Math.abs(m - t) >= 0.10) headline += m > t ? '. 주로 당신이 먼저 보냈고요' : '. 주로 __P__이 먼저 보냈고요';
  return {
    key: 'dawnIntimacy',
    headline,
    teaser: '새벽까지 이어진 대화…',
    evidence: `새벽(0~4시) 메시지 비율 당신 ${Math.round(m * 100)}% · __P__ ${Math.round(t * 100)}%`,
    lean: 'even',
    metricRefs: ['dawn'],
    strength: Math.min(maxD / 0.3, 1),
    categoryBase: 40,
  };
}

function tryPhotoSharing(s: Signals): InsightSeed | null {
  const { mine, theirs } = s.photo;
  const max = Math.max(mine, theirs), min = Math.min(mine, theirs);
  if (max < 5) return null;
  if (min !== 0 && max / min < 2) return null;
  const meMore = mine >= theirs;
  return {
    key: 'photoSharing',
    headline: meMore
      ? `사진을 더 자주 보내는 건 당신이에요 (${mine}번)`
      : `사진을 더 자주 보내는 건 __P__이에요 (${theirs}번)`,
    teaser: '사진을 더 자주 보내는 쪽은…',
    evidence: `당신 ${mine}번 · __P__ ${theirs}번`,
    lean: meMore ? 'me' : 'them',
    metricRefs: ['photo'],
    strength: Math.min((max / (min + 1)) / 4, 1),
    categoryBase: 70,
  };
}

const BUILDERS: Array<(s: Signals, score: RawScore, lowConf: boolean, mode: RelationshipMode | undefined) => InsightSeed | null> = [
  (s, _sc, _l, _mode) => tryFirstContactShift(s),
  (s, _sc, _l, _mode) => tryGhostedGap(s),
  (s, _sc, _l, mode) => tryHeartOneSided(s, mode),
  (s, score, _l, _mode) => tryHiddenAffection(s, score),
  (s, score, low, mode) => tryReplySpeedGap(s, score, low, mode),
  (s, _sc, _l, mode) => tryInitiationLopsided(s, mode),
  (s, _sc, _l, _mode) => tryVolumeGap(s),
  (s, _sc, _l, _mode) => tryOvertSignals(s),
  (s, _sc, _l, mode) => tryCuriosity(s, mode),
  (s, _sc, _l, _mode) => tryDawnIntimacy(s),
  (s, _sc, _l, _mode) => tryPhotoSharing(s),
];

export function computeInsights(s: Signals, score: RawScore, ctx?: AnalysisContext): Insight[] {
  if (s.activeCount < 20) return [];
  const P = partnerLabel(ctx);
  const lowConf = score.confidence === 'low';
  const oldRel = OLD_PERIODS.includes(ctx?.survey?.period ?? '');
  const mode = ctx?.mode;

  const seeds = BUILDERS.map((b) => b(s, score, lowConf, mode)).filter((x): x is InsightSeed => x != null);

  // 랭킹: categoryBase(아하 정도)가 지배 → strength는 같은 base 내 tie-break만.
  // 이렇게 해야 저-tier가 strength로 상위 아하 카드를 앞지르는 tier-jump가 안 생김
  // (예: 추상적인 hiddenAffection이 구체적인 heartOneSided를 밀어내는 사고 방지).
  const ROMANCE_BOOST: Record<string, number> = {
    dawnIntimacy: 45, heartOneSided: 12, overtSignals: 25, curiosity: 20, photoSharing: 25,
  };
  const FRIEND_BOOST: Record<string, number> = {
    initiationLopsided: 15, replySpeedGap: 10, volumeGap: 15,
  };
  const ranked = seeds.map((seed) => {
    let base = seed.categoryBase;
    if (oldRel && (seed.key === 'firstContactShift' || seed.key === 'ghostedGap')) base -= 20;
    if (mode === 'romance') base += ROMANCE_BOOST[seed.key] ?? 0;
    else if (mode === 'friend') base += FRIEND_BOOST[seed.key] ?? 0;
    return { seed, base };
  });
  ranked.sort((a, b) => b.base - a.base || b.seed.strength - a.seed.strength);

  return ranked.map(({ seed }, i) => {
    const fill = (str: string) => str.split('__P__').join(P);
    return {
      key: seed.key,
      headline: fill(seed.headline),
      teaser: fill(seed.teaser),
      evidence: fill(seed.evidence),
      lean: seed.lean,
      metricRefs: seed.metricRefs,
      repKey: seed.repKey,
      rank: i,
    };
  });
}
