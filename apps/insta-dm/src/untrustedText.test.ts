// @vitest-environment jsdom
// DM에서 온 문자열에 태그가 있어도 글자로만 보여야 한다.
import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { ingest } from './analysis/ingest';
import { analyzeThread } from './analysis/report';
import { partnerItems } from './partnerList';
import { renderResult } from './result';

const NAME = '<img src=x onerror="window.pwned=1">';
const TITLE = '<script>window.pwned=2</script>';
const TEXT = '<svg onload="window.pwned=3">';

describe('DM에서 온 문자열', () => {
  it('상대 목록과 결과 화면에서 태그가 되지 않는다', async () => {
    const zip = new JSZip();
    zip.file(
      `your_instagram_activity/messages/inbox/${NAME.replace(/\//g, '')}_1/message_1.json`,
      JSON.stringify({
        title: TITLE,
        participants: [{ name: NAME }, { name: TITLE }],
        messages: Array.from({ length: 40 }, (_, i) => ({
          sender_name: i % 3 ? TITLE : NAME,
          timestamp_ms: i * 3_600_000,
          content: TEXT,
          reactions: [{ reaction: TEXT, actor: NAME }],
        })),
      })
    );
    const data = await ingest(await zip.generateAsync({ type: 'uint8array' }));
    const partner = data.partners[0];
    const report = analyzeThread(data.threads[partner.id], data.me, { partnerName: partner.name, mode: 'romance' });

    const root = document.createElement('div');
    root.append(
      ...partnerItems(data.partners, data.partners, () => {}),
      ...renderResult({ partnerName: partner.name, relation: 'crush', report, sample: false, onPriceClick: () => {}, promo: { onView: () => {}, onClick: () => {} } })
    );
    root.querySelector<HTMLButtonElement>('#price')!.click();

    expect(root.querySelectorAll('img:not(.promo > img), script, svg, iframe')).toHaveLength(0);
    expect([...root.querySelectorAll('*')].flatMap((el) => el.getAttributeNames()).filter((a) => a.startsWith('on'))).toEqual([]);
    expect(root.textContent).toContain(partner.name);
  });
});
