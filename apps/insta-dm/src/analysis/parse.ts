import type { RawThread, Thread, NormalizedMessage, InstaReaction } from './types';
import { normalizeText } from './encoding';

/** 원본 대화 JSON → 정규화된 Thread. 모든 문자열은 normalizeText 통과. */
export function parseThread(raw: RawThread): Thread {
  const d = raw.data as any;

  const participants: string[] = (d?.participants ?? []).map((p: any) =>
    normalizeText(String(p?.name ?? ''))
  );
  const title = normalizeText(String(d?.title ?? ''));

  const messages: NormalizedMessage[] = (d?.messages ?? []).map((m: any) => {
    const reactions: InstaReaction[] = (m?.reactions ?? []).map((r: any) => ({
      reaction: String(r?.reaction ?? ''),
      actor: normalizeText(String(r?.actor ?? '')),
    }));

    const msg: NormalizedMessage = {
      sender: normalizeText(String(m?.sender_name ?? '')),
      timestampMs: Number(m?.timestamp_ms ?? 0),
      reactions,
      hasPhoto: Array.isArray(m?.photos) && m.photos.length > 0,
    };

    if (typeof m?.content === 'string') msg.content = normalizeText(m.content);

    if (m?.share) {
      msg.share = {
        link: typeof m.share.link === 'string' ? m.share.link : undefined,
        share_text:
          typeof m.share.share_text === 'string' ? normalizeText(m.share.share_text) : undefined,
        original_content_owner:
          typeof m.share.original_content_owner === 'string'
            ? normalizeText(m.share.original_content_owner)
            : undefined,
      };
    }

    return msg;
  });

  messages.sort((a, b) => a.timestampMs - b.timestampMs);
  return { folder: raw.folder, title, participants, messages };
}
