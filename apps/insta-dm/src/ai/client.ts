// 서버 호출. 동의한 뒤에만 부른다. 받은 값은 모양을 다시 확인하고 글자로만 쓴다.
import type { AiFailReason } from '../events';
import type { Relation } from '../present';
import type { ChatLine } from './prepare';

declare const __AI_ENDPOINT__: string;

/** 서버의 동의 판(CONSENT_VERSION)과 같아야 한다. 동의 화면의 뜻이 바뀌면 양쪽을 올린다. */
export const CONSENT_VERSION = 1;
const TIMEOUT_MS = 60_000;

export interface Interpretation {
  summary: string;
  flow: string;
  expressionMe: string;
  expressionThem: string;
  tips: string[];
}

export type Concern = 'self_harm' | 'violence';

export type Outcome =
  | { kind: 'result'; result: Interpretation }
  | { kind: 'support'; concern: Concern }
  | { kind: 'fail'; reason: AiFailReason };

const SERVER_REASONS: AiFailReason[] = ['off', 'person_limit', 'daily_budget', 'monthly_budget', 'bad_request', 'refused', 'incomplete', 'invalid', 'unavailable'];

export function requestBody(relation: Relation, messages: ChatLine[]): string {
  return JSON.stringify({ consent: CONSENT_VERSION, over14: true, relation, messages });
}

export function readOutcome(body: unknown): Outcome {
  const invalid: Outcome = { kind: 'fail', reason: 'invalid' };
  if (typeof body !== 'object' || body === null) return invalid;
  const { ok, code, concern, result } = body as Record<string, unknown>;
  if (ok === false) {
    const reason = SERVER_REASONS.find((known) => known === code);
    return reason ? { kind: 'fail', reason } : invalid;
  }
  if (ok !== true) return invalid;
  if (concern === 'self_harm' || concern === 'violence') return { kind: 'support', concern };
  const r = (result ?? {}) as Record<string, unknown>;
  const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 1_000;
  const { summary, flow, expressionMe, expressionThem, tips } = r;
  if (concern !== 'none' || !text(summary) || !text(flow) || !text(expressionMe) || !text(expressionThem)) return invalid;
  if (!Array.isArray(tips) || !tips.length || tips.length > 3 || !tips.every(text)) return invalid;
  return { kind: 'result', result: { summary, flow, expressionMe, expressionThem, tips } };
}

export async function interpret(body: string, send: typeof fetch = fetch): Promise<Outcome> {
  try {
    const response = await send(__AI_ENDPOINT__, {
      method: 'POST',
      // text/plain 은 사전 요청(preflight)이 없다. 서버는 본문을 직접 읽는다.
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const answer: unknown = await response.json().catch(() => null);
    return answer === null ? { kind: 'fail', reason: 'unavailable' } : readOutcome(answer);
  } catch {
    return { kind: 'fail', reason: 'network' };
  }
}
