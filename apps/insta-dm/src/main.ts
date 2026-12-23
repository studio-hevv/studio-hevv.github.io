import './style.css';
import { interpret, requestBody, type Outcome } from './ai/client';
import { prepare, type Prepared } from './ai/prepare';
import { aiSection, consentScreen, type AiState } from './ai/view';
import { analyzeThread } from './analysis/report';
import type { AnalysisPartner, IngestResult } from './analysis/types';
import { track } from './analytics';
import { byId } from './dom';
import { partnerItems } from './partnerList';
import { FAIL_MESSAGES, loadExport } from './load';
import { relationContext, type Relation } from './present';
import { isWaiting, setWaiting } from './progress';
import { renderResult, type ResultView } from './result';
import { sampleThread, SAMPLE_ME, SAMPLE_PARTNER } from './sample';

const VIEWS = ['intro', 'guide', 'upload', 'partner', 'relation', 'result', 'consent', 'sample'] as const;
type View = (typeof VIEWS)[number];

const PARTNER_LIMIT = 50;

// 분석에 쓰는 데이터는 이 탭의 메모리에만 있다.
let data: IngestResult | null = null;
let selected: AnalysisPartner | null = null;
let result: ResultView | null = null;
let relation: Relation | null = null;
let sort: 'message' | 'recent' = 'message';
let sampleCounted = false;
/** 운영체제의 두 번 누르기 간격(대개 500ms)보다 조금 길게. */
const SETTLE_MS = 600;
let shownView: View | undefined;
let changedAt = -Infinity;
/** 지금 결과의 AI 해석: 보낼 내용과 진행 상태. 상대·관계별로 이 탭의 메모리에만 둔다. */
interface AiSession {
  prepared: Prepared;
  state: AiState;
}
let ai: AiSession | null = null;
const aiByResult = new Map<string, AiSession>();

function currentView(): View {
  const name = location.hash.slice(1) as View;
  return VIEWS.includes(name) ? name : 'intro';
}

function show(): void {
  let view = currentView();
  if ((view === 'partner' && !data) || (view === 'relation' && !selected) || ((view === 'result' || view === 'consent') && !result)) {
    history.replaceState(null, '', '#upload');
    view = 'upload';
  }
  // 동의 화면은 아직 보내지 않은 때에만 있다.
  if (view === 'consent' && ai?.state.kind !== 'idle' && ai?.state.kind !== 'fail') {
    history.replaceState(null, '', '#result');
    view = 'result';
  }
  const section = view === 'sample' ? 'result' : view;
  for (const el of document.querySelectorAll<HTMLElement>('[data-view]')) el.hidden = el.dataset.view !== section;

  if (view === 'result') renderOwnResult();
  if (view === 'consent') {
    byId('consent-body').replaceChildren(consentScreen(result!.partnerName, ai!.prepared, () => void sendToAi(), () => go('result')));
  }
  if (view === 'sample') {
    byId('result-body').replaceChildren(...renderResult(sampleResult()));
    if (!sampleCounted) track({ name: 'sample_view' });
    sampleCounted = true;
  }
  if (view === 'partner') renderPartners();
  if (view === 'relation') renderRelation();
  document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
  // 상단 그라데이션 색: 소개는 기본색, 결과는 관계에 따라.
  const shown = view === 'result' ? result!.relation : view === 'sample' ? 'crush' : null;
  document.body.dataset.tone = view === 'intro' ? 'base' : shown ? (shown === 'friend' ? 'base' : 'romance') : 'none';

  if (shownView && shownView !== view) changedAt = performance.now();
  shownView = view;

  window.scrollTo(0, 0);
  if (view !== 'intro') {
    document.querySelector<HTMLElement>(`[data-view="${section}"] .title`)?.focus({ preventScroll: true });
  }
}

function ownAiSection(): HTMLElement {
  return aiSection(ai!.state, ai!.prepared, () => {
    track({ name: 'ai_click' });
    go('consent');
  });
}

function renderOwnResult(): void {
  const current = ai!;
  const section = ownAiSection();
  const concern = current.state.kind === 'support' ? current.state.concern : undefined;
  byId('result-body').replaceChildren(...renderResult({ ...result!, ai: section, concern }));
}

/** 동의 화면의 버튼만 부른다. 이 함수 앞에서는 대화가 기기 밖으로 나가지 않는다. */
async function sendToAi(): Promise<void> {
  const current = ai!;
  if (current.state.kind === 'loading') return;
  const relationOfRequest = result!.relation;
  current.state = { kind: 'loading' };
  track({ name: 'ai_consent' });
  go('result');
  byId('ai').scrollIntoView({ block: 'center' });
  const outcome: Outcome = await interpret(requestBody(relationOfRequest, current.prepared.messages));
  current.state = outcome;
  track(outcome.kind === 'fail' ? { name: 'ai_fail', reason: outcome.reason } : { name: 'ai_success' });
  // 그 사이에 다른 화면이나 다른 상대로 갔으면 다음에 이 결과를 열 때 보여준다.
  if (ai !== current || currentView() !== 'result') return;
  // AI 구역만 바꾼다. 전체를 다시 그리면 점수의 등장 효과가 되풀이된다. 정황이 보이면 점수를 없애야 해서 다시 그린다.
  if (outcome.kind === 'support') renderOwnResult();
  else byId('ai').replaceWith(ownAiSection());
  byId(outcome.kind === 'support' ? 'support' : 'ai').scrollIntoView({ block: 'start' });
}

function go(view: View): void {
  if (currentView() !== view) history.pushState(null, '', `#${view}`);
  show();
}

function sampleResult(): ResultView {
  return {
    partnerName: SAMPLE_PARTNER,
    relation: 'crush',
    report: analyzeThread(sampleThread(), SAMPLE_ME, relationContext('crush')),
    sample: true,
    onPriceClick: () => {},
  };
}

// ── 업로드 ──
const input = byId<HTMLInputElement>('file');
const status = byId('upload-status');
let loading = false;

async function upload(file: File): Promise<void> {
  if (loading) return;
  loading = true;
  input.disabled = true;
  status.className = 'loading';
  status.textContent = '대화를 살펴보고 있어요. 파일이 크면 1분 가까이 걸릴 수 있어요.';
  const loaded = await loadExport(file);
  loading = false;
  input.disabled = false;
  input.value = '';

  if (!loaded.ok) {
    track({ name: 'upload_fail', reason: loaded.reason });
    status.className = 'notice notice-error';
    status.textContent = FAIL_MESSAGES[loaded.reason];
    return;
  }
  track({ name: 'upload_success' });
  setWaiting(false);
  status.textContent = '';
  status.className = '';
  data = loaded.data;
  selected = null;
  result = null;
  ai = null;
  aiByResult.clear();
  byId<HTMLInputElement>('search').value = '';
  go('partner');
}

input.addEventListener('change', () => {
  const file = input.files?.[0];
  if (file) void upload(file);
});

byId('copy-link').addEventListener('click', async () => {
  const link = `${location.origin}${location.pathname}#upload`;
  const done = byId('copy-status');
  try {
    await navigator.clipboard.writeText(link);
    done.textContent = '주소를 복사했어요.';
  } catch {
    done.textContent = link;
  }
});

byId('requested').addEventListener('click', () => {
  setWaiting(true);
  go('upload');
});

// ── 상대·관계 선택 ──
function renderPartners(): void {
  if (!data) return;
  const query = byId<HTMLInputElement>('search').value.trim().toLowerCase();
  const found = data.partners.filter((p) => `${p.name} ${p.handle}`.toLowerCase().includes(query));
  if (sort === 'recent') found.sort((a, b) => b.lastTs - a.lastTs);
  byId('me').textContent = `‘${data.me}’님을 나로 보고 분석해요.`;
  byId('partners').replaceChildren(
    ...partnerItems(found.slice(0, PARTNER_LIMIT), data.partners, (p) => {
      selected = p;
      relation = null;
      go('relation');
    })
  );
  byId('partner-more').textContent =
    found.length > PARTNER_LIMIT
      ? `${PARTNER_LIMIT}명만 보여요. 이름으로 찾아보세요.`
      : found.length === 0
        ? '찾는 이름이 없어요.'
        : '';
}

byId('search').addEventListener('input', renderPartners);
for (const chip of document.querySelectorAll<HTMLButtonElement>('[data-sort]')) {
  chip.addEventListener('click', () => {
    sort = chip.dataset.sort as typeof sort;
    for (const other of document.querySelectorAll('[data-sort]')) other.setAttribute('aria-pressed', String(other === chip));
    renderPartners();
  });
}

const options = document.querySelectorAll<HTMLButtonElement>('[data-relation]');
const confirmRelation = byId<HTMLButtonElement>('confirm-relation');

function renderRelation(): void {
  for (const option of options) option.setAttribute('aria-pressed', String(option.dataset.relation === relation));
  confirmRelation.disabled = !relation;
}

for (const option of options) {
  option.addEventListener('click', () => {
    relation = option.dataset.relation as Relation;
    renderRelation();
  });
}

confirmRelation.addEventListener('click', () => {
  if (!data || !selected || !relation) return;
  const partnerName = selected.name;
  const report = analyzeThread(data.threads[selected.id], data.me, { partnerName, ...relationContext(relation) });
  let priceCounted = false;
  result = {
    partnerName,
    relation,
    report,
    sample: false,
    onPriceClick: () => {
      if (!priceCounted) track({ name: 'price_click' });
      priceCounted = true;
    },
  };
  const key = `${selected.id}|${relation}`;
  ai = aiByResult.get(key) ?? { prepared: prepare(data.threads[selected.id], data.me, selected), state: { kind: 'idle' } };
  aiByResult.set(key, ai);
  track({ name: 'result_view' });
  go('result');
});

// ── 시작 ──
// 화면이 바뀐 직후의 누르기는 앞 화면의 버튼을 두 번 누른 것이다. 같은 자리의 다음 버튼(990원 등)에 닿지 않게 버린다.
// 키보드와 코드가 부른 click(detail 0)은 그대로 둔다.
document.addEventListener(
  'click',
  (event) => {
    if (!event.detail || performance.now() - changedAt >= SETTLE_MS) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  },
  true
);
document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
  const view = link?.getAttribute('href')?.slice(1) as View | undefined;
  if (!view || !VIEWS.includes(view)) return;
  event.preventDefault();
  go(view);
});
window.addEventListener('popstate', show);

// 파일을 기다리던 사람이 돌아오면 업로드 화면부터 보여준다.
if (!location.hash && isWaiting()) history.replaceState(null, '', '#upload');
document.documentElement.classList.add('ready');
show();
track({ name: 'visit' });
