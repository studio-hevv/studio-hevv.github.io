/** 분 → "4분" / "1시간 30분" / "2시간". */
export function fmtMinutes(min: number): string {
  const m = Math.round(min);
  if (m < 60) return `${m}분`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h}시간` : `${h}시간 ${r}분`;
}

/** 분수(0~1) → "68%". */
export function fmtPercent(frac: number): string {
  return `${Math.round(frac * 100)}%`;
}

/** 개수 → "41". */
export function fmtCount(n: number): string {
  return `${Math.round(n)}`;
}

/** ms → "47일". */
export function fmtDays(ms: number): string {
  return `${Math.round(ms / 86400000)}일`;
}
