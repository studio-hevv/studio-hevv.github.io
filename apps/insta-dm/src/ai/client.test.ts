// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { interpret, readOutcome, requestBody } from './client';
import { aiSection, consentScreen, supportBlock } from './view';
import type { Prepared } from './prepare';

vi.stubGlobal('__AI_ENDPOINT__', 'https://ai.test/interpret');

const EVIL = '<img src=x onerror=alert(1)> https://evil.test';
const result = { summary: EVIL, flow: EVIL, expressionMe: EVIL, expressionThem: EVIL, tips: [EVIL] };
const prepared = (count: number): Prepared => ({
  messages: Array.from({ length: count }, (_, i) => ({ s: i % 2 ? 'them' : 'me', t: i ? `메시지 ${i}` : EVIL })),
  total: count + 5,
  chars: count * 5,
  from: 0,
  to: 1,
});

describe('interpret', () => {
  it('동의 판·나이·관계·글만 text/plain 으로 보낸다', async () => {
    const send = vi.fn(async () => new Response(JSON.stringify({ ok: true, concern: 'none', result })));
    const body = requestBody('crush', [{ s: 'me', t: '안녕' }]);
    expect(await interpret(body, send as typeof fetch)).toEqual({ kind: 'result', result });
    expect(send).toHaveBeenCalledOnce();
    const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://ai.test/interpret');
    expect(init).toMatchObject({ method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect(JSON.parse(init.body as string)).toEqual({ consent: 1, over14: true, relation: 'crush', messages: [{ s: 'me', t: '안녕' }] });
  });

  it('연결 실패와 JSON 아닌 답', async () => {
    expect(await interpret('{}', (async () => Promise.reject(new Error('x'))) as typeof fetch)).toEqual({ kind: 'fail', reason: 'network' });
    expect(await interpret('{}', (async () => new Response('<html>', { status: 500 })) as typeof fetch)).toEqual({ kind: 'fail', reason: 'unavailable' });
  });

  it.each([
    null,
    {},
    { ok: true },
    { ok: true, concern: 'none', result: { ...result, summary: 1 } },
    { ok: true, concern: 'none', result: { ...result, tips: [] } },
    { ok: true, concern: 'none', result: { ...result, flow: 'x'.repeat(1_001) } },
    { ok: false, code: '<b>evil</b>' },
  ])('잘못된 답은 invalid: %j', (body) => {
    expect(readOutcome(body)).toEqual({ kind: 'fail', reason: 'invalid' });
  });

  it('정황과 서버 사유 코드', () => {
    expect(readOutcome({ ok: true, concern: 'violence' })).toEqual({ kind: 'support', concern: 'violence' });
    expect(readOutcome({ ok: false, code: 'daily_budget' })).toEqual({ kind: 'fail', reason: 'daily_budget' });
  });
});

describe('화면', () => {
  it('AI의 답과 미리보기는 글자로만 들어간다', () => {
    const shown = aiSection({ kind: 'result', result }, prepared(12), () => {});
    const consent = consentScreen(EVIL, prepared(12), () => {}, () => {});
    for (const node of [shown, consent]) {
      expect(node.querySelector('img, [onerror]')).toBeNull();
      expect(node.textContent).toContain(EVIL);
    }
    expect([...shown.querySelectorAll('a')]).toHaveLength(0);
    expect(shown.textContent).toContain('AI가 만든 해석이라 틀릴 수 있어요');
    expect(shown.textContent).toContain('17개 중 최근 12개');
  });

  it('두 칸을 모두 체크해야 보낼 수 있다', () => {
    const agree = vi.fn();
    const node = consentScreen('상대', prepared(12), agree, () => {});
    // 체크박스의 change 는 문서에 붙어 있어야 일어난다.
    document.body.replaceChildren(node);
    const send = node.querySelector<HTMLButtonElement>('#consent-ok')!;
    const boxes = node.querySelectorAll<HTMLInputElement>('input[type=checkbox]');
    expect([...boxes].map((box) => box.checked)).toEqual([false, false]);
    expect(send.disabled).toBe(true);
    send.click();
    boxes[0].click();
    expect(send.disabled).toBe(true);
    boxes[1].click();
    expect(send.disabled).toBe(false);
    send.click();
    expect(agree).toHaveBeenCalledOnce();
  });

  it('메시지가 적으면 버튼이 없다', () => {
    expect(aiSection({ kind: 'idle' }, prepared(3), () => {}).querySelector('button')).toBeNull();
    expect(aiSection({ kind: 'idle' }, prepared(10), () => {}).querySelector('#ai-start')).not.toBeNull();
  });

  it.each(['off', 'person_limit', 'daily_budget', 'monthly_budget', 'refused', 'incomplete', 'invalid', 'bad_request'] as const)(
    '%s: 이유와 무료 요약 안내만 있고 다시 보내기 버튼은 없다',
    (reason) => {
      const node = aiSection({ kind: 'fail', reason }, prepared(12), () => {});
      expect(node.textContent).toContain('무료 요약은 그대로');
      expect(node.querySelector('button')).toBeNull();
    }
  );

  it('연결 오류는 다시 해 볼 수 있다', () => {
    expect(aiSection({ kind: 'fail', reason: 'network' }, prepared(12), () => {}).querySelector('button')).not.toBeNull();
  });

  it('도움받을 곳', () => {
    expect(supportBlock('self_harm').textContent).toContain('109');
    expect(supportBlock('violence').textContent).toContain('1366');
    for (const concern of ['self_harm', 'violence'] as const) expect(supportBlock(concern).textContent).toContain('112');
  });
});
