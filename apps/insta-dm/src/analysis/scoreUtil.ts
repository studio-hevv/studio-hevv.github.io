import type { Ratio } from './score-types';

/** 내 비중 분수(0~1)를 합 100 정수 비율로. mine 반올림, theirs = 100 - mine. */
export function toRatio(mineFraction: number): Ratio {
  const clamped = Math.max(0, Math.min(1, mineFraction));
  const mine = Math.round(clamped * 100);
  return { mine, theirs: 100 - mine };
}

/** 중앙값. 빈 배열은 null. */
export function median(nums: number[]): number | null {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}
