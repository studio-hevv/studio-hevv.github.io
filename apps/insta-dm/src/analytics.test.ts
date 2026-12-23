import { describe, it, expect } from 'vitest';
import { createTracker } from './analytics';
import { parseEvent } from './events';
import { pageContext, startGaFrame } from './gaFrame';

const ORIGIN = 'https://studio-hevv.com';

function fakeApp(hostname = 'studio-hevv.com') {
  const posted: unknown[] = [];
  const appended: any[] = [];
  let onLoad = () => {};
  const win: any = {
    location: { hostname, origin: `https://${hostname}` },
    document: {
      createElement: () => ({
        setAttribute: () => {},
        addEventListener: (_: string, fn: () => void) => (onLoad = fn),
        contentWindow: { postMessage: (data: unknown, target: string) => posted.push([data, target]) },
      }),
      body: { appendChild: (e: unknown) => appended.push(e) },
    },
  };
  return { win, posted, appended, load: () => onLoad() };
}

function fakeFrame(hostname = 'studio-hevv.com', search = '', referrer = '') {
  const scripts: any[] = [];
  let receive = (_: unknown) => {};
  const parent = { location: { search }, document: { referrer } };
  const win: any = {
    location: { hostname, origin: ORIGIN },
    parent,
    addEventListener: (type: string, fn: (m: unknown) => void) => type === 'message' && (receive = fn),
    document: { readyState: 'complete', createElement: () => ({}), head: { appendChild: (e: unknown) => scripts.push(e) } },
  };
  const commands = () => (win.dataLayer ?? []).map((a: IArguments) => [...a]);
  const send = (data: unknown, from: { origin?: string; source?: unknown } = {}) =>
    receive({ data, origin: ORIGIN, source: parent, ...from });
  return { win, scripts, commands, send, events: () => commands().filter((c: unknown[]) => c[0] === 'event') };
}

describe('앱 쪽 트래커', () => {
  it.each(['localhost', '127.0.0.1', 'studio-hevv.github.io', 'preview.studio-hevv.com'])('%s 에서는 프레임을 만들지 않는다', (host) => {
    const app = fakeApp(host);
    createTracker('G-TEST', app.win)({ name: 'visit' });
    expect(app.appended).toEqual([]);
  });

  it('측정 ID가 비면 아무것도 만들지 않는다', () => {
    const app = fakeApp();
    createTracker('', app.win)({ name: 'visit' });
    expect(app.appended).toEqual([]);
  });

  it('프레임이 뜬 뒤 허용한 값만 같은 출처로 넘긴다', () => {
    const app = fakeApp();
    const track = createTracker('G-TEST', app.win);
    track({ name: 'visit', partnerName: '홍길동' } as any);
    track({ name: 'upload_fail', reason: 'html_export', fileName: '비밀.zip' } as any);
    track({ name: 'upload_fail', reason: '비밀.zip' } as any);
    track({ name: '홍길동' } as any);
    expect(app.posted).toEqual([]);
    app.load();
    track({ name: 'price_click' });
    expect(app.appended).toHaveLength(1);
    expect(app.appended[0].src).toBe('/insta-dm/ga/');
    expect(app.posted).toEqual([
      [{ name: 'visit' }, ORIGIN],
      [{ name: 'upload_fail', reason: 'html_export' }, ORIGIN],
      [{ name: 'price_click' }, ORIGIN],
    ]);
  });

  it('프레임을 만들지 못해도 예외를 내지 않는다', () => {
    const app = fakeApp();
    app.win.document.createElement = () => {
      throw new Error('blocked');
    };
    expect(() => createTracker('G-TEST', app.win)({ name: 'visit' })).not.toThrow();
  });
});

describe('parseEvent', () => {
  it.each([null, 'visit', 7, {}, { name: 'toString' }, { name: '__proto__' }, { name: ['visit'] }, { name: 'upload_fail' }, { name: 'upload_fail', reason: 'constructor' }])(
    '%j 는 버린다',
    (value) => expect(parseEvent(value)).toBeNull()
  );
});

describe('AI 이벤트', () => {
  it('정한 이름과 사유 코드만 남긴다', () => {
    for (const name of ['ai_click', 'ai_consent', 'ai_success']) {
      expect(parseEvent({ name, reason: '대화 내용', result: 'AI의 답' })).toEqual({ name });
    }
    expect(parseEvent({ name: 'ai_fail', reason: 'daily_budget', body: '대화' })).toEqual({ name: 'ai_fail', reason: 'daily_budget' });
    for (const reason of [undefined, '대화 내용', 'html_export', 'toString']) expect(parseEvent({ name: 'ai_fail', reason })).toBeNull();
    const frame = fakeFrame();
    startGaFrame('G-TEST', frame.win);
    frame.send({ name: 'ai_fail', reason: 'refused', text: '대화' });
    expect(frame.events()).toEqual([['event', 'insta_dm_ai_fail', { app_surface: 'web', reason: 'refused' }]]);
  });
});

describe('측정 프레임', () => {
  it('GA로 가는 명령에는 허용한 이름과 값만 있다', () => {
    const frame = fakeFrame();
    startGaFrame('G-TEST', frame.win);
    frame.send({ name: 'upload_success', score: 87, partnerName: '홍길동' });
    frame.send({ name: 'upload_fail', reason: 'json_parse', fileName: '비밀.zip' });
    frame.send({ name: 'upload_fail', reason: '홍길동' });
    frame.send({ name: 'result_view' });
    frame.send({ name: 'sample_view' });
    frame.send({ name: 'page_view', page_title: '홍길동' });
    frame.send({ name: 'visit' }, { origin: 'https://evil.example' });
    frame.send({ name: 'visit' }, { source: {} });

    expect(frame.events()).toEqual([
      ['event', 'insta_dm_upload_success', { app_surface: 'web' }],
      ['event', 'insta_dm_upload_fail', { app_surface: 'web', reason: 'json_parse' }],
      ['event', 'insta_dm_result_view', { app_surface: 'web' }],
      ['event', 'insta_dm_sample_view', { app_surface: 'web' }],
    ]);
    const commands = frame.commands();
    expect(commands.map((c: unknown[]) => c[0]).filter((n: string) => n !== 'event')).toEqual(['consent', 'set', 'js', 'config']);
    expect(commands.find((c: unknown[]) => c[0] === 'config')[2]).toEqual({
      page_location: 'https://studio-hevv.com/insta-dm/',
      page_title: '인스타 DM 분석',
      page_referrer: '',
      app_surface: 'web',
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_domain: 'none',
      cookie_path: '/insta-dm/',
    });
    expect(frame.scripts.map((s) => s.src)).toEqual(['https://www.googletagmanager.com/gtag/js?id=G-TEST']);
  });

  it('프레임이 다 뜨기 전에는 gtag.js를 붙이지 않는다', () => {
    const frame = fakeFrame();
    frame.win.document.readyState = 'loading';
    let onLoad = () => {};
    const listen = frame.win.addEventListener;
    frame.win.addEventListener = (type: string, fn: any) => (type === 'load' ? (onLoad = fn) : listen(type, fn));
    startGaFrame('G-TEST', frame.win);
    expect(frame.scripts).toEqual([]);
    onLoad();
    expect(frame.scripts).toHaveLength(1);
  });

  it('localhost에서는 gtag를 부르지 않는다', () => {
    const frame = fakeFrame('localhost');
    startGaFrame('G-TEST', frame.win);
    expect(frame.scripts).toEqual([]);
    expect(frame.commands()).toEqual([]);
  });

  it('프레임이 아니라 직접 연 페이지에서는 아무것도 하지 않는다', () => {
    const frame = fakeFrame();
    frame.win.parent = frame.win;
    startGaFrame('G-TEST', frame.win);
    expect(frame.scripts).toEqual([]);
  });

  it('utm은 정해진 형식만, 유입 주소는 도메인까지만 가져온다', () => {
    expect(pageContext('?utm_source=naver&utm_medium=%ED%99%8D&utm_campaign=A%20B&q=secret#x', 'https://example.com/u/name?q=secret')).toEqual({
      page_location: 'https://studio-hevv.com/insta-dm/',
      page_title: '인스타 DM 분석',
      page_referrer: 'https://example.com/',
      campaign_source: 'naver',
    });
    expect(pageContext(`?utm_source=${'a'.repeat(41)}`, 'android-app://com.example').page_referrer).toBe('');
  });
});
