// 측정할 수 있는 이벤트의 전부. 앱과 측정 프레임이 같은 목록을 쓴다.
import type { IngestFailReason } from './analysis/errors';

export type UploadFailReason = IngestFailReason | 'too_large' | 'unknown';

export type AnalyticsEvent =
  | { name: 'visit' }
  | { name: 'upload_success' }
  | { name: 'upload_fail'; reason: UploadFailReason }
  | { name: 'result_view' }
  | { name: 'sample_view' }
  | { name: 'price_click' };

/** 측정은 이 주소에서만 켠다. */
export const MEASURED_HOST = 'studio-hevv.com';

const NAMES: Record<AnalyticsEvent['name'], true> = {
  visit: true,
  upload_success: true,
  upload_fail: true,
  result_view: true,
  sample_view: true,
  price_click: true,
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

const has = (list: object, key: unknown): boolean => typeof key === 'string' && Object.prototype.hasOwnProperty.call(list, key);

/** 받은 값에서 허용한 것만 골라 새 객체를 만든다. 목록에 없으면 null. */
export function parseEvent(value: unknown): AnalyticsEvent | null {
  if (typeof value !== 'object' || value === null) return null;
  const { name, reason } = value as { name?: unknown; reason?: unknown };
  if (!has(NAMES, name)) return null;
  if (name !== 'upload_fail') return { name } as AnalyticsEvent;
  return has(REASONS, reason) ? { name, reason: reason as UploadFailReason } : null;
}
