// 숨은 측정 프레임 안에서 gtag를 설정한다. GA로 가는 값은 이 파일에 적힌 것과
// gtag가 기기에서 스스로 읽는 것(브라우저·화면·언어 등)뿐이다.
import { MEASURED_HOST, parseEvent } from './events';

/** 옛 토스 앱 데이터와 구분하는 고정 값. */
export const APP_SURFACE = 'web';
export const PAGE_LOCATION = 'https://studio-hevv.com/insta-dm/';
export const PAGE_TITLE = '인스타 DM 분석';

const UTM = { utm_source: 'campaign_source', utm_medium: 'campaign_medium', utm_campaign: 'campaign_name' };
const UTM_VALUE = /^[a-z0-9_.-]{1,40}$/;

/** 앱 주소에서는 형식에 맞는 utm만, 유입 주소에서는 도메인까지만 가져온다. */
export function pageContext(search: string, referrer: string): Record<string, string> {
  const context: Record<string, string> = { page_location: PAGE_LOCATION, page_title: PAGE_TITLE, page_referrer: '' };
  const query = new URLSearchParams(search);
  for (const [utm, field] of Object.entries(UTM)) {
    const value = query.get(utm);
    if (value && UTM_VALUE.test(value)) context[field] = value;
  }
  try {
    const from = new URL(referrer);
    if (from.protocol === 'https:' || from.protocol === 'http:') context.page_referrer = `${from.origin}/`;
  } catch {
    // referrer가 없거나 주소가 아니면 보내지 않는다.
  }
  return context;
}

export function startGaFrame(id: string, win: Window & typeof globalThis): void {
  if (!id || win.location.hostname !== MEASURED_HOST || win.parent === win) return;
  const w = win as typeof win & { dataLayer?: unknown[] };
  const queue = (w.dataLayer ??= []);
  // gtag.js는 배열이 아니라 arguments 객체만 명령으로 처리한다.
  const gtag: (...args: unknown[]) => void = function () {
    queue.push(arguments);
  };

  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  gtag('set', 'ads_data_redaction', true);
  gtag('js', new Date());
  gtag('config', id, {
    ...pageContext(win.parent.location.search, win.parent.document.referrer),
    app_surface: APP_SURFACE,
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // 쿠키는 이 주소의 /insta-dm/ 아래에만 둔다.
    cookie_domain: 'none',
    cookie_path: '/insta-dm/',
  });

  win.addEventListener('message', (message: MessageEvent) => {
    if (message.origin !== win.location.origin || message.source !== win.parent) return;
    const event = parseEvent(message.data);
    if (!event) return;
    const reason = event.name === 'upload_fail' ? { reason: event.reason } : {};
    gtag('event', `insta_dm_${event.name}`, { app_surface: APP_SURFACE, ...reason });
  });

  const load = () => {
    const script = win.document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    win.document.head.appendChild(script);
  };
  // 프레임이 다 뜬 뒤에 부른다. 구글 응답이 늦어도 앱 페이지의 로딩이 끝나지 않는 일이 없게 한다.
  if (win.document.readyState === 'complete') load();
  else win.addEventListener('load', load, { once: true });
}
