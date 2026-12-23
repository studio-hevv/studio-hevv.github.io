// 파일 없이 보는 예시 결과의 가짜 대화. 실제 사람의 데이터가 아니며, 결과는 같은 분석 엔진으로 계산한다.
import type { NormalizedMessage, Thread } from './analysis/types';

export const SAMPLE_ME = '나';
export const SAMPLE_PARTNER = '새봄';

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

export function sampleThread(): Thread {
  const messages: NormalizedMessage[] = [];
  const start = new Date(2026, 8, 1, 21, 0).getTime();
  for (let day = 0; day < 40; day++) {
    const iStart = day % 3 !== 0; // 사흘에 두 번은 내가 먼저
    const [a, b] = iStart ? [SAMPLE_ME, SAMPLE_PARTNER] : [SAMPLE_PARTNER, SAMPLE_ME];
    const at = start + day * 2 * DAY + (day % 5) * 17 * MIN;
    const push = (sender: string, afterMin: number, content: string, hearted = false) =>
      messages.push({
        sender,
        timestampMs: at + afterMin * MIN,
        content,
        hasPhoto: false,
        reactions: hearted ? [{ reaction: '❤', actor: sender === SAMPLE_ME ? SAMPLE_PARTNER : SAMPLE_ME }] : [],
      });
    push(a, 0, '오늘 뭐 했어?');
    push(b, b === SAMPLE_ME ? 2 : 14, '그냥 집에 있었어', day % 4 === 0);
    push(a, 20, '주말에 시간 돼?');
    push(b, b === SAMPLE_ME ? 22 : 41, '응 될 것 같아');
    if (iStart) push(SAMPLE_ME, 45, '좋아 그때 보자');
  }
  return { folder: 'sample', title: SAMPLE_PARTNER, participants: [SAMPLE_ME, SAMPLE_PARTNER], messages };
}
