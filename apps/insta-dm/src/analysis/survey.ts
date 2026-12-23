import type { Confidence } from './score-types';
import type { Survey, RelationshipMode } from './report-types';

export const OLD_PERIODS = ['1 ~ 3년', '3년 이상'];

const DILUTE_CHANNEL = '카톡·전화가 더 많아요';
const DILUTE_OFFLINE = '자주 만나요';

/** 강신호(카톡·전화 위주 / 자주 오프라인) 1개↑면 딱 한 단계 하향(누적 X). */
export function downgradeConfidence(base: Confidence, survey?: Survey): Confidence {
  if (!survey) return base;
  const diluted = survey.otherChannel === DILUTE_CHANNEL || survey.offline === DILUTE_OFFLINE;
  if (!diluted) return base;
  return base === 'high' ? 'med' : 'low';
}

/** 무료·유료 상단 단서. 강신호·오래된 사이만. romance는 오래된 사이 단서를 기간별로 조정. */
export function surveyCaveats(survey?: Survey, mode?: RelationshipMode): string[] {
  if (!survey) return [];
  const out: string[] = [];
  if (survey.otherChannel === DILUTE_CHANNEL) out.push('카톡·전화를 더 많이 쓰는 사이라, 인스타 DM만으로 본 결과예요.');
  if (survey.offline === DILUTE_OFFLINE) out.push('자주 만나는 사이라, 실제 관계는 DM보다 더 가까울 수 있어요.');
  const period = survey.period ?? '';
  if (OLD_PERIODS.includes(period)) {
    if (mode === 'romance') {
      // 1~3년은 뜸함이 오히려 신호 → 정상화하지 않고 숨김. 3년+만 연인톤으로 완화.
      if (period === '3년 이상') out.push('오래 본 사이라 표현이 무뎌졌을 수 있어요. 그래도 노력의 균형은 그대로 드러나요.');
    } else {
      out.push('오래 알고 지낸 사이라, 연락이 뜸한 건 자연스러운 흐름일 수 있어요.');
    }
  }
  return out;
}
