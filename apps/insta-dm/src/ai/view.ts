// AI 해석의 화면: 결과 아래의 구역, 전송 전 동의 화면, 도움받을 곳. 모든 글은 텍스트 노드로만 넣는다.
import { h } from '../dom';
import type { AiFailReason } from '../events';
import type { Concern, Interpretation, Outcome } from './client';
import { MIN_MESSAGES, type Prepared } from './prepare';

export type AiState = { kind: 'idle' } | { kind: 'loading' } | Outcome;

const FAIL_TEXT: Record<AiFailReason, string> = {
  off: '지금은 AI 해석을 쉬고 있어요.',
  person_limit: 'AI 해석은 하루에 한 번이에요. 내일 다시 받아 주세요. 같은 와이파이를 쓰는 다른 사람이 이미 받았어도 그래요.',
  daily_budget: '오늘 준비한 AI 해석 예산을 다 썼어요. 내일 다시 받아 주세요.',
  monthly_budget: '이번 달 AI 해석 예산을 다 썼어요. 다음 달에 다시 받아 주세요.',
  bad_request: '보낼 내용을 처리하지 못했어요. 페이지를 새로고침한 뒤 다시 해 주세요.',
  refused: 'AI가 이 대화는 해석하지 않았어요. 힘든 상황이라면 112(경찰)나 109(자살예방 상담전화)에 연락해 주세요.',
  incomplete: 'AI가 해석을 끝내지 못했어요.',
  invalid: 'AI의 답을 읽을 수 없어 보여드리지 않아요.',
  unavailable: '지금은 AI 해석을 받을 수 없어요. 잠시 후 다시 해 주세요.',
  network: '연결하지 못했어요. 인터넷 상태를 확인하고 다시 해 주세요.',
};

/** 다시 눌러 볼 만한 실패. 나머지는 다시 눌러도 같은 답이다. */
const RETRYABLE: AiFailReason[] = ['unavailable', 'network'];

const day = (ms: number) => new Date(ms).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' });

export function rangeLabel(prepared: Prepared): string {
  const count = prepared.messages.length;
  const period = `${day(prepared.from)} ~ ${day(prepared.to)}`;
  return count < prepared.total
    ? `글 메시지 ${prepared.total.toLocaleString('ko-KR')}개 중 최근 ${count}개(${period})만 봤어요.`
    : `글 메시지 ${count}개(${period})를 모두 봤어요.`;
}

function card(title: string, ...body: Node[]): HTMLElement {
  return h('div', { class: 'ai-card' }, h('h4', {}, title), ...body);
}

function resultCards(result: Interpretation, range: string): Node[] {
  return [
    h('p', { class: 'ai-label' }, 'AI가 만든 해석이라 틀릴 수 있어요.'),
    h('p', { class: 'note' }, range),
    card('요약', h('p', {}, result.summary)),
    card('관계의 흐름', h('p', {}, result.flow)),
    card('내가 마음을 표현하는 방식', h('p', {}, result.expressionMe)),
    card('상대가 마음을 표현하는 방식', h('p', {}, result.expressionThem)),
    card('대화 팁', h('ul', {}, ...result.tips.map((tip) => h('li', {}, tip)))),
  ];
}

const tel = (number: string, label: string) => h('li', {}, h('a', { href: `tel:${number}` }, number), ` ${label}`);

/** 폭력·자해 정황이 보일 때 점수와 해석 대신 보여준다. 번호는 우리가 정한 고정 값이다. */
export function supportBlock(concern: Concern): HTMLElement {
  return h(
    'section',
    { class: 'support', id: 'support' },
    h('h3', {}, concern === 'self_harm' ? '혼자 견디지 않아도 돼요' : '안전이 먼저예요'),
    h(
      'p',
      {},
      concern === 'self_harm'
        ? '대화에서 누군가 많이 힘들어 보이는 말이 보였어요. 점수나 해석 대신 도움받을 곳을 안내할게요.'
        : '대화에서 폭력이나 위협으로 보이는 말이 보였어요. 점수나 해석 대신 도움받을 곳을 안내할게요.'
    ),
    h(
      'ul',
      {},
      tel('112', '지금 위험하면 경찰'),
      concern === 'self_harm' ? tel('109', '자살예방 상담전화 (24시간)') : tel('1366', '여성긴급전화: 가정폭력·교제폭력·스토킹 (24시간)'),
      tel('1577-0199', '정신건강 위기상담'),
      tel('1388', '청소년상담')
    ),
    h('p', { class: 'note' }, 'AI가 농담이나 맥락을 잘못 읽었을 수 있어요.')
  );
}

/** 결과 화면 아래의 AI 구역. */
export function aiSection(state: AiState, prepared: Prepared, onStart: () => void): HTMLElement {
  const section = h('section', { class: 'ai', id: 'ai' }, h('h3', {}, 'AI 해석'));
  const button = (label: string) => {
    const node = h('button', { type: 'button', class: 'btn btn-weak', id: 'ai-start' }, label);
    node.addEventListener('click', onStart);
    return node;
  };
  if (state.kind === 'idle') {
    if (prepared.messages.length < MIN_MESSAGES) {
      section.append(h('p', { class: 'note' }, `AI 해석은 글 메시지가 ${MIN_MESSAGES}개 이상일 때 받을 수 있어요.`));
    } else {
      section.append(
        h('p', {}, '원하면 AI가 대화 글을 읽고 관계의 흐름과 표현 방식을 풀어 줘요. 대화 글이 밖으로 나가서, 먼저 동의를 받아요.'),
        button('AI 해석 받기')
      );
    }
  } else if (state.kind === 'loading') {
    section.append(h('p', { class: 'loading', role: 'status' }, 'AI가 읽고 있어요. 1분 가까이 걸릴 수 있어요.'));
  } else if (state.kind === 'result') {
    section.append(...resultCards(state.result, rangeLabel(prepared)));
  } else if (state.kind === 'support') {
    section.append(h('p', { class: 'ai-label' }, 'AI 해석 대신 위의 안내를 보여드려요.'), h('p', { class: 'note' }, rangeLabel(prepared)));
  } else {
    section.append(h('p', { class: 'info-box', role: 'status' }, `${FAIL_TEXT[state.reason]} 위의 무료 요약은 그대로 볼 수 있어요.`));
    if (RETRYABLE.includes(state.reason)) section.append(button('다시 해 보기'));
  }
  return section;
}

const link = (href: string, label: string) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, label);

const row = (term: string, ...detail: (Node | string)[]) => h('div', {}, h('dt', {}, term), h('dd', {}, ...detail));

/** 전송 전 동의 화면. 두 칸을 모두 직접 체크해야 보낼 수 있다. */
export function consentScreen(partnerName: string, prepared: Prepared, onAgree: () => void, onCancel: () => void): HTMLElement {
  const agree = h('input', { type: 'checkbox', id: 'consent-send' });
  const age = h('input', { type: 'checkbox', id: 'consent-age' });
  const send = h('button', { type: 'button', class: 'btn', id: 'consent-ok', disabled: '' }, '동의하고 AI 해석 받기');
  const cancel = h('button', { type: 'button', class: 'btn btn-weak', id: 'consent-cancel' }, '보내지 않을래요');
  for (const box of [agree, age]) box.addEventListener('change', () => (send.disabled = !(agree.checked && age.checked)));
  send.addEventListener('click', () => {
    if (agree.checked && age.checked) onAgree();
  });
  cancel.addEventListener('click', onCancel);

  return h(
    'div',
    { class: 'screen consent' },
    h('h2', { class: 'title', tabindex: '-1' }, 'AI 해석을 받기 전에 확인해 주세요'),
    h('p', { class: 'lead' }, '지금까지의 요약은 이 기기에서만 계산했어요. AI 해석은 대화 글을 밖으로 보내야 해요.'),
    h(
      'dl',
      { class: 'consent-list' },
      row('어디로', '우리 서버(Google Cloud, 서울)를 거쳐 미국 회사 Anthropic의 AI(Claude)로 가요. AI 처리는 미국에서 해요. 누르는 즉시 암호화해 인터넷으로 보내요.'),
      row(
        '무엇을',
        `${partnerName}님과의 1:1 대화 중 글만, 최근 ${prepared.messages.length}개(${prepared.chars.toLocaleString('ko-KR')}자)와 고른 관계(썸·연인·친구). 사진·영상·음성·공유 게시물·반응, 날짜와 시각, 파일 이름은 보내지 않아요.`
      ),
      row('왜', 'AI 해석을 만들어 보여드리려고요.'),
      row(
        '우리 보관',
        '대화와 AI 결과는 저장하지 않고 기록(로그)에도 남기지 않아요. 사용량·비용·성공 여부와, 하루 한 번을 세기 위해 접속 IP를 날마다 바뀌는 값으로 바꾼 것(이틀 뒤 만료)만 남겨요. 서버를 운영하는 Google의 접속 기록에는 IP가 남아요.'
      ),
      row(
        'Anthropic 보관',
        '보낸 글과 AI의 답을 30일 안에 자동으로 지워요. 이용 정책 위반으로 표시되면 최대 2년(분류 점수는 7년), 법에 따라 필요하면 더 보관할 수 있어요. 기본적으로 AI 학습에 쓰지 않아요. ',
        link('https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data', '보관 기간(영문)'),
        ' · ',
        link('https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training', '학습 사용(영문)'),
        ' · 문의 privacy@anthropic.com'
      ),
      row('상대의 글', '상대방이 쓴 글도 함께 가요. 상대가 밖에 보이길 원하지 않을 이야기가 있다면 보내지 마세요.'),
      row(
        '가리는 것',
        '두 사람은 "나"와 "상대"로 바꾸고, 두 사람의 이름·상대 계정, 전화번호, 이메일, 링크, 긴 숫자는 가려요. 완벽하지 않아요. 별명, 다른 사람 이름, 내 계정 아이디, 주소, 학교처럼 글로 쓴 정보는 남을 수 있어요.'
      )
    ),
    h(
      'details',
      { class: 'preview' },
      h('summary', {}, `보낼 내용 미리 보기 (${prepared.messages.length}개)`),
      h('ol', {}, ...prepared.messages.map(({ s, t }) => h('li', {}, h('strong', {}, s === 'me' ? '나' : '상대'), ` ${t}`)))
    ),
    h('p', { class: 'note' }, '동의하지 않아도 무료 요약은 그대로 볼 수 있어요. 하루에 한 번 받을 수 있어요. ', link('/insta-dm/privacy/', '개인정보 안내')),
    h('label', { class: 'check' }, agree, h('span', {}, '위 내용을 확인했고, 대화 글을 미국의 Anthropic으로 보내는 것에 동의해요. (필수)')),
    h('label', { class: 'check' }, age, h('span', {}, '저는 만 14세 이상이에요. (필수)')),
    h('div', { class: 'cta' }, send, cancel)
  );
}
