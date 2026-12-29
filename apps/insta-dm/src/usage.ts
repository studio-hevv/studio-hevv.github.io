// 다시 와서 또 쓰는지 세기 위한 기록. 브라우저에는 날짜 두 개(마지막 방문일, 마지막 분석일)만 둔다.
// 파일·상대가 같은지는 이 탭의 메모리에서만 비교하고, 밖으로는 events.ts의 구간 값만 나간다.
import { ANALYTICS_ENABLED } from './analytics';
import type { AnalyticsEvent, Run, Since } from './events';

const KEY = 'insta-dm:days';
const DAY = /^\d{4}-\d{2}-\d{2}$/;

interface Days {
  visit?: string;
  used?: string;
}

/** 기기 시간대의 오늘(YYYY-MM-DD) */
function dayOf(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** 저장소를 쓸 수 없으면 null. 처음 온 것과 구분한다. */
function read(): Days | null {
  let text: string | null;
  try {
    text = localStorage.getItem(KEY);
  } catch {
    return null;
  }
  try {
    const { visit, used } = (JSON.parse(text ?? '{}') ?? {}) as Record<string, unknown>;
    const day = (value: unknown) => (typeof value === 'string' && DAY.test(value) ? value : undefined);
    return { visit: day(visit), used: day(used) };
  } catch {
    return {};
  }
}

function write(days: Days): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(days));
  } catch {
    // 저장이 막힌 브라우저에서는 재방문을 알 수 없다.
  }
}

export function sinceBand(last: string, today: string): Since {
  const gap = Math.round((Date.parse(today) - Date.parse(last)) / 86_400_000);
  if (!(gap >= 0)) return 'unknown'; // 기기 날짜가 뒤로 갔거나 없는 날짜
  if (gap === 0) return 'same_day';
  if (gap < 7) return 'd1_6';
  return gap < 28 ? 'd7_27' : 'd28_plus';
}

/** 페이지를 열 때 한 번. 이미 분석해 본 사람이 다른 날 다시 왔으면 revisit을 더한다(하루 한 번). */
export function visitEvents(now = new Date()): AnalyticsEvent[] {
  if (!ANALYTICS_ENABLED) return [];
  const today = dayOf(now);
  const days = read();
  if (!days) return [{ name: 'visit', since: 'unknown' }];
  write({ ...days, visit: today });
  const since = days.visit ? sinceBand(days.visit, today) : 'first';
  const later = since !== 'first' && since !== 'same_day' && since !== 'unknown';
  return [{ name: 'visit', since }, ...(later && days.used ? [{ name: 'revisit' } as const] : [])];
}

/** 이 탭에서 바로 앞에 본 결과. 상대 번호는 메모리에만 있다. */
let previous: { upload: number; partner: string } | null = null;

/** 내 파일의 결과를 볼 때마다. 다른 날 다시 분석했으면 reuse를 더한다(하루 한 번). */
export function resultEvents(upload: number, partner: string, now = new Date()): AnalyticsEvent[] {
  if (!ANALYTICS_ENABLED) return [];
  const before = previous;
  previous = { upload, partner };
  const today = dayOf(now);
  const days = read();
  if (days) write({ ...days, used: today });

  const since = days?.used ? sinceBand(days.used, today) : null;
  const later = since !== null && since !== 'same_day' && since !== 'unknown';
  let run: Run;
  if (later) run = 'later_day';
  else if (before) run = before.upload !== upload ? 'new_upload' : before.partner !== partner ? 'other_partner' : 'same_partner';
  else if (since === 'same_day') run = 'same_day';
  else run = days && since === null ? 'first' : 'unknown';
  return [{ name: 'result_view', run }, ...(later ? [{ name: 'reuse' } as const] : [])];
}
