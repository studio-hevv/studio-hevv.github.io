import { describe, it, expect } from 'vitest';
import { fmtMinutes, fmtPercent, fmtCount, fmtDays } from './fmt';

describe('fmt', () => {
  it('fmtMinutes: 분/시간 표기', () => {
    expect(fmtMinutes(4)).toBe('4분');
    expect(fmtMinutes(0)).toBe('0분');
    expect(fmtMinutes(90)).toBe('1시간 30분');
    expect(fmtMinutes(120)).toBe('2시간');
  });
  it('fmtPercent: 반올림 %', () => {
    expect(fmtPercent(0.68)).toBe('68%');
    expect(fmtPercent(0)).toBe('0%');
    expect(fmtPercent(1)).toBe('100%');
  });
  it('fmtCount: 정수 문자열', () => {
    expect(fmtCount(41)).toBe('41');
  });
  it('fmtDays: ms → 일', () => {
    expect(fmtDays(86400000)).toBe('1일');
    expect(fmtDays(86400000 * 47)).toBe('47일');
    expect(fmtDays(0)).toBe('0일');
  });
});
