// 글꼴 부분집합에 있어야 하는 글자: 세 HTML 문서 본문과 src/의 모든 문자열(주석·테스트 제외).
// 출력: node scripts/ui-chars.ts  (Node 24 이상)
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function stringsIn(source: string): string {
  let out = '';
  const visit = (node: ts.Node): void => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) out += node.text;
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('x.ts', source, ts.ScriptTarget.Latest, true));
  return out;
}

export function uiChars(): string {
  const html = ['index.html', 'terms/index.html', 'privacy/index.html'].map((f) =>
    readFileSync(join(app, f), 'utf8').replace(/<head>[\s\S]*?<\/head>|<!--[\s\S]*?-->/g, '')
  );
  const code = (readdirSync(join(app, 'src'), { recursive: true }) as string[])
    .filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'))
    .map((f) => stringsIn(readFileSync(join(app, 'src', f), 'utf8')));
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i));
  // 그림 문자와 줄바꿈은 글꼴에 넣지 않는다(기기 글꼴이 그린다).
  const skip = /[\p{Extended_Pictographic}\p{C}\u200d\ufe0f]/u;
  return [...new Set([...ascii, ...html.join(''), ...code.join('')])].filter((c) => /[\x20-\x7e]/.test(c) || !skip.test(c)).sort().join('');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.stdout.write(uiChars());
