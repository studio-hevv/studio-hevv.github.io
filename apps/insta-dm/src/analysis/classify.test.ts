import { describe, it, expect } from 'vitest';
import { classifyMessage } from './classify';
import type { NormalizedMessage } from './types';

function base(over: Partial<NormalizedMessage>): NormalizedMessage {
  return { sender: 'A', timestampMs: 1, reactions: [], hasPhoto: false, ...over };
}

describe('classifyMessage', () => {
  it('일반 텍스트: active, 애정 0', () => {
    const c = classifyMessage(base({ content: '안녕' }));
    expect(c.kind).toBe('text');
    expect(c.isActive).toBe(true);
    expect(c.affectionWeight).toBe(0);
  });

  it('사진: media, active, 애정 0', () => {
    const c = classifyMessage(base({ hasPhoto: true }));
    expect(c.kind).toBe('media');
    expect(c.isActive).toBe(true);
  });

  it('스토리 답장(발신자 ≠ 스토리주인): story_reply, active, 애정 3', () => {
    const c = classifyMessage(
      base({ sender: 'A', share: { link: 'https://instagram.com/stories/other/9', original_content_owner: 'B' } })
    );
    expect(c.kind).toBe('story_reply');
    expect(c.isActive).toBe(true);
    expect(c.affectionWeight).toBe(3);
  });

  it('스토리 자동태그(oco == 발신자): story_mention, inactive, 애정 3', () => {
    const c = classifyMessage(
      base({ sender: 'A', share: { link: 'https://instagram.com/stories/a/9', original_content_owner: 'A' } })
    );
    expect(c.kind).toBe('story_mention');
    expect(c.isActive).toBe(false);
    expect(c.affectionWeight).toBe(3);
  });

  it('스토리(oco 없음): 근사로 story_reply(active)', () => {
    const c = classifyMessage(base({ share: { link: 'https://instagram.com/stories/x/9' } }));
    expect(c.kind).toBe('story_reply');
    expect(c.isActive).toBe(true);
  });

  it('릴스 공유: reel_share, active, 애정 2', () => {
    const c = classifyMessage(base({ share: { link: 'https://instagram.com/reel/abc' } }));
    expect(c.kind).toBe('reel_share');
    expect(c.affectionWeight).toBe(2);
  });

  it('게시물 공유: post_share, 애정 2', () => {
    const c = classifyMessage(base({ share: { link: 'https://instagram.com/p/abc' } }));
    expect(c.kind).toBe('post_share');
    expect(c.affectionWeight).toBe(2);
  });

  it('외부 링크: external_share, active, 애정 0', () => {
    const c = classifyMessage(base({ share: { link: 'https://naver.me/xyz' } }));
    expect(c.kind).toBe('external_share');
    expect(c.affectionWeight).toBe(0);
  });
});
