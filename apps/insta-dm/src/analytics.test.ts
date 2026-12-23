import { describe, it, expect } from 'vitest';
import { createTracker } from './analytics';

function fakeWindow() {
  const appended: any[] = [];
  const win: any = { document: { createElement: () => ({}), head: { appendChild: (e: unknown) => appended.push(e) } } };
  return { win, appended };
}

describe('createTracker', () => {
  it('측정 ID가 비면 스크립트도 dataLayer도 만들지 않는다', () => {
    const { win, appended } = fakeWindow();
    const track = createTracker('', win);
    track({ name: 'visit' });
    track({ name: 'price_click' });
    expect(appended).toEqual([]);
    expect(win.dataLayer).toBeUndefined();
  });

  it('ID가 있으면 이벤트 이름과 실패 사유 코드만 보낸다', () => {
    const { win, appended } = fakeWindow();
    const track = createTracker('G-TEST', win);
    track({ name: 'upload_fail', reason: 'html_export' });
    track({ name: 'result_view' });
    const events = win.dataLayer.map((a: IArguments) => [...a]).filter((a: unknown[]) => a[0] === 'event');
    expect(events).toEqual([
      ['event', 'insta_dm_upload_fail', { reason: 'html_export' }],
      ['event', 'insta_dm_result_view', {}],
    ]);
    expect(appended[0].src).toBe('https://www.googletagmanager.com/gtag/js?id=G-TEST');
  });
});
