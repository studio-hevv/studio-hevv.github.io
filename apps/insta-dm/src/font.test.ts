import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { uiChars } from '../scripts/ui-chars';

/** WOFF2에서 cmap 표를 꺼내 글꼴이 그릴 수 있는 글자를 모은다. */
function coveredBy(file: Buffer): Set<number> {
  expect(file.toString('latin1', 0, 4)).toBe('wOF2');
  let at = 48;
  const base128 = () => {
    let value = 0;
    for (;;) {
      const byte = file[at++];
      value = value * 128 + (byte & 127);
      if (byte < 128) return value;
    }
  };
  let offset = 0;
  let cmapAt = -1;
  for (let i = file.readUInt16BE(12); i > 0; i--) {
    const flags = file[at++];
    const index = flags & 63;
    let tag = '';
    if (index === 63) {
      tag = file.toString('latin1', at, at + 4);
      at += 4;
    }
    let length = base128();
    // glyf(10)와 loca(11)는 판 0이, 나머지는 0이 아닌 판이 변환된 표다.
    const version = flags >> 6;
    if (index === 10 || index === 11 ? version === 0 : version !== 0) length = base128();
    if (index === 0 || tag === 'cmap') cmapAt = offset;
    offset += length;
  }
  const cmap = brotliDecompressSync(file.subarray(at, at + file.readUInt32BE(20))).subarray(cmapAt);

  const covered = new Set<number>();
  for (let i = 0; i < cmap.readUInt16BE(2); i++) {
    const table = cmap.subarray(cmap.readUInt32BE(4 + i * 8 + 4));
    if (table.readUInt16BE(0) !== 4) continue;
    const segments = table.readUInt16BE(6) / 2;
    const word = (list: number, n: number) => table.readUInt16BE(14 + list * segments * 2 + (list ? 2 : 0) + n * 2);
    for (let s = 0; s < segments; s++) {
      const [end, start, delta, range] = [word(0, s), word(1, s), word(2, s), word(3, s)];
      for (let c = start; c <= end && c < 0xffff; c++) {
        const glyph = range ? table.readUInt16BE(14 + 3 * segments * 2 + 2 + s * 2 + range + (c - start) * 2) : c + delta;
        if (glyph & 0xffff) covered.add(c);
      }
    }
  }
  return covered;
}

describe('글꼴 부분집합', () => {
  const covered = coveredBy(readFileSync(resolve(__dirname, 'assets/hevv-dm-sans.woff2')));

  it('화면 문구에 쓰는 글자가 모두 있다 (실패하면 scripts/build-font.py로 다시 만든다)', () => {
    const chars = uiChars();
    expect(chars).toContain('썸');
    expect(chars.length).toBeGreaterThan(400);
    expect([...chars].filter((c) => !covered.has(c.codePointAt(0)!))).toEqual([]);
  });

  it('문구에 없는 글자는 빠졌다고 알아챈다', () => {
    expect(covered.has('뷁'.codePointAt(0)!)).toBe(false);
  });

});
