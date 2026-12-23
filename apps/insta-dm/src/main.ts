import './style.css';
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

const VIEWS = ['intro', 'guide', 'upload', 'partner', 'relation', 'result', 'sample'] as const;
type View = (typeof VIEWS)[number];

const PARTNER_LIMIT = 50;

// 분석에 쓰는 데이터는 이 탭의 메모리에만 있다.
let data: IngestResult | null = null;
let selected: AnalysisPartner | null = null;
let result: ResultView | null = null;
let relation: Relation | null = null;
let sort: 'message' | 'recent' = 'message';
let sampleCounted = false;

function currentView(): View {
  const name = location.hash.slice(1) as View;
  return VIEWS.includes(name) ? name : 'intro';
}

function show(): void {
  let view = currentView();
  if ((view === 'partner' && !data) || (view === 'relation' && !selected) || (view === 'result' && !result)) {
    history.replaceState(null, '', '#upload');
    view = 'upload';
  }
  const section = view === 'sample' ? 'result' : view;
  for (const el of document.querySelectorAll<HTMLElement>('[data-view]')) el.hidden = el.dataset.view !== section;

  if (view === 'result') byId('result-body').replaceChildren(...renderResult(result!));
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

  window.scrollTo(0, 0);
  if (view !== 'intro') {
    document.querySelector<HTMLElement>(`[data-view="${section}"] .title`)?.focus({ preventScroll: true });
  }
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
  track({ name: 'result_view' });
  go('result');
});

// ── 시작 ──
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
