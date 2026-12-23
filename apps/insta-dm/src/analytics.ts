// 측정 이벤트는 전부 이 모듈을 지난다. 구글 스크립트는 앱 페이지에 넣지 않고
// 숨은 프레임(/insta-dm/ga/)에서 실행한다. 프레임 문서에는 대화·이름·파일이 없고 앱이 넘기는 것은
// events.ts의 값뿐이다. 다만 같은 출처라 브라우저가 앱 문서 접근을 막지는 않는다.
import { GA_MEASUREMENT_ID } from './config';
import { MEASURED_HOST, parseEvent, type AnalyticsEvent } from './events';

export type { AiFailReason, AnalyticsEvent, UploadFailReason } from './events';

export const FRAME_PATH = '/insta-dm/ga/';

export function createTracker(id: string, win: Window & typeof globalThis): (event: AnalyticsEvent) => void {
  if (!id || win.location.hostname !== MEASURED_HOST) return () => {};
  let frame: HTMLIFrameElement | undefined;
  let ready = false;
  const waiting: AnalyticsEvent[] = [];
  const post = (event: AnalyticsEvent) => frame?.contentWindow?.postMessage(event, win.location.origin);

  function open(): void {
    frame = win.document.createElement('iframe');
    frame.className = 'ga-frame';
    frame.title = '방문 분석';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    // 프레임이 앱 주소(쿼리 포함)를 referrer로 보지 않게 한다.
    frame.referrerPolicy = 'no-referrer';
    frame.addEventListener('load', () => {
      ready = true;
      for (const event of waiting.splice(0)) post(event);
    });
    frame.src = FRAME_PATH;
    win.document.body.appendChild(frame);
  }

  return (input) => {
    // 측정이 실패해도 앱은 그대로 동작해야 한다.
    try {
      const event = parseEvent(input);
      if (!event) return;
      if (!frame) open();
      if (ready) post(event);
      else waiting.push(event);
    } catch {
      // 버린다.
    }
  };
}

export const ANALYTICS_ENABLED = GA_MEASUREMENT_ID !== '';

let tracker: ((event: AnalyticsEvent) => void) | undefined;
export function track(event: AnalyticsEvent): void {
  tracker ??= createTracker(GA_MEASUREMENT_ID, window);
  tracker(event);
}
