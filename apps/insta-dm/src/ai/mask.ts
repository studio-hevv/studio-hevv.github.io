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
  return [...forms].filter((value) => [...value].length >= 2 && !/^\d+$/.test(value));
}

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;
const URL_LIKE =
  /(?:https?:\/\/|www\.)[^\s<>"'가-힣]+|(?<![a-z0-9.-])(?:[a-z0-9-]+\.)+(?:com|net|org|kr|io|me|ly|co|gg|app|link|xyz|info|shop|site|be|tv|ai|so|to)(?![a-z0-9])(?:\/[^\s<>"'가-힣]*)?/gi;
const HANDLE = /@[a-z0-9._]{2,30}/gi;
const PHONE = /(?<!\d)(?:\+?82[\s.-]?\(?0?\)?|0)\d{1,2}[\s.)-]{0,2}\d{3,4}[\s.-]{0,2}\d{4}(?!\d)/g;
/** 숫자 여섯 개 이상(계좌·학번·주문 번호 등). */
const LONG_NUMBER = /\+?\d(?:[\s().-]{0,2}\d){5,}/g;

export function createMasker(names: Names): (text: string) => string {
  const forms = [
    ...names.me.flatMap(nameForms).map((form) => ({ form, mark: '[나]' })),
    ...names.them.flatMap(nameForms).map((form) => ({ form, mark: '[상대]' })),
  ].sort((a, b) => b.form.length - a.form.length);
  const marks = new Map(forms.map(({ form, mark }) => [form.toLowerCase(), mark]));
  const pattern = forms.length ? new RegExp(forms.map(({ form }) => escape(form)).join('|'), 'gi') : null;
  return (text) => {
    let out = halfWidth(text.normalize('NFC'))
      // 폭 없는 문자로 끊어 놓은 번호·이름도 잡는다(이모지를 잇는 U+200D 는 남긴다).
      .replace(/[\u200B\u200C\u2060\uFEFF]/g, '')
      .replace(EMAIL, '[이메일]')
      .replace(URL_LIKE, '[링크]')
      .replace(HANDLE, '[계정]')
      // 번호는 이름보다 먼저 가린다. 이름에 든 숫자가 번호 가운데를 바꾸면 남은 자리가 그대로 나간다.
      .replace(PHONE, '[전화번호]')
      .replace(LONG_NUMBER, '[번호]');
    if (pattern) out = out.replace(pattern, (found) => marks.get(found.toLowerCase()) ?? '[이름]');
    return out;
  };
}
