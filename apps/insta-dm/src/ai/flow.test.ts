// @vitest-environment jsdom
// 실제 index.html 과 main.ts 로: 동의 전에는 요청이 없고, 동의하면 한 번만 보낸다.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';

const dir = resolve(__dirname, '../..');
const messages = Array.from({ length: 20 }, (_, i) => ({ sender: i % 2 ? '서준' : '하늘', timestampMs: 1_700_000_000_000 + i * 60_000, content: `하늘 서준 메시지 ${i}`, reactions: [], hasPhoto: false }));

vi.mock('../load', () => ({
  FAIL_MESSAGES: {},
  loadExport: async () => ({
    ok: true,
    data: {
      me: '하늘',
      partners: [{ id: 'seojun_1', name: '서준', handle: 'seojun', messageCount: 20, myCount: 10, theirCount: 10, analyzable: true, lastTs: 1_700_001_000_000 }],
      threads: { seojun_1: { folder: 'seojun_1', title: '서준', participants: ['하늘', '서준'], messages } },
    },
  }),
}));

const send = vi.fn(
  async (_url: string, _init: RequestInit) =>
    new Response(JSON.stringify({ ok: true, concern: 'violence' }))
);
const click = (selector: string) => document.querySelector<HTMLElement>(selector)!.click();
const settle = () => new Promise((done) => setTimeout(done, 0));

beforeAll(async () => {
  document.body.innerHTML = readFileSync(resolve(dir, 'index.html'), 'utf8').match(/<body[^>]*>([\s\S]*)<\/body>/)![1];
  vi.stubGlobal('__AI_ENDPOINT__', 'https://ai.test/interpret');
  vi.stubGlobal('fetch', send);
  window.scrollTo = () => {};
  Element.prototype.scrollIntoView = () => {};
  await import('../main');
});

describe('AI 해석 흐름', () => {
  // 손가락·마우스로 누른 click 은 detail 이 1 이상이다.
  const tap = (selector: string) => document.querySelector(selector)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  const rest = () => new Promise((done) => setTimeout(done, 650));

  it('동의 전 요청 0건, 동의 후 1건, 정황이 보이면 점수 대신 도움받을 곳', async () => {
    const input = document.querySelector<HTMLInputElement>('#file')!;
    Object.defineProperty(input, 'files', { value: [new File(['x'], 'a.zip')], configurable: true });
    input.dispatchEvent(new Event('change'));
    await settle();
    click('#partners button');
    click('[data-relation="crush"]');
    click('#confirm-relation');
    expect(document.querySelector('.score')).not.toBeNull();
    // 화면이 바뀐 직후의 두 번째 누르기는 990원 버튼에 닿지 않는다.
    const opened = () => document.querySelector('dialog[open], dialog[data-shown]') !== null;
    const showModal = vi.fn();
    HTMLDialogElement.prototype.showModal = showModal;
    tap('#price');
    expect(showModal).not.toHaveBeenCalled();
    await rest();
    tap('#price');
    expect(showModal).toHaveBeenCalledOnce();
    expect(opened()).toBe(false);
    click('#ai-start');
    expect(document.querySelector('#consent-ok')).not.toBeNull();
    click('#consent-cancel');
    expect(send).not.toHaveBeenCalled();

    click('#ai-start');
    click('#consent-send');
    click('#consent-age');
    expect(send).not.toHaveBeenCalled();
    click('#consent-ok');
    click('#consent-ok');
    await settle();
    await settle();
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][1].body).not.toMatch(/하늘|서준|seojun/);
    expect(document.querySelector('#support')).not.toBeNull();
    expect(document.querySelector('.score')).toBeNull();
    expect(document.querySelector('.hook')).toBeNull();
    expect(document.querySelector('#ai-start')).toBeNull();
  });
});
