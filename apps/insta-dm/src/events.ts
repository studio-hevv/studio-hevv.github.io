// 측정할 수 있는 이벤트의 전부. 앱과 측정 프레임이 같은 목록을 쓴다.
import type { IngestFailReason } from './analysis/errors';

export type UploadFailReason = IngestFailReason | 'too_large' | 'unknown';

/** 마지막 방문일부터 며칠 만인지. unknown은 저장소가 막힌 때. */
export type Since = 'first' | 'same_day' | 'd1_6' | 'd7_27' | 'd28_plus' | 'unknown';

/** 내 파일의 결과를 몇 번째로, 어떻게 다시 본 것인지. 위에서부터 먼저 맞는 것 하나. */
export type Run = 'first' | 'later_day' | 'new_upload' | 'other_partner' | 'same_partner' | 'same_day' | 'unknown';

export type AnalyticsEvent =
  | { name: 'visit'; since: Since }
  | { name: 'revisit' }
  | { name: 'upload_success' }
  | { name: 'upload_fail'; reason: UploadFailReason }
  | { name: 'result_view'; run: Run }
  | { name: 'reuse' }
  | { name: 'sample_view' }
  | { name: 'price_click' }
  | { name: 'promo_view' }
  | { name: 'promo_click' };

/** 측정은 이 주소에서만 켠다. */
export const MEASURED_HOST = 'studio-hevv.com';

const NAMES: Record<AnalyticsEvent['name'], true> = {
  visit: true,
  revisit: true,
  upload_success: true,
  upload_fail: true,
  result_view: true,
  reuse: true,
  sample_view: true,
  price_click: true,
  promo_view: true,
  promo_click: true,
};

const REASONS: Record<UploadFailReason, true> = {
  not_a_zip: true,
  too_many_files: true,
  too_large_unzipped: true,
  html_export: true,
  no_messages: true,
  json_parse: true,
  no_partners: true,
  too_large: true,
  unknown: true,
};

const SINCE: Record<Since, true> = { first: true, same_day: true, d1_6: true, d7_27: true, d28_plus: true, unknown: true };

const RUNS: Record<Run, true> = {
  first: true,
  later_day: true,
  new_upload: true,
  other_partner: true,
  same_partner: true,
  same_day: true,
  unknown: true,
};

/** 값이 붙는 이벤트와 그 값의 전부. 나머지 이벤트는 이름만 간다. */
const VALUES: { [name: string]: { key: string; list: object } | undefined } = {
  visit: { key: 'since', list: SINCE },
  upload_fail: { key: 'reason', list: REASONS },
  result_view: { key: 'run', list: RUNS },
};

const has = (list: object, key: unknown): boolean => typeof key === 'string' && Object.prototype.hasOwnProperty.call(list, key);

/** 받은 값에서 허용한 것만 골라 새 객체를 만든다. 목록에 없으면 null. */
export function parseEvent(value: unknown): AnalyticsEvent | null {
  if (typeof value !== 'object' || value === null) return null;
  const input = value as Record<string, unknown>;
  const { name } = input;
  if (!has(NAMES, name)) return null;
  const allowed = VALUES[name as string];
  if (!allowed) return { name } as AnalyticsEvent;
  const detail = input[allowed.key];
  return has(allowed.list, detail) ? ({ name, [allowed.key]: detail } as unknown as AnalyticsEvent) : null;
}
