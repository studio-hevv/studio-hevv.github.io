import { describe, it, expect } from 'vitest';
import { computeInsights } from './insights';
import type { Signals } from './signals';
import type { RawScore } from './score-types';

// 최소 신호 기반값 — activeCount는 전역 게이트(≥20) 통과용.
function baseSignals(over: Partial<Signals> = {}): Signals {
  return {
    activeCount: 100,
    latency: { mineMed: 10, theirMed: 10, mineN: 20, theirN: 20 },
    init: { mine: 10, theirs: 10 },
    ghost: { mine: 0, theirs: 0 },
    reaction: { mine: 0, theirs: 0 },
    story: { mine: 0, theirs: 0 }, share: { mine: 0, theirs: 0 }, photo: { mine: 0, theirs: 0 },
    textN: { mine: 50, theirs: 50 }, avgLen: { mine: 20, theirs: 20 },
    dawnFrac: { mine: 0, theirs: 0 }, qFrac: { mine: 0.1, theirs: 0.1 },
    timelinePoints: [], timelineBucket: null, ...over,
  };
}
function baseScore(over: Partial<RawScore> = {}): RawScore {
  return {
    surface: { mine: 50, theirs: 50 }, real: { mine: 50, theirs: 50 },
    shiftMine: 0, framing: 'evidence',
    effort: { initiation: { mine: 50, theirs: 50 }, replySpeed: { mine: 50, theirs: 50 }, volume: { mine: 50, theirs: 50 } },
    affection: { mine: 0, theirs: 0, eventCount: 0 }, confidence: 'high', ...over,
  };
}

describe('computeInsights 게이팅/랭킹', () => {
  it('activeCount<20이면 빈 배열', () => {
    expect(computeInsights(baseSignals({ activeCount: 19 }), baseScore())).toEqual([]);
  });

  it('아무 트리거 안 되면 빈 배열', () => {
    expect(computeInsights(baseSignals(), baseScore())).toEqual([]);
  });
});

describe('firstContactShift', () => {
  it('최근⅓ vs 초반⅓ 차 ≥20이면 트리거, teaser는 펀치라인 미포함', () => {
    const s = baseSignals({ timelinePoints: [20, 20, 20, 80, 80, 80] }); // early 20, recent 80
    const [ins] = computeInsights(s, baseScore(), { partnerName: '하늘' });
    expect(ins.key).toBe('firstContactShift');
    expect(ins.lean).toBe('me');
    expect(ins.headline).toContain('당신');
    expect(ins.teaser).toBe('요즘 먼저 연락하는 쪽은…');
    expect(ins.rank).toBe(0);
  });
  it('차 <20이면 침묵', () => {
    const s = baseSignals({ timelinePoints: [40, 45, 50, 55] });
    expect(computeInsights(s, baseScore()).some((i) => i.key === 'firstContactShift')).toBe(false);
  });
  it('상대 이름 없으면 폴백 "상대방"으로 조사가 문법에 맞음', () => {
    const s = baseSignals({ timelinePoints: [80, 80, 80, 20, 20, 20] }); // early 80 → recent 20 = them
    const ins = computeInsights(s, baseScore()).find((i) => i.key === 'firstContactShift')!;
    expect(ins.lean).toBe('them');
    expect(ins.headline).toContain('상대방으로');
    expect(ins.headline).not.toContain('상대으로'); // 어긋난 조사 아님
  });
});

describe('ghostedGap', () => {
  it('읽씹 차 ≥3이면 방향에 맞는 문장', () => {
    const s = baseSignals({ ghost: { mine: 5, theirs: 1 } });
    const ins = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'ghostedGap')!;
    expect(ins.lean).toBe('me');
    expect(ins.headline).toContain('당신 메시지가 5번');
    expect(ins.repKey).toBe('ghosted');
  });
});

describe('heartOneSided', () => {
  it('한쪽 반응이 3배↑·총≥5면 트리거', () => {
    const s = baseSignals({ reaction: { mine: 9, theirs: 1 } });
    const ins = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'heartOneSided')!;
    expect(ins.lean).toBe('me');
    expect(ins.headline).toContain('하늘님은 1번뿐');
  });
  it('총<5면 침묵', () => {
    const s = baseSignals({ reaction: { mine: 3, theirs: 0 } });
    expect(computeInsights(s, baseScore()).some((i) => i.key === 'heartOneSided')).toBe(false);
  });
});

describe('replySpeedGap', () => {
  it('2배↑ 차 + 표본≥5면 빠른 쪽 lean', () => {
    const s = baseSignals({ latency: { mineMed: 5, theirMed: 40, mineN: 10, theirN: 10 } });
    const ins = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'replySpeedGap')!;
    expect(ins.lean).toBe('me');
    expect(ins.teaser).toBe('답장이 훨씬 빠른 쪽은…');
  });
  it('confidence low면 2.5배 요건', () => {
    const s = baseSignals({ latency: { mineMed: 10, theirMed: 22, mineN: 10, theirN: 10 } }); // 2.2배
    expect(computeInsights(s, baseScore({ confidence: 'low' })).some((i) => i.key === 'replySpeedGap')).toBe(false);
  });
  it('둘 다 1분 미만이면 억제(0분 vs 0분 자기모순 방지)', () => {
    const s = baseSignals({ latency: { mineMed: 0.3, theirMed: 0.8, mineN: 10, theirN: 10 } }); // 2.67배지만 slow<1
    expect(computeInsights(s, baseScore()).some((i) => i.key === 'replySpeedGap')).toBe(false);
  });
  it('빠른 쪽이 1분 미만이면 "1분 이내"로 표기(0분 아님)', () => {
    const s = baseSignals({ latency: { mineMed: 0.4, theirMed: 5, mineN: 10, theirN: 10 } });
    const ins = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'replySpeedGap')!;
    expect(ins.headline).toContain('1분 이내');
    expect(ins.headline).not.toContain('0분');
  });
});

describe('hiddenAffection', () => {
  it('framing=reversal일 때만', () => {
    const score = baseScore({ framing: 'reversal', surface: { mine: 45, theirs: 55 }, real: { mine: 55, theirs: 45 }, shiftMine: 10 });
    const ins = computeInsights(baseSignals(), score, { partnerName: '하늘' }).find((i) => i.key === 'hiddenAffection')!;
    expect(ins.lean).toBe('me');
    expect(ins.evidence).toContain('45:55');
  });
  it('구체적 판정(heartOneSided)이 반전 카드(hiddenAffection)보다 위 — tier 지배', () => {
    // 홍소영 실사례: 강한 하트 편중 + 큰 반전. strength로 tier를 뛰어넘지 않아야 함.
    const s = baseSignals({ reaction: { mine: 7, theirs: 1 } });
    const score = baseScore({ framing: 'reversal', surface: { mine: 34, theirs: 66 }, real: { mine: 55, theirs: 45 }, shiftMine: 21 });
    const ins = computeInsights(s, score, { partnerName: '하늘' });
    const heartRank = ins.find((i) => i.key === 'heartOneSided')!.rank;
    const hiddenRank = ins.find((i) => i.key === 'hiddenAffection')!.rank;
    expect(heartRank).toBeLessThan(hiddenRank);
  });
});

describe('initiationLopsided', () => {
  it('한쪽 ≥65%·시작≥8', () => {
    const s = baseSignals({ init: { mine: 12, theirs: 2 } });
    const ins = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'initiationLopsided')!;
    expect(ins.headline).toContain('당신이 먼저');
    expect(ins.repKey).toBe('firstContact');
  });
});

describe('volumeGap / overtSignals / curiosity / dawnIntimacy', () => {
  it('volumeGap: 길이 1.6배↑·양측 텍스트≥10', () => {
    const s = baseSignals({ avgLen: { mine: 60, theirs: 20 } });
    expect(computeInsights(s, baseScore()).some((i) => i.key === 'volumeGap')).toBe(true);
  });
  it('overtSignals: 스토리+공유 한쪽 ≥3·2배↑', () => {
    const s = baseSignals({ story: { mine: 0, theirs: 4 }, share: { mine: 0, theirs: 2 } });
    const ins = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'overtSignals')!;
    expect(ins.lean).toBe('them');
  });
  it('curiosity: 물음표율 1.5배↑·우세측 ≥20%', () => {
    const s = baseSignals({ qFrac: { mine: 0.35, theirs: 0.1 } });
    expect(computeInsights(s, baseScore()).some((i) => i.key === 'curiosity')).toBe(true);
  });
  it('dawnIntimacy: 최대 새벽비율 ≥15%면 even', () => {
    const s = baseSignals({ dawnFrac: { mine: 0.2, theirs: 0.05 } });
    const ins = computeInsights(s, baseScore()).find((i) => i.key === 'dawnIntimacy')!;
    expect(ins.lean).toBe('even');
  });
});

describe('photoSharing (모드 공통)', () => {
  it('사진 한쪽 ≥5·2배↑면 많은 쪽 lean', () => {
    const s = baseSignals({ photo: { mine: 8, theirs: 2 } });
    const ins = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'photoSharing')!;
    expect(ins.lean).toBe('me');
    expect(ins.headline).toContain('당신');
    expect(ins.teaser).toBe('사진을 더 자주 보내는 쪽은…');
  });
  it('상대가 많으면 이름 치환', () => {
    const s = baseSignals({ photo: { mine: 1, theirs: 9 } });
    const ins = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'photoSharing')!;
    expect(ins.lean).toBe('them');
    expect(ins.headline).toContain('하늘님');
  });
  it('총<5면 침묵', () => {
    const s = baseSignals({ photo: { mine: 3, theirs: 0 } });
    expect(computeInsights(s, baseScore()).some((i) => i.key === 'photoSharing')).toBe(false);
  });
  it('2배 미만이면 침묵', () => {
    const s = baseSignals({ photo: { mine: 6, theirs: 5 } });
    expect(computeInsights(s, baseScore()).some((i) => i.key === 'photoSharing')).toBe(false);
  });
  it('friend에서도 게이트 통과 시 노출(모드 공통)', () => {
    const s = baseSignals({ photo: { mine: 8, theirs: 2 } });
    expect(computeInsights(s, baseScore(), { mode: 'friend' }).some((i) => i.key === 'photoSharing')).toBe(true);
  });
});

describe('period 오래된 사이 → firstContactShift 강등', () => {
  it('강신호로 강등돼도 트리거는 유지, 다른 상위 인사이트에 1위 양보', () => {
    const s = baseSignals({ timelinePoints: [20, 20, 20, 80, 80, 80], ghost: { mine: 0, theirs: 0 }, reaction: { mine: 9, theirs: 1 } });
    const withOld = computeInsights(s, baseScore(), { partnerName: '하늘', survey: { period: '3년 이상' } });
    const fcs = withOld.find((i) => i.key === 'firstContactShift')!;
    // categoryBase 100−20=80 → heartOneSided(90) 아래로 내려감
    expect(withOld[0].key).toBe('heartOneSided');
    expect(fcs.rank).toBeGreaterThan(0);
  });
});

describe('모드별 랭킹 보정', () => {
  it('romance면 dawnIntimacy가 friend보다 상위 rank', () => {
    // dawnIntimacy(새벽)와 initiationLopsided(먼저연락)가 동시 트리거되는 신호
    const s = baseSignals({ dawnFrac: { mine: 0.2, theirs: 0.05 }, init: { mine: 12, theirs: 2 } });
    const romance = computeInsights(s, baseScore(), { mode: 'romance' });
    const friend = computeInsights(s, baseScore(), { mode: 'friend' });
    const dawnRomance = romance.find((i) => i.key === 'dawnIntimacy')!.rank;
    const dawnFriend = friend.find((i) => i.key === 'dawnIntimacy')!.rank;
    expect(dawnRomance).toBeLessThan(dawnFriend);
  });
  it('romance면 photoSharing이 friend보다 상위 rank', () => {
    const s = baseSignals({ photo: { mine: 9, theirs: 1 }, init: { mine: 12, theirs: 2 } });
    const romance = computeInsights(s, baseScore(), { mode: 'romance' });
    const friend = computeInsights(s, baseScore(), { mode: 'friend' });
    const pRomance = romance.find((i) => i.key === 'photoSharing')!.rank;
    const pFriend = friend.find((i) => i.key === 'photoSharing')!.rank;
    expect(pRomance).toBeLessThan(pFriend);
  });
  it('mode 없으면 기존 랭킹 유지(회귀): heartOneSided가 dawnIntimacy보다 위', () => {
    const s = baseSignals({ reaction: { mine: 9, theirs: 1 }, dawnFrac: { mine: 0.2, theirs: 0.05 } });
    const ins = computeInsights(s, baseScore());
    const heart = ins.find((i) => i.key === 'heartOneSided')!.rank;
    const dawn = ins.find((i) => i.key === 'dawnIntimacy')!.rank;
    expect(heart).toBeLessThan(dawn);
  });
});

describe('romance 문구 감정화', () => {
  it('heartOneSided: romance면 "애정 표현", friend/undefined면 "하트"', () => {
    const s = baseSignals({ reaction: { mine: 9, theirs: 1 } });
    const r = computeInsights(s, baseScore(), { partnerName: '하늘', mode: 'romance' }).find((i) => i.key === 'heartOneSided')!;
    expect(r.headline).toContain('애정 표현');
    expect(r.teaser).toContain('애정 표현');
    const f = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'heartOneSided')!;
    expect(f.headline).toContain('하트');
  });
  it('curiosity: romance면 "궁금", friend면 "알고 싶"', () => {
    const s = baseSignals({ qFrac: { mine: 0.35, theirs: 0.1 } });
    const r = computeInsights(s, baseScore(), { mode: 'romance' }).find((i) => i.key === 'curiosity')!;
    expect(r.headline).toContain('궁금');
    const f = computeInsights(s, baseScore()).find((i) => i.key === 'curiosity')!;
    expect(f.headline).toContain('알고 싶');
  });
  it('initiationLopsided: romance면 "먼저 마음 여는"', () => {
    const s = baseSignals({ init: { mine: 12, theirs: 2 } });
    const r = computeInsights(s, baseScore(), { mode: 'romance' }).find((i) => i.key === 'initiationLopsided')!;
    expect(r.headline).toContain('먼저 마음 여는');
    const f = computeInsights(s, baseScore()).find((i) => i.key === 'initiationLopsided')!;
    expect(f.headline).toContain('먼저 걸었어요');
  });
  it('replySpeedGap: romance면 "설레서 바로"', () => {
    const s = baseSignals({ latency: { mineMed: 5, theirMed: 40, mineN: 10, theirN: 10 } });
    const r = computeInsights(s, baseScore(), { mode: 'romance' }).find((i) => i.key === 'replySpeedGap')!;
    expect(r.headline).toContain('설레서 바로');
    const f = computeInsights(s, baseScore()).find((i) => i.key === 'replySpeedGap')!;
    expect(f.headline).toContain('빨리 답해요');
  });
  it('evidence는 mode 무관 동일', () => {
    const s = baseSignals({ reaction: { mine: 9, theirs: 1 } });
    const r = computeInsights(s, baseScore(), { partnerName: '하늘', mode: 'romance' }).find((i) => i.key === 'heartOneSided')!;
    const f = computeInsights(s, baseScore(), { partnerName: '하늘' }).find((i) => i.key === 'heartOneSided')!;
    expect(r.evidence).toBe(f.evidence);
  });
});
