import type { NormalizedMessage } from './types';
import type { ClassifiedMessage, EventKind } from './score-types';
import { AFFECTION_WEIGHTS } from './score-types';

/** 한 메시지를 이벤트 종류 + 능동성 + 애정 가중으로 분류. */
export function classifyMessage(m: NormalizedMessage): ClassifiedMessage {
  const link = m.share?.link;

  let kind: EventKind;
  let isActive = true;

  if (link && /instagram\.com\/stories\//.test(link)) {
    // 스토리: oco가 있고 발신자와 같으면 자동태그(비능동), 아니면(또는 oco 부재) 답장 근사
    const owner = m.share?.original_content_owner;
    if (owner && owner === m.sender) {
      kind = 'story_mention';
      isActive = false;
    } else {
      kind = 'story_reply';
    }
  } else if (link && /instagram\.com\/reel\//.test(link)) {
    kind = 'reel_share';
  } else if (link && /instagram\.com\/p\//.test(link)) {
    kind = 'post_share';
  } else if (link) {
    kind = 'external_share';
  } else if (m.hasPhoto) {
    kind = 'media';
  } else {
    kind = 'text';
  }

  const affectionWeight = AFFECTION_WEIGHTS[kind] ?? 0;
  return { msg: m, kind, isActive, affectionWeight };
}
