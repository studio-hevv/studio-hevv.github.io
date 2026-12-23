import { defineConfig, type Plugin } from 'vite';
import { resolve } from 'node:path';
import { GA_MEASUREMENT_ID } from './src/config';

const analyticsOn = GA_MEASUREMENT_ID !== '';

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
 * 배포 페이지의 CSP. 분석 도구가 꺼져 있으면 connect-src 'none'이라
 * 페이지가 어떤 데이터도 보낼 수 없다. 개발 서버에는 넣지 않는다(HMR이 막힌다).
 */
function contentSecurityPolicy(): Plugin {
  const ga = 'https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com';
  const policy = [
    "default-src 'self'",
    analyticsOn ? "script-src 'self' https://*.googletagmanager.com" : "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    analyticsOn ? `img-src 'self' data: ${ga}` : "img-src 'self' data:",
    analyticsOn ? `connect-src ${ga}` : "connect-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' },
    ],
  };
}

// 산출물은 저장소의 insta-dm/ 에 커밋한다(GitHub Pages가 main을 그대로 게시).
export default defineConfig({
  base: '/insta-dm/',
  plugins: [analyticsCopy(), contentSecurityPolicy()],
  build: {
    outDir: '../../insta-dm',
    emptyOutDir: true,
    modulePreload: { polyfill: false },
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        terms: resolve(__dirname, 'terms/index.html'),
        privacy: resolve(__dirname, 'privacy/index.html'),
      },
    },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
} as import('vite').UserConfig);
