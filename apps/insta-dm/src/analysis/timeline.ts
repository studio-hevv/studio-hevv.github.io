import type { Session } from './score-types';

const DAY = 86400000;

/** 세션들을 시간 버킷으로 묶어 버킷별 '내가 먼저 연락' 비율(0~100). */
export function computeTimeline(
  sessions: Session[],
  me: string
): { points: number[]; bucket: 'day' | 'week' | 'month' | null } {
  const withInit = sessions.filter((s) => s.initiator != null);
  if (withInit.length < 2) return { points: [], bucket: null };

  const times = withInit.map((s) => s.messages[0].msg.timestampMs);
  const first = Math.min(...times);
  const last = Math.max(...times);
  const spanDays = (last - first) / DAY;

  let bucketMs: number;
  let bucket: 'day' | 'week' | 'month';
  if (spanDays < 21) {
    bucketMs = DAY;
    bucket = 'day';
  } else if (spanDays < 180) {
    bucketMs = 7 * DAY;
    bucket = 'week';
  } else {
    bucketMs = 30 * DAY;
    bucket = 'month';
  }

  const nBuckets = Math.max(1, Math.ceil((last - first + 1) / bucketMs));
  const mineCnt = new Array(nBuckets).fill(0);
  const totalCnt = new Array(nBuckets).fill(0);
  for (const s of withInit) {
    const idx = Math.min(nBuckets - 1, Math.floor((s.messages[0].msg.timestampMs - first) / bucketMs));
    totalCnt[idx]++;
    if (s.initiator === me) mineCnt[idx]++;
  }

  const points: number[] = [];
  for (let i = 0; i < nBuckets; i++) {
    points.push(totalCnt[i] === 0 ? 0 : Math.round((mineCnt[i] / totalCnt[i]) * 100));
  }
  return { points, bucket };
}
