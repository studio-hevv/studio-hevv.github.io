// 보낼 내용 만들기: 1:1 대화의 글만, 최근 메시지부터 한도까지, 두 사람은 "나"·"상대", 개인정보는 가린다.
// 한도는 서버(ait-apps/apps/insta-dm)가 같은 값으로 다시 검사한다.
import type { Thread } from '../analysis/types';
import { createMasker } from './mask';

export const MAX_MESSAGES = 300;
export const MAX_MESSAGE_CHARS = 300;
export const MAX_TOTAL_CHARS = 8_000;
/** 이보다 적으면 해석하지 않는다. */
export const MIN_MESSAGES = 10;

export interface ChatLine {
  s: 'me' | 'them';
  t: string;
}

export interface Prepared {
  messages: ChatLine[];
  /** 대화에 있는 글 메시지 수(보낸 것 포함). */
  total: number;
  chars: number;
  /** 보낸 범위의 처음·마지막 시각(ms). 화면에만 쓰고 보내지 않는다. */
  from: number;
  to: number;
}

// 인스타그램이 글처럼 남기는 알림(첨부, 반응, 통화 등). 사람이 쓴 글이 아니다.
const NOTICES = [
  /sent an attachment\.?$/i,
  /첨부 ?파일을 보냈/,
  /^Reacted .{1,20} to your message/i,
  /liked a message\.?$/i,
  /메시지에 .{0,20}((반응|공감|좋아요).{0,8}(습니다|남겼어요)|공감했어요)\.?$/,
  /로 공감(했습니다|했어요)\.?$/,
  /(사진|동영상|음성 메시지|게시물|릴스)(을|를) (보냈|공유했)습니다\.?$/,
  /스토리(에|를) (답장|반응|공유|언급)했습니다\.?$/,
  /(started|missed) an? (video|audio|voice) ?(chat|call)/i,
  /(video chat|audio call|call) ended\.?$/i,
  /^(You|.{1,40}) (missed|started) .{0,12}call/i,
  /(영상|음성) ?(통화|채팅).{0,12}(시작|종료|했|놓)/,
  /unsent a message\.?$/i,
  /(changed the theme|set the nickname|님이 .{0,40}(별명|테마).{0,20}(설정|변경))/i,
];

const cut = (text: string) => {
  const chars = [...text];
  return chars.length > MAX_MESSAGE_CHARS ? `${chars.slice(0, MAX_MESSAGE_CHARS - 1).join('')}…` : text;
};

export function prepare(thread: Thread, me: string, partner: { name: string; handle: string }): Prepared {
  const others = thread.participants.filter((name) => name !== me);
  const mask = createMasker({ me: [me], them: [partner.name, partner.handle, thread.title, ...others] });
  const written = thread.messages.filter(
    (m) => !m.share && typeof m.content === 'string' && m.content.trim() && !NOTICES.some((notice) => notice.test(m.content!.trim()))
  );
  const messages: ChatLine[] = [];
  let chars = 0;
  let from = 0;
  let to = 0;
  for (let i = written.length - 1; i >= 0 && messages.length < MAX_MESSAGES; i--) {
    // 가린 다음에 자른다. 먼저 자르면 반쪽 번호가 남는다.
    const text = cut(mask(written[i].content!).trim());
    if (!text) continue;
    const length = [...text].length;
    if (chars + length > MAX_TOTAL_CHARS) break;
    chars += length;
    messages.push({ s: written[i].sender === me ? 'me' : 'them', t: text });
    to ||= written[i].timestampMs;
    from = written[i].timestampMs;
  }
  messages.reverse();
  return { messages, total: written.length, chars, from, to };
}
