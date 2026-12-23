import { describe, it, expect } from 'vitest';
import { analyzeThread } from './report';
import type { Thread, NormalizedMessage } from './types';

const MIN = 60000;
function msg(sender: string, tsMin: number, content: string): NormalizedMessage {
  return { sender, timestampMs: tsMin * MIN, reactions: [], hasPhoto: false, content };
}

describe('analyzeThread', () => {
  it('score + metrics + facts + timeline + representatives + temperature를 모두 채운다', () => {
    const messages: NormalizedMessage[] = [];
    for (let i = 0; i < 40; i++) messages.push(msg(i % 2 === 0 ? 'ME' : 'OTHER', i, i % 5 === 0 ? '뭐해 지금?' : '응 그래'));
    const thread: Thread = { folder: 'x_1', title: 'OTHER', participants: ['ME', 'OTHER'], messages };
    const rep = analyzeThread(thread, 'ME');

    expect(rep.score.surface.mine + rep.score.surface.theirs).toBe(100);
    expect(rep.metrics.length).toBe(11);
    expect(rep.facts.length).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(rep.timeline)).toBe(true);
    expect(Array.isArray(rep.representatives)).toBe(true);
    expect(rep.temperature).toBeGreaterThanOrEqual(0);
    expect(rep.temperature).toBeLessThanOrEqual(100);
  });

  it('analyzeThread가 insights·caveats를 채우고 rank 오름차순', () => {
    const messages: NormalizedMessage[] = [];
    for (let i = 0; i < 40; i++) messages.push(msg(i % 2 === 0 ? 'ME' : 'OTHER', i, i % 5 === 0 ? '뭐해 지금?' : '응 그래'));
    const thread: Thread = { folder: 'x_1', title: 'OTHER', participants: ['ME', 'OTHER'], messages };
    const report = analyzeThread(thread, 'ME', { partnerName: '하늘', survey: { otherChannel: '카톡·전화가 더 많아요' } });
    expect(Array.isArray(report.insights)).toBe(true);
    report.insights.forEach((ins, i) => expect(ins.rank).toBe(i));
    expect(report.caveats).toContain('카톡·전화를 더 많이 쓰는 사이라, 인스타 DM만으로 본 결과예요.');
  });

  it('ctx 없이도 정상(빈 caveats)', () => {
    const messages: NormalizedMessage[] = [];
    for (let i = 0; i < 40; i++) messages.push(msg(i % 2 === 0 ? 'ME' : 'OTHER', i, i % 5 === 0 ? '뭐해 지금?' : '응 그래'));
    const thread: Thread = { folder: 'x_1', title: 'OTHER', participants: ['ME', 'OTHER'], messages };
    const report = analyzeThread(thread, 'ME');
    expect(report.caveats).toEqual([]);
  });
});
