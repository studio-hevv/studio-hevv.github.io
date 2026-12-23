import type { Insight, RelationshipMode, RelationshipStage, Verdict } from './report-types';

type StageKey = 'crush' | 'couple' | 'friend';

const CONCLUSION: Record<string, Record<StageKey, string>> = {
  me_hot: {
    crush: '당신이 더 적극적이지만, 서로 활발하게 주고받는 썸이에요',
    couple: '당신이 더 표현하는 편이지만, 둘 다 자주 붙어 있는 사이예요',
    friend: '당신이 더 챙기지만, 서로 자주 연락하는 사이예요',
  },
  me_warm: {
    crush: '아직 당신이 더 다가가는, 천천히 데워지는 썸이에요',
    couple: '요즘은 당신이 더 마음 쓰는, 잔잔한 시기예요',
    friend: '당신이 더 먼저 연락하는, 느슨한 사이예요',
  },
  them_hot: {
    crush: '상대가 더 적극적으로 다가와요. 지금 흐름이 좋아요',
    couple: '요즘은 상대가 더 마음을 쓰는 시기예요',
    friend: '상대가 더 자주 챙기는 사이예요',
  },
  them_warm: {
    crush: '상대가 조금 더 관심을 보이지만, 아직 서로 탐색 중인 썸이에요',
    couple: '상대가 더 마음 쓰지만, 요즘은 둘 다 잔잔한 시기예요',
    friend: '상대가 더 먼저 연락하는, 느슨한 사이예요',
  },
  even_hot: {
    crush: '서로 비슷하게 빠져 있는, 뜨거운 썸이에요',
    couple: '서로 비슷하게 주고받는, 안정적으로 뜨거운 사이예요',
    friend: '서로 잘 주고받는, 돈독한 사이예요',
  },
  even_warm: {
    crush: '서로 비슷한 온도의, 아직 잔잔한 썸이에요',
    couple: '잔잔하지만 균형 잡힌, 편안한 사이예요',
    friend: '잔잔하지만 균형 잡힌, 편한 사이예요',
  },
};

const ACTION: Record<string, Record<StageKey, string>> = {
  me_hot: {
    crush: '지금처럼 표현하되, 상대가 다가올 여지도 남겨보세요',
    couple: '표현이 잘 되고 있어요. 가끔은 상대의 표현도 기다려보세요',
    friend: '잘 챙기고 있어요. 가끔 상대에게 맡겨봐도 좋아요',
  },
  me_warm: {
    crush: '조금 여유를 두고 상대의 리듬을 살펴봐도 좋아요',
    couple: '표현을 몰아치기보다, 상대가 다가올 공간을 남겨보세요',
    friend: '연락 텀을 상대에 맞춰보면 더 편해져요',
  },
  them_hot: {
    crush: '상대가 다가오는 만큼, 당신 마음도 자연스럽게 보여주세요',
    couple: '상대의 표현에 화답해주면 관계가 더 깊어져요',
    friend: '상대가 챙기는 만큼, 당신도 먼저 연락해보세요',
  },
  them_warm: {
    crush: '상대의 관심에 가볍게 반응해주면 흐름이 생겨요',
    couple: '상대가 쓰는 마음에 작게라도 표현해보세요',
    friend: '가끔 당신이 먼저 연락하면 균형이 맞아요',
  },
  even_hot: {
    crush: '지금 흐름이 좋아요. 자연스럽게 이어가보세요',
    couple: '서로 잘 맞는 흐름이에요. 지금처럼이면 충분해요',
    friend: '지금처럼 주고받으면 오래가는 사이예요',
  },
  even_warm: {
    crush: '서두르지 않아도 돼요. 편한 속도로 알아가보세요',
    couple: '잔잔한 균형도 편안함이에요. 서두르지 않아도 괜찮아요',
    friend: '편한 거리감이 좋은 사이예요. 지금처럼이면 돼요',
  },
};

const REVERSAL_NOTE: Record<RelationshipMode, string> = {
  romance: '겉보기랑 달리, 하트·반응까지 보면 마음의 무게가 조금 달라요',
  friend: '겉보기랑 달리, 반응까지 보면 챙김의 무게가 조금 달라요',
};

export interface VerdictInput {
  real: { mine: number; theirs: number };
  temperature: number;
  framing: 'reversal' | 'evidence';
  mode: RelationshipMode;
  stage?: RelationshipStage;
  insights: Insight[];
}

export function computeVerdict(input: VerdictInput): Verdict {
  const { real, temperature, framing, mode, stage, insights } = input;
  const diff = real.mine - real.theirs;
  const balance = diff >= 10 ? 'me' : diff <= -10 ? 'them' : 'even';
  const intensity = temperature >= 55 ? 'hot' : 'warm';
  const key = `${balance}_${intensity}`;
  const stageKey: StageKey = mode === 'friend' ? 'friend' : (stage ?? 'couple');

  const evidence: string[] = [];
  if (framing === 'reversal') evidence.push(REVERSAL_NOTE[mode]);
  evidence.push(...insights.slice(0, 2).map((i) => i.headline));

  return { conclusion: CONCLUSION[key][stageKey], action: ACTION[key][stageKey], evidence };
}
