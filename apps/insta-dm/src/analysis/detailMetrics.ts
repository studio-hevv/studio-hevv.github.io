import type { Signals } from './signals';
import type { DetailMetric } from './report-types';
import { fmtMinutes, fmtPercent, fmtCount } from './fmt';

function countMetric(key: string, label: string, mine: number, theirs: number): DetailMetric {
  return { key, label, mine: fmtCount(mine), theirs: fmtCount(theirs) };
}
function shareMetric(key: string, label: string, mine: number, theirs: number): DetailMetric {
  const total = mine + theirs;
  return { key, label, mine: fmtPercent(total === 0 ? 0 : mine / total), theirs: fmtPercent(total === 0 ? 0 : theirs / total) };
}

export function computeDetailMetrics(s: Signals): DetailMetric[] {
  return [
    { key: 'replySpeed', label: '답장 속도',
      mine: s.latency.mineMed != null ? fmtMinutes(s.latency.mineMed) : '-',
      theirs: s.latency.theirMed != null ? fmtMinutes(s.latency.theirMed) : '-' },
    shareMetric('initiation', '먼저 연락', s.init.mine, s.init.theirs),
    countMetric('convStart', '대화 시작', s.init.mine, s.init.theirs),
    countMetric('ghosted', '답장 없이 끝난 대화', s.ghost.mine, s.ghost.theirs),
    countMetric('reaction', '하트·이모지 반응', s.reaction.mine, s.reaction.theirs),
    countMetric('story', '스토리 언급', s.story.mine, s.story.theirs),
    countMetric('share', '게시물·릴스 공유', s.share.mine, s.share.theirs),
    countMetric('photo', '사진·움짤', s.photo.mine, s.photo.theirs),
    { key: 'msgLength', label: '평균 메시지 길이', mine: `${Math.round(s.avgLen.mine)}자`, theirs: `${Math.round(s.avgLen.theirs)}자` },
    { key: 'dawn', label: '새벽 대화', mine: fmtPercent(s.dawnFrac.mine), theirs: fmtPercent(s.dawnFrac.theirs) },
    { key: 'question', label: '물음표(관심 질문)', mine: fmtPercent(s.qFrac.mine), theirs: fmtPercent(s.qFrac.theirs) },
  ];
}
