import type { Thread } from './types';
import type { AnalysisContext, AnalysisReport } from './report-types';
import { classifyMessage } from './classify';
import { segmentSessions } from './segment';
import { scoreThread } from './score';
import { computeDetailMetrics } from './detailMetrics';
import { computeSignals, type Signals } from './signals';
import { computeInsights } from './insights';
import { downgradeConfidence, surveyCaveats } from './survey';
import { computeFacts } from './facts';
import { selectRepresentatives } from './representative';
import { median } from './scoreUtil';
import { computeVerdict } from './verdict';

const DAY = 86400000;

export const TEMP_HEART_COEF = 0.3; // 하트는 대충 누르기 쉬워 약화
export const TEMP_BONUS_MAX = 25;   // 상호작용 보너스 최대치(℃)
export const TEMP_DENSITY_K = 0.1;  // 밀도 정규화 기준

/**
 * 온도 상호작용 보너스. 상호성(min)으로 한쪽 편중(대충 하트)을 억제하고,
 * 수고로운 신호(스토리 반응·공유·사진)에 무게, 하트는 약하게.
 */
export function interactionBonus(signals: Signals): number {
  const affScore = (side: 'mine' | 'theirs') =>
    signals.story[side] + signals.share[side] + signals.photo[side] + TEMP_HEART_COEF * signals.reaction[side];
  const mutual = Math.min(affScore('mine'), affScore('theirs'));
  const density = mutual / Math.max(1, signals.activeCount);
  return TEMP_BONUS_MAX * Math.min(1, density / TEMP_DENSITY_K);
}

export function computeTemperature(classified: ReturnType<typeof classifyMessage>[], sessions: ReturnType<typeof segmentSessions>, signals?: Signals): number {
  const active = classified.filter((c) => c.isActive);
  if (active.length === 0) return 0;
  const first = active[0].msg.timestampMs;
  const last = active[active.length - 1].msg.timestampMs;
  const spanDays = Math.max(1, (last - first) / DAY);
  const msgsPerDay = active.length / spanDays;

  const lat: number[] = [];
  for (const s of sessions) {
    const a = s.messages.filter((c) => c.isActive);
    for (let i = 1; i < a.length; i++) {
      if (a[i - 1].msg.sender !== a[i].msg.sender) lat.push((a[i].msg.timestampMs - a[i - 1].msg.timestampMs) / 60000);
    }
  }
  const medMin = median(lat) ?? 120;
  const freqPart = 60 * Math.min(1, msgsPerDay / 20);
  const speedPart = 40 * Math.min(1, 30 / (medMin + 30));
  const bonus = signals ? interactionBonus(signals) : 0;
  return Math.round(Math.max(0, Math.min(100, freqPart + speedPart + bonus)));
}

/** 한 상대의 Thread → 유료 상세 리포트 전체. 전량 온디바이스 순수 함수. */
export function analyzeThread(thread: Thread, me: string, ctx?: AnalysisContext): AnalysisReport {
  const classified = thread.messages.map(classifyMessage);
  const sessions = segmentSessions(classified);
  const signals = computeSignals(classified, sessions, me);

  const raw = scoreThread(thread, me);
  const confidence = downgradeConfidence(raw.confidence, ctx?.survey);
  const score = confidence === raw.confidence ? raw : { ...raw, confidence };

  const insights = computeInsights(signals, score, ctx);
  const temperature = computeTemperature(classified, sessions, signals);

  return {
    score,
    metrics: computeDetailMetrics(signals),
    facts: computeFacts(thread),
    timeline: signals.timelinePoints,
    timelineBucket: signals.timelineBucket,
    representatives: selectRepresentatives(classified, sessions, me),
    temperature,
    insights,
    caveats: surveyCaveats(ctx?.survey, ctx?.mode),
    verdict: computeVerdict({
      real: score.real,
      temperature,
      framing: score.framing,
      mode: ctx?.mode ?? 'romance',
      stage: ctx?.stage,
      insights,
    }),
  };
}
