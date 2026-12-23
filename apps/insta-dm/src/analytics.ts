// 측정 이벤트는 전부 이 모듈을 지난다. 아래 타입에 있는 것만 보낼 수 있어서,
// 대화 원문·상대 이름·파일 이름·점수는 이벤트에 실을 자리가 없다.
import { GA_MEASUREMENT_ID } from './config';
import type { IngestFailReason } from './analysis/errors';

export type UploadFailReason = IngestFailReason | 'too_large' | 'unknown';

export type AnalyticsEvent =
  | { name: 'visit' }
  | { name: 'upload_success' }
  | { name: 'upload_fail'; reason: UploadFailReason }
  | { name: 'result_view' }
  | { name: 'price_click' };

type Gtag = (...args: unknown[]) => void;

export function createTracker(id: string, win: Window & typeof globalThis): (event: AnalyticsEvent) => void {
  if (!id) return () => {};
  const w = win as typeof win & { dataLayer?: unknown[] };
  const queue = (w.dataLayer ??= []);
  // gtag.js는 배열이 아니라 arguments 객체만 명령으로 처리한다.
  const gtag: Gtag = function () {
    queue.push(arguments);
  };
  gtag('js', new Date());
  gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const script = w.document.createElement('script');
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  w.document.head.appendChild(script);

  return (event) => {
    const params = event.name === 'upload_fail' ? { reason: event.reason } : {};
    gtag('event', `insta_dm_${event.name}`, params);
  };
}

export const ANALYTICS_ENABLED = GA_MEASUREMENT_ID !== '';

let tracker: ((event: AnalyticsEvent) => void) | undefined;
export function track(event: AnalyticsEvent): void {
  tracker ??= createTracker(GA_MEASUREMENT_ID, window);
  tracker(event);
}
