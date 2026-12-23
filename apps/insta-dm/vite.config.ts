import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { AI_SERVER_URL, GA_MEASUREMENT_ID } from './src/config';

const analyticsOn = GA_MEASUREMENT_ID !== '';

// 미리보기(가짜 AI 서버)만 주소를 바꾼다. 게시 폴더를 덮어쓰지 않게 둘은 함께 준다.
const aiEndpoint = process.env.AI_ENDPOINT || AI_SERVER_URL;
const previewOut = process.env.PREVIEW_OUT;
if (process.env.AI_ENDPOINT && !previewOut) throw new Error('AI_ENDPOINT 는 PREVIEW_OUT 과 함께 쓴다');

/** HTML의 <!--analytics:on|off--> … <!--/analytics--> 블록 중 설정에 맞는 쪽만 남긴다. */
function analyticsCopy(): Plugin {
  return {
    name: 'analytics-copy',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) =>
        html.replace(/<!--analytics:(on|off)-->([\s\S]*?)<!--\/analytics-->/g, (_, when, body) =>
          (when === 'on') === analyticsOn ? body : ''
        ),
    },
  };
}

/**
 * 배포 페이지의 CSP. 약관·처리방침 문서는 connect-src 'none', 앱 문서는 AI 해석 서버 주소 하나만 연다.
 * 구글 주소는 측정 프레임(ga/)에만 연다. 프레임은 같은 출처라 앱 문서를 읽는 것까지 막지는 않는다. 개발 서버에는 넣지 않는다(HMR이 막힌다).
 */
function contentSecurityPolicy(): Plugin {
  const ga = 'https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com';
  const appPolicy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ];
  const framePolicy = [
    "default-src 'none'",
    analyticsOn ? "script-src 'self' https://www.googletagmanager.com" : "script-src 'self'",
    "style-src 'self'",
    analyticsOn ? `img-src ${ga}` : "img-src 'none'",
    analyticsOn ? `connect-src ${ga}` : "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ];
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: (_, ctx) => {
      const main = appPolicy.map((rule) => (rule === "connect-src 'none'" ? `connect-src ${aiEndpoint}` : rule));
      const policy =
        ctx.filename === resolve(__dirname, 'ga/index.html')
          ? framePolicy
          : ctx.filename === resolve(__dirname, 'index.html')
            ? main
            : appPolicy;
      return [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy.join('; ') }, injectTo: 'head-prepend' },
      ];
    },
  };
}

// 산출물은 저장소의 insta-dm/ 에 커밋한다(GitHub Pages가 main을 그대로 게시).
export default defineConfig({
  base: '/insta-dm/',
  plugins: [analyticsCopy(), contentSecurityPolicy()],
  define: { __AI_ENDPOINT__: JSON.stringify(aiEndpoint) },
  build: {
    outDir: previewOut ?? '../../insta-dm',
    emptyOutDir: true,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        terms: resolve(__dirname, 'terms/index.html'),
        privacy: resolve(__dirname, 'privacy/index.html'),
        ga: resolve(__dirname, 'ga/index.html'),
      },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
} as import('vite').UserConfig);
