/**
 * GA4 측정 ID. 비어 있으면 아무것도 전송하지 않는다.
 * studio-hevv.com에서만 보낸다(localhost·미리보기 제외).
 * 바꾸면 `npm run build`로 다시 빌드해야 한다(CSP와 처리방침 문구가 함께 바뀐다).
 */
export const GA_MEASUREMENT_ID: string = 'G-01L4QRGE3W';

/**
 * AI 해석 서버(비공개 저장소 studio-hevv/ait-apps 의 apps/insta-dm). 동의한 뒤에만 부르고,
 * 앱 페이지 CSP 의 connect-src 는 이 주소 하나만 연다.
 */
export const AI_SERVER_URL = 'https://asia-northeast3-hevv-ait-apps.cloudfunctions.net/instadm-interpret';
