// AI 해석으로 보내기 전에 기기에서 가린다. 규칙으로 찾는 것이라 완벽하지 않고, 화면에도 그렇게 적는다.

export interface Names {
  /** 나의 이름들. */
  me: string[];
  /** 상대의 이름·계정. */
  them: string[];
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** 전각 영숫자·기호를 반각으로. NFKC 는 ㅋㅋ·ㅠㅠ 까지 바꿔서 쓰지 않는다. */
const halfWidth = (s: string) => s.replace(/[\uFF01-\uFF5E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));

/** 이름 하나에서 본문에 나올 만한 꼴: 전체, 띄어쓰기 없이, 각 낱말, 한글 이름의 성을 뺀 이름. 한 글자와 숫자뿐인 조각은 제외. */
export function nameForms(name: string): string[] {
  const base = halfWidth(name.normalize('NFC')).trim();
  const plain = base.replace(/[^\p{L}\p{N}\s._]/gu, '').trim();
  const forms = new Set<string>();
  for (const value of [base, plain]) {
    forms.add(value);
    forms.add(value.replace(/\s+/g, ''));
    for (const part of value.split(/[\s._]+/)) {
      // 로마자 두 글자 조각은 다른 낱말을 너무 많이 가린다.
      if (!/^[a-z0-9]{1,2}$/i.test(part)) forms.add(part);
    }
  }
  for (const value of [...forms]) if (/^[가-힣]{3,4}$/.test(value)) forms.add(value.slice(1));
  // 계정의 앞뒤 숫자(생일 등)를 뗀 이름. seojun970412 → seojun
  for (const value of [...forms]) {
    const stem = value.replace(/^\d+|\d+$/g, '').replace(/^[._]+|[._]+$/g, '');
    if (stem !== value && /\p{L}{3}/u.test(stem)) forms.add(stem);
  }
  return [...forms].filter((value) => [...value].length >= 2 && !/^\d+$/.test(value));
}

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;
const URL_LIKE =
  /(?:https?:\/\/|www\.)[^\s<>"'가-힣]+|(?<![a-z0-9.-])(?:[a-z0-9-]+\.)+(?:com|net|org|kr|io|me|ly|co|gg|app|link|xyz|info|shop|site|dev|be|tv|ai|so|to)(?![a-z0-9])(?:\/[^\s<>"'가-힣]*)?/gi;
const HANDLE = /@[a-z0-9._]{2,30}/gi;
/** 번호를 나눠 적는 빈칸·줄표·점. "010 - 1234 - 5678"처럼 양쪽을 띄어 쓰기도 한다. */
const DASH = String.raw`\s().\-_·ㅡ\u2010-\u2015\u2212`;
/** 전화번호 모양(0 또는 +82 로 시작)에서만 더 받는 기호. 날짜·금액·범위에도 쓰여서 긴 숫자에는 넣지 않는다. */
const PHONE_GAP = `[${DASH}/~,\u301C]{0,5}`;
// 앞에 "숫자-"가 있으면 전화번호가 아니라 더 긴 계좌의 뒷부분이다(3333-04-1234567). 긴 숫자로 통째로 가린다.
const PHONE = new RegExp(
  String.raw`(?<!\d)(?<!\d-)(?:\+?82${PHONE_GAP}0?|0)${PHONE_GAP}\d{1,2}${PHONE_GAP}\d{3,4}${PHONE_GAP}\d{4}(?!\d)`,
  'g'
);
/** 숫자 여섯 개 이상(계좌·학번·주문 번호 등). */
const LONG_NUMBER = new RegExp(String.raw`\+?\d(?:[${DASH}]{0,5}\d){5,}`, 'g');

export function createMasker(names: Names): (text: string) => string {
  const forms = [
    ...names.me.flatMap(nameForms).map((form) => ({ form, mark: '[나]' })),
    ...names.them.flatMap(nameForms).map((form) => ({ form, mark: '[상대]' })),
  ].sort((a, b) => b.form.length - a.form.length);
  const marks = new Map(forms.map(({ form, mark }) => [form.toLowerCase(), mark]));
  const replacer = (list: typeof forms) => {
    const pattern = list.length ? new RegExp(list.map(({ form }) => escape(form)).join('|'), 'gi') : null;
    return (text: string) => (pattern ? text.replace(pattern, (found) => marks.get(found.toLowerCase()) ?? '[이름]') : text);
  };
  // 번호 가리기의 앞뒤로 나눈다. 글자가 든 이름은 먼저(seojun970412 가 seojun[번호] 로 깨지지 않게),
  // 숫자와 기호뿐인 것은 나중에(전화번호 가운데를 바꿔 남은 자리가 새지 않게).
  const lettered = replacer(forms.filter(({ form }) => /\p{L}/u.test(form)));
  const unlettered = replacer(forms.filter(({ form }) => !/\p{L}/u.test(form)));
  return (text) => {
    let out = halfWidth(text.normalize('NFC'))
      // 폭 없는 문자로 끊어 놓은 번호·이름도 잡는다(이모지를 잇는 U+200D 는 남긴다).
      .replace(/[\u200B\u200C\u2060\uFEFF]/g, '')
      .replace(EMAIL, '[이메일]')
      .replace(URL_LIKE, '[링크]')
      .replace(HANDLE, '[계정]');
    out = lettered(out).replace(PHONE, '[전화번호]').replace(LONG_NUMBER, '[번호]');
    return unlettered(out);
  };
}
