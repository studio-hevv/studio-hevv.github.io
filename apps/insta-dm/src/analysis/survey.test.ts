import { describe, it, expect } from 'vitest';
import { downgradeConfidence, surveyCaveats } from './survey';

describe('downgradeConfidence — 최대 한 단계', () => {
  it('강신호 없으면 그대로', () => {
    expect(downgradeConfidence('high', { otherChannel: '가끔 다른 채널도 써요' })).toBe('high');
    expect(downgradeConfidence('high', undefined)).toBe('high');
  });
  it('강신호 1개 → 한 단계', () => {
    expect(downgradeConfidence('high', { otherChannel: '카톡·전화가 더 많아요' })).toBe('med');
    expect(downgradeConfidence('med', { offline: '자주 만나요' })).toBe('low');
  });
  it('강신호 2개여도 한 단계만(누적 X)', () => {
    expect(downgradeConfidence('high', { otherChannel: '카톡·전화가 더 많아요', offline: '자주 만나요' })).toBe('med');
  });
  it('low는 유지', () => {
    expect(downgradeConfidence('low', { offline: '자주 만나요' })).toBe('low');
  });
});

describe('surveyCaveats', () => {
  it('강신호·오래된 사이별 단서 문자열', () => {
    const c = surveyCaveats({ otherChannel: '카톡·전화가 더 많아요', offline: '자주 만나요', period: '3년 이상' });
    expect(c).toHaveLength(3);
    expect(c[0]).toContain('인스타 DM만');
  });
  it('약신호는 단서 없음', () => {
    expect(surveyCaveats({ otherChannel: '가끔 다른 채널도 써요' })).toEqual([]);
  });
  it('romance + 1~3년: 오래된 사이 caveat 숨김', () => {
    const c = surveyCaveats({ period: '1 ~ 3년' }, 'romance');
    expect(c).toEqual([]);
  });
  it('romance + 3년 이상: 연인톤 대체 문구', () => {
    const c = surveyCaveats({ period: '3년 이상' }, 'romance');
    expect(c).toEqual(['오래 본 사이라 표현이 무뎌졌을 수 있어요. 그래도 노력의 균형은 그대로 드러나요.']);
  });
  it('friend + 1~3년/3년 이상: 기존 문구 유지', () => {
    expect(surveyCaveats({ period: '1 ~ 3년' }, 'friend')).toEqual(['오래 알고 지낸 사이라, 연락이 뜸한 건 자연스러운 흐름일 수 있어요.']);
    expect(surveyCaveats({ period: '3년 이상' }, 'friend')).toEqual(['오래 알고 지낸 사이라, 연락이 뜸한 건 자연스러운 흐름일 수 있어요.']);
  });
  it('mode 없으면 기존 동작(회귀)', () => {
    expect(surveyCaveats({ period: '3년 이상' })).toEqual(['오래 알고 지낸 사이라, 연락이 뜸한 건 자연스러운 흐름일 수 있어요.']);
  });
});
