import type { ClassifiedMessage, Session } from './score-types';
import type { RepQuote, RepKind } from './report-types';
import { fmtMinutes } from './fmt';

const DAY = 86400000;

// 애정/그리움이 드러나는 키워드 (온디바이스, 생성형 AI 미사용)
const AFFECTION_KEYWORDS = ['보고싶', '보고 싶', '자니', '잘자', '굿나잇', '사랑', '고마워', '고마웡', '좋아해'];

function timeLabel(ts: number): string {
  const h = new Date(ts).getHours();
  if (h < 6) return `새벽 ${h === 0 ? 12 : h}시`;
  if (h < 12) return `아침 ${h}시`;
  if (h === 12) return '낮 12시';
  if (h < 18) return `오후 ${h - 12}시`;
  return `밤 ${h - 12}시`;
}

function textOf(c: ClassifiedMessage): string | null {
  return typeof c.msg.content === 'string' && c.msg.content.length > 0 ? c.msg.content : null;
}

/**
 * 관계 진단의 "근거"가 되는 대표 메시지 선별. 각 항목에 왜 뽑혔는지 태그(label)를 붙인다.
 * 점수(누가 더 챙기나)의 신호별로 뽑아, 유저가 "이게 왜?"가 아니라 "그래서 이렇구나"로 읽게 함.
 * 전량 온디바이스. 원문은 값으로만 반환(렌더는 계획 C, 기기 내).
 */
export function selectRepresentatives(
  classified: ClassifiedMessage[],
  sessions: Session[],
  me: string
): RepQuote[] {
  const out: RepQuote[] = [];
  const used = new Set<ClassifiedMessage>();

  const add = (c: ClassifiedMessage | null, label: string, kind: RepKind): void => {
    if (!c || used.has(c)) return;
    const text = textOf(c);
    if (!text) return;
    used.add(c);
    out.push({ key: label, kind, label, sender: c.msg.sender, timeLabel: timeLabel(c.msg.timestampMs), text });
  };

  // 1) 먼저 연락 — 가장 긴 공백 뒤에 대화를 튼 개시 메시지(신선한 연락).
  {
    let best: { c: ClassifiedMessage; gap: number } | null = null;
    for (let i = 0; i < sessions.length; i++) {
      const s = sessions[i];
      const opener = s.messages.find((m) => m.isActive && m.msg.sender === s.initiator && textOf(m) !== null);
      if (!opener) continue;
      const prev = i > 0 ? sessions[i - 1] : null;
      // 첫 세션은 "공백 뒤 재연락"이 아니므로 gap 0(진짜 공백 뒤 개시가 이기게).
      const gap = prev
        ? opener.msg.timestampMs - prev.messages[prev.messages.length - 1].msg.timestampMs
        : 0;
      if (!best || gap > best.gap) best = { c: opener, gap };
    }
    if (best) {
      const days = best.gap === Infinity ? 0 : Math.round(best.gap / DAY);
      add(best.c, days >= 1 ? `${days}일 만에 먼저 연락했어요` : '먼저 연락을 텄어요', 'firstContact');
    }
  }

  // 2) 답장 텀 — 가장 빠른 답장(안달의 증거).
  {
    let fastest: { c: ClassifiedMessage; lat: number } | null = null;
    for (const s of sessions) {
      const active = s.messages.filter((m) => m.isActive);
      for (let i = 1; i < active.length; i++) {
        if (active[i - 1].msg.sender !== active[i].msg.sender && textOf(active[i]) !== null) {
          const lat = active[i].msg.timestampMs - active[i - 1].msg.timestampMs;
          if (!fastest || lat < fastest.lat) fastest = { c: active[i], lat };
        }
      }
    }
    if (fastest) {
      const min = fastest.lat / 60000;
      add(fastest.c, min < 1 ? '1분 내 답장' : `답장 ${fmtMinutes(min)}`, 'fastReply');
    }
  }

  // 3) 애정 — 하트: 누른 사람(actor)에게 애정 귀속. > 애정 키워드가 담긴 말.
  {
    let hearted: { c: ClassifiedMessage; n: number; reactor: string } | null = null;
    for (const c of classified) {
      if (c.msg.reactions.length > 0 && !used.has(c) && textOf(c) !== null) {
        if (!hearted || c.msg.reactions.length > hearted.n) {
          hearted = { c, n: c.msg.reactions.length, reactor: c.msg.reactions[0].actor };
        }
      }
    }
    if (hearted) {
      add(hearted.c, hearted.reactor === me ? '내가 하트를 눌렀어요' : '상대가 하트를 눌렀어요', 'heart');
    } else {
      const kw = classified.find((c) => {
        const t = textOf(c);
        return t !== null && !used.has(c) && AFFECTION_KEYWORDS.some((k) => t.includes(k));
      });
      if (kw) add(kw, '마음이 드러난 말', 'affection');
    }
  }

  // 4) 장문 — 가장 공들여 길게 쓴 말(40자 이상일 때만).
  {
    let longest: ClassifiedMessage | null = null;
    for (const c of classified) {
      const t = textOf(c);
      if (t !== null && !used.has(c) && t.length >= 40) {
        if (!longest || t.length > (textOf(longest) as string).length) longest = c;
      }
    }
    if (longest) add(longest, '가장 공들여 쓴 말', 'longMessage');
  }

  return out.slice(0, 4);
}
