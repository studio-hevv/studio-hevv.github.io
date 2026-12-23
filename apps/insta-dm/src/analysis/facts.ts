import type { Thread } from './types';
import type { FactHighlight } from './report-types';
import { fmtDays } from './fmt';

function hourLabel(h: number): string {
  if (h < 6) return `새벽 ${h === 0 ? 12 : h}시`;
  if (h < 12) return `아침 ${h}시`;
  if (h === 12) return '낮 12시';
  if (h < 18) return `오후 ${h - 12}시`;
  return `밤 ${h - 12}시`;
}

export function computeFacts(thread: Thread): FactHighlight[] {
  const msgs = thread.messages;
  const n = msgs.length;
  const facts: FactHighlight[] = [{ key: 'total', label: '총 메시지', value: `${n}개` }];
  if (n === 0) return facts;

  const first = msgs[0].timestampMs;
  const last = msgs[n - 1].timestampMs;
  facts.push({ key: 'span', label: '대화한 기간', value: fmtDays(last - first) });

  // 최장 공백
  let maxGap = 0;
  for (let i = 1; i < n; i++) maxGap = Math.max(maxGap, msgs[i].timestampMs - msgs[i - 1].timestampMs);
  facts.push({ key: 'longestGap', label: '최장 연락 공백', value: fmtDays(maxGap) });

  // 가장 활발한 시간대(로컬)
  const hours = new Array(24).fill(0);
  for (const msg of msgs) hours[new Date(msg.timestampMs).getHours()]++;
  let peak = 0;
  for (let h = 1; h < 24; h++) if (hours[h] > hours[peak]) peak = h;
  facts.push({ key: 'peakHour', label: '가장 활발한 시간대', value: hourLabel(peak) });

  return facts;
}
