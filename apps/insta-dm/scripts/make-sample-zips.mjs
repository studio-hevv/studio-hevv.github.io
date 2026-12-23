// 화면 확인용 합성 ZIP. 실제 사람의 DM이 아니다. 인스타 내보내기처럼 한글을 latin1로 깨뜨려 담는다.
// 사용: node scripts/make-sample-zips.mjs <출력 폴더>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import JSZip from 'jszip';

const out = resolve(process.argv[2] ?? 'sample-zips');
mkdirSync(out, { recursive: true });

const broken = (s) => Buffer.from(s, 'utf8').toString('latin1');
const ME = '테스트나';
const inbox = 'your_instagram_activity/messages/inbox';
const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const start = Date.UTC(2026, 8, 1, 12);

function thread(partner, days, extra = []) {
  const messages = [];
  for (let d = 0; d < days; d++) {
    const at = start + d * 2 * DAY;
    const [a, b] = d % 4 === 0 ? [partner, ME] : [ME, partner];
    const add = (sender, min, content, more = {}) =>
      messages.push({ sender_name: broken(sender), timestamp_ms: at + min * MIN, content: broken(content), ...more });
    add(a, 0, 'SECRET-원문 오늘 뭐 했어?');
    add(b, b === ME ? 3 : 25, 'SECRET-원문 그냥 쉬었어', { reactions: [{ reaction: broken('❤'), actor: broken(a) }] });
    add(a, 30, 'SECRET-원문 주말에 볼래?');
    add(b, b === ME ? 33 : 70, 'SECRET-원문 좋아');
  }
  return {
    title: broken(partner),
    participants: [{ name: broken(partner) }, { name: broken(ME) }],
    messages: [...messages, ...extra],
  };
}

async function write(name, files) {
  const zip = new JSZip();
  for (const [path, content] of Object.entries(files)) zip.file(path, content);
  writeFileSync(join(out, name), await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

const json = (value) => JSON.stringify(value);
await write('sample-ok.zip', {
  [`${inbox}/saebom_100000000000001/message_1.json`]: json(thread('이새봄', 40)),
  [`${inbox}/haneul_100000000000002/message_1.json`]: json(thread('박하늘', 12)),
  [`${inbox}/script_100000000000003/message_1.json`]: json(thread('<img src=x onerror=alert(1)>', 3)),
});
await write('sample-html.zip', { [`${inbox}/saebom_1/message_1.html`]: '<html></html>' });
await write('sample-no-dm.zip', { 'personal_information/profile.json': '{}' });
writeFileSync(join(out, 'sample-broken.zip'), 'this is not a zip');
console.log(out);
