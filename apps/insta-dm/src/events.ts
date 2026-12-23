// 측정할 수 있는 이벤트의 전부. 앱과 측정 프레임이 같은 목록을 쓴다.
import type { IngestFailReason } from './analysis/errors';

export type UploadFailReason = IngestFailReason | 'too_large' | 'unknown';

/** AI 해석이 안 된 이유. 서버의 코드와 같고, network 만 기기에서 붙인다. */
export type AiFailReason =
  | 'off'
  | 'person_limit'
  | 'daily_budget'
  | 'monthly_budget'
  | 'bad_request'
  | 'refused'
  | 'incomplete'
  | 'invalid'
  | 'unavailable'
  | 'network';

export type AnalyticsEvent =
  | { name: 'visit' }
  | { name: 'upload_success' }
  | { name: 'upload_fail'; reason: UploadFailReason }
  | { name: 'result_view' }
  | { name: 'sample_view' }
  | { name: 'price_click' }
  | { name: 'ai_click' }
  | { name: 'ai_consent' }
  | { name: 'ai_success' }
  | { name: 'ai_fail'; reason: AiFailReason };

/** 측정은 이 주소에서만 켠다. */
export const MEASURED_HOST = 'studio-hevv.com';

const NAMES: Record<AnalyticsEvent['name'], true> = {
  visit: true,
  upload_success: true,
  upload_fail: true,
  result_view: true,
  sample_view: true,
  price_click: true,
  ai_click: true,
  ai_consent: true,
  ai_success: true,
  ai_fail: true,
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

const AI_REASONS: Record<AiFailReason, true> = {
  off: true,
  person_limit: true,
  daily_budget: true,
  monthly_budget: true,
  bad_request: true,
  refused: true,
  incomplete: true,
  invalid: true,
  unavailable: true,
  network: true,
};

const has = (list: object, key: unknown): boolean => typeof key === 'string' && Object.prototype.hasOwnProperty.call(list, key);

/** 받은 값에서 허용한 것만 골라 새 객체를 만든다. 목록에 없으면 null. */
export function parseEvent(value: unknown): AnalyticsEvent | null {
  if (typeof value !== 'object' || value === null) return null;
  const { name, reason } = value as { name?: unknown; reason?: unknown };
  if (!has(NAMES, name)) return null;
  const reasons = name === 'upload_fail' ? REASONS : name === 'ai_fail' ? AI_REASONS : null;
  if (!reasons) return { name } as AnalyticsEvent;
  return has(reasons, reason) ? ({ name, reason } as AnalyticsEvent) : null;
}
