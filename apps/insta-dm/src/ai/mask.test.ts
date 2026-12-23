import { describe, expect, it } from 'vitest';
import { createMasker, nameForms } from './mask';

const mask = createMasker({ me: ['김하늘'], them: ['박서준', 'seojun.park', '서준이'] });

describe('nameForms', () => {
  it('한글 이름은 성을 뺀 꼴도 가린다', () => {
    expect(nameForms('박서준')).toEqual(expect.arrayContaining(['박서준', '서준']));
  });
  it('띄어 쓴 이름은 각 낱말도 가리고, 한 글자와 로마자 두 글자 조각은 뺀다', () => {
    expect(nameForms('Jun Lee ❤️')).toEqual(expect.arrayContaining(['Jun', 'Lee', 'JunLee']));
    expect(nameForms('a_bo.김')).not.toContain('bo');
    expect(nameForms('김')).toEqual([]);
  });
});

describe('createMasker', () => {
  it.each([
    ['서준아 하늘이가 왔어', '[상대]아 [나]이가 왔어'],
    ['SEOJUN.PARK 팔로우해', '[상대] 팔로우해'],
    ['내 번호 010-1234-5678이야', '내 번호 [전화번호]이야'],
    ['01012345678', '[전화번호]'],
    ['+82 10 1234 5678', '[전화번호]'],
    ['０１０－１２３４－５６７８', '[전화번호]'],
    ['010\u200B-1234-\u200B5678', '[전화번호]'],
    ['메일은 hello.me+1@example.co.kr 로', '메일은 [이메일] 로'],
    ['https://example.com/a?b=1 이거 봐', '[링크] 이거 봐'],
    ['www.example.com/x 랑 open.kakao.com/o/abc', '[링크] 랑 [링크]'],
    ['내 아이디 @sky_99 야', '내 아이디 [계정] 야'],
    ['계좌 110-234-567890 으로', '계좌 [번호] 으로'],
    ['주문번호 20261223001', '주문번호 [번호]'],
  ])('%s', (input, expected) => {
    expect(mask(input)).toBe(expected);
  });

  it('계정의 숫자 조각이 전화번호·계좌를 쪼개지 않는다', () => {
    const digits = createMasker({ me: ['하늘1234'], them: ['minji_1234', 'jun.5678', '010'] });
    expect(digits('010-1234-5678')).toBe('[전화번호]');
    expect(digits('01012345678')).toBe('[전화번호]');
    expect(digits('계좌 110-5678-901234')).toBe('계좌 [번호]');
    expect(digits('minji_1234 랑 minji')).toBe('[상대] 랑 [상대]');
    expect(nameForms('minji_1234')).not.toContain('1234');
  });

  it('숫자가 긴 계정·이름도 통째로 가리고, 숫자를 뗀 이름도 가린다', () => {
    const long = createMasker({ me: ['haneul19990101'], them: ['seojun970412', 'mina01012345678'] });
    expect(long('seojun970412 팔로우해')).toBe('[상대] 팔로우해');
    expect(long('haneul19990101 이랑 mina01012345678')).toBe('[나] 이랑 [상대]');
    expect(long('seojun 안녕')).toBe('[상대] 안녕');
    expect(long('번호 010-1234-5678')).toBe('번호 [전화번호]');
  });

  it.each([
    '010 - 1234 - 5678',
    '010 -1234- 5678',
    '010/1234/5678',
    '010~1234~5678',
    '010–1234–5678',
    '010 · 1234 · 5678',
    '010ㅡ1234ㅡ5678',
    '010_1234_5678',
    '010,1234,5678',
    '+82 - 10 - 1234 - 5678',
    '(02) 123 - 4567',
  ])('나눠 쓴 전화번호: %s', (number) => {
    expect(mask(`번호 ${number} 야`)).not.toMatch(/\d/);
  });

  it('띄어 쓴 계좌와 앞자리가 긴 계좌는 통째로 가린다', () => {
    expect(mask('110 - 234 - 567890')).toBe('[번호]');
    expect(mask('3333-04-1234567')).toBe('[번호]');
  });

  it('범위·날짜·금액은 전화번호로 보지 않는다', () => {
    for (const text of ['2~3시', '12/23 어때', '1,000원', '10,000~20,000원']) expect(mask(text)).toBe(text);
  });

  // 검증에서 쓴 조합: 계정 × 번호 × 이어 붙이기 × 순서. 이름도 번호 숫자도 남지 않아야 한다.
  it('계정과 번호를 어떻게 붙여도 새지 않는다', () => {
    const handles = ['seojun970412', 'minji_1234', 'jun.5678', '_mina_', 'x1004x', 'seo.jun.0412', '1234minji', '97_seojun_0412', '010minji', 'mina01012345678', 'jun_010', 'k_1234_5678', '서준1234', '박서준97'];
    const numbers = ['010-1234-5678', '01012345678', '010 1234 5678', '010.1234.5678', '010 - 1234 - 5678', '+82 10-1234-5678', '110-5678-901234', '110 - 5678 - 901234', '1234-5678', '3333-04-1234567', '970412-1234567'];
    const joins = ['', ' ', ':', '/', '_', '-', ' - ', '.', ',', '(', '\n', '번호', '은 '];
    const leaks: string[] = [];
    for (const handle of handles) {
      const run = createMasker({ me: ['김하늘'], them: ['박서준', handle] });
      const names: string[] = handle.match(/\p{L}{3,}/gu) ?? [];
      for (const number of numbers) {
        for (const join of joins) {
          for (const text of [handle + join + number, number + join + handle, number + join + handle + join + number]) {
            const out = run(text);
            if (/\d{3}/.test(out) || names.some((name) => out.toLowerCase().includes(name))) leaks.push(`${text} → ${out}`);
          }
        }
      }
    }
    expect(leaks.slice(0, 5)).toEqual([]);
  });

  it('평범한 글, ㅋㅋ·ㅠㅠ, 짧은 숫자는 그대로 둔다', () => {
    for (const text of ['ㅋㅋㅋㅋ 뭐해ㅠㅠ', '12시 30분에 3번 출구 👨‍👩‍👧', '2026년 12월 23일 어때', '응. 좋아']) {
      expect(mask(text)).toBe(text);
    }
  });
});
