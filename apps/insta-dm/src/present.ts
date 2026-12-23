// 분석 리포트 → 무료 요약 문구. 미리 정해 둔 문장만 쓴다(생성형 AI 미사용. AI 해석은 ai/ 의 선택 기능).
import type { AnalysisReport, RelationshipMode, RelationshipStage } from './analysis/report-types';

export type Relation = 'crush' | 'couple' | 'friend';

export const RELATION_LABEL: Record<Relation, string> = { crush: '썸', couple: '연인', friend: '친구·지인' };

export function relationContext(relation: Relation): { mode: RelationshipMode; stage?: RelationshipStage } {
  return relation === 'friend' ? { mode: 'friend' } : { mode: 'romance', stage: relation };
}

/** 먼저 연락·답장 속도·메시지 수만 본 점수 기준의 제목. */
export function coverTitle(report: AnalysisReport, mode: RelationshipMode): string {
  const { mine, theirs } = report.score.surface;
  if (Math.abs(mine - theirs) <= 6) return '겉보기엔 비슷해요';
  const who = mine >= theirs ? '당신이' : '상대가';
  return `겉보기엔 ${who} 더 ${mode === 'romance' ? '마음을 써요' : '챙겨요'}`;
}

/** 상세 리포트 안내 위의 한 줄. 반전이 있을 때만 있다고 말한다. */
export function previewHook(report: AnalysisReport): string {
  return report.score.framing === 'reversal'
    ? '하트·반응까지 넣으면 비율이 달라져요'
    : '이런 결과가 나온 근거가 있어요';
}

/** 점수 위 작은 설명. 표면(행동) 점수라는 것을 밝힌다. */
export function balanceLabel(mode: RelationshipMode): string {
  return mode === 'romance' ? '표면적으로는 · 겉으로 드러난 마음 기준' : '표면적으로는 · 겉으로 드러난 행동 기준';
}
