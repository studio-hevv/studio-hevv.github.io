import type { Thread, AnalysisPartner } from './types';
import { MIN_ANALYZABLE } from './types';

/**
 * "나" 판별 — 빈도 방식. 가장 많은 스레드에 참여자·발신자로 등장하는 사람.
 * (교집합 방식은 소량 스레드 때문에 공집합이 되어 실패 — 실측 확인.)
 * 대화가 하나뿐이면 두 사람이 동점이라, 대화 제목(=상대 이름)이 아닌 쪽을 고른다.
 */
export function identifyMe(threads: Thread[]): string {
  const threadCount = new Map<string, number>();
  for (const t of threads) {
    const people = new Set([...t.participants, ...t.messages.map((m) => m.sender)].filter(Boolean));
    for (const s of people) threadCount.set(s, (threadCount.get(s) ?? 0) + 1);
  }
  const best = Math.max(0, ...threadCount.values());
  const top = [...threadCount].filter(([, count]) => count === best).map(([name]) => name);
  const titles = new Set(threads.map((t) => t.title));
  return top.find((name) => !titles.has(name)) ?? top[0] ?? '';
}

/**
 * 상대별 집계 → 메시지량 내림차순 랭킹.
 * 모드 A는 1:1 정밀분석이므로 **참여자 정확히 2명인 스레드만** 포함한다.
 * 그룹 DM(참여자 > 2)은 "쟤" 쪽에 여러 명이 합쳐져 점수가 오염되므로 제외(스펙 §10),
 * 자기 메모/빈 참여자(< 2)도 제외.
 */
export function rankPartners(threads: Thread[], me: string): AnalysisPartner[] {
  const oneOnOne = threads.filter((t) => t.participants.length === 2);
  const partners = oneOnOne.map((t): AnalysisPartner => {
    const myCount = t.messages.filter((m) => m.sender === me).length;
    const theirCount = t.messages.length - myCount;
    const other = t.participants.find((p) => p && p !== me) ?? t.title;
    const handle = t.folder.replace(/_\d+$/, ''); // "saebom_542..." → "saebom"
    const lastTs = t.messages.length ? t.messages[t.messages.length - 1].timestampMs : 0;
    return {
      id: t.folder,
      name: other || handle,
      handle,
      messageCount: t.messages.length,
      myCount,
      theirCount,
      analyzable: t.messages.length >= MIN_ANALYZABLE,
      lastTs,
    };
  });
  partners.sort((a, b) => b.messageCount - a.messageCount);
  return partners;
}
