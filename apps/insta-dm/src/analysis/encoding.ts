/**
 * latin1로 잘못 디코딩된 UTF-8(메타 export 버그)을 복구한다.
 * 코드포인트가 255를 넘으면 이미 정상(한글/이모지)으로 보고 손대지 않는다.
 * 복구 시도가 유효한 UTF-8을 만들지 못하면 원본을 유지한다.
 */
export function fixMojibake(s: string): string {
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) > 0xff) return s;
  }
  try {
    const bytes = Uint8Array.from(s, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return s;
  }
}

/** 인코딩 복구 + NFC 정규화. 모든 외부 문자열 필드에 반드시 사용. */
export function normalizeText(s: string): string {
  return fixMojibake(s).normalize('NFC');
}
