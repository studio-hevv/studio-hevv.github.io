import { describe, it, expect } from 'vitest';
import { fixMojibake, normalizeText } from './encoding';

const nfc = (s: string) => s.normalize('NFC');

describe('normalizeText', () => {
  it('latin1로 깨진 한글을 복구하고 NFC로 정규화한다', () => {
    // 실제 export와 동일한 깨짐 재현: utf-8 바이트를 latin1 문자로 읽은 상태
    const utf8 = new TextEncoder().encode('박하늘');
    const mojibake = String.fromCharCode(...utf8);
    expect(normalizeText(mojibake)).toBe(nfc('박하늘'));
  });

  it('NFD(자모 분해)로 들어와도 NFC로 정규화한다', () => {
    const decomposed = '박하늘'.normalize('NFD');
    expect(normalizeText(decomposed)).toBe(nfc('박하늘'));
  });

  it('이모지는 이중 깨짐 없이 그대로 둔다', () => {
    expect(normalizeText('😀')).toBe('😀');
  });

  it('ASCII는 그대로 둔다', () => {
    expect(normalizeText('97.')).toBe('97.');
  });

  it('fixMojibake는 복구 불가 입력에서 원본을 유지한다', () => {
    expect(fixMojibake('박하늘')).toBe('박하늘'); // 이미 정상(코드포인트>255)
  });
});
