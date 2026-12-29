import './style.css';
import { analyzeThread } from './analysis/report';
import type { AnalysisPartner, IngestResult } from './analysis/types';
import { track } from './analytics';
import { closable } from './dialogs';
import { byId } from './dom';
import { setupGuide } from './guide';
import { layoutPairs, pairStage } from './pair';
import { partnerItems } from './partnerList';
import { FAIL_MESSAGES, loadExport } from './load';
import { relationContext, type Relation } from './present';
import { isWaiting, setWaiting } from './progress';
import { renderResult, type ResultView } from './result';
import { resultEvents, visitEvents } from './usage';
import { sampleThread, SAMPLE_ME, SAMPLE_PARTNER } from './sample';

const VIEWS = ['intro', 'guide', 'upload', 'partner', 'relation', 'result', 'sample'] as const;
type View = (typeof VIEWS)[number];

const PARTNER_LIMIT = 50;
/** 상대가 이보다 많을 때만 찾기와 정렬을 보여준다. */
const FIND_FROM = 7;

// 분석에 쓰는 데이터는 이 탭의 메모리에만 있다.
let data: IngestResult | null = null;
let selected: AnalysisPartner | null = null;
let result: ResultView | null = null;
let sort: 'message' | 'recent' = 'message';
let sampleCounted = false;
/** 이 탭에서 성공한 업로드 수. 다른 파일로 다시 했는지 구분할 때만 쓴다. */
let uploads = 0;
// 카드는 페이지를 연 동안 본 것 한 번, 누른 것 한 번만 센다.
let promoSeen = false;
let promoClicked = false;
const promo = {
  onView: () => {
    if (!promoSeen) track({ name: 'promo_view' });
    promoSeen = true;
  },
  onClick: () => {
    if (!promoClicked) track({ name: 'promo_click' });
    promoClicked = true;
  },
};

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
  if (view === 'upload' && !loading) setUpload('idle');
  document.querySelector<HTMLDialogElement>('dialog[open]')?.close();

  window.scrollTo(0, 0);
  if (view === 'guide') guide.reset();
  layoutPairs();
  if (view !== 'intro') {
    document.querySelector<HTMLElement>(`[data-view="${section}"] [tabindex="-1"]`)?.focus({ preventScroll: true });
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
    promo,
  };
}

// ── 안내 ──
byId('intro-title').after(pairStage(50));
const guide = setupGuide(
  () => {
    setWaiting(true);
    go('upload');
  },
  () => go('intro')
);

for (const dialog of document.querySelectorAll('dialog')) closable(dialog);
for (const button of document.querySelectorAll<HTMLElement>('[data-open]')) {
  button.addEventListener('click', () => byId<HTMLDialogElement>(button.dataset.open!).showModal());
}

// ── 업로드 ──
const input = byId<HTMLInputElement>('file');
let loading = false;

function setUpload(state: 'idle' | 'loading' | 'error', title = '받은 ZIP을 올려요', detail = ''): void {
  byId('upload').dataset.state = state;
  byId('upload-title').textContent = title;
  byId('upload-status').textContent = detail;
  byId('pick').textContent = state === 'error' ? '다시 고르기' : 'ZIP 고르기';
  if (state !== 'idle') byId('upload-title').focus({ preventScroll: true });
}

async function upload(file: File): Promise<void> {
  if (loading) return;
  loading = true;
  input.disabled = true;
  setUpload('loading', '대화를 읽고 있어요', '파일이 크면 1분쯤 걸려요');
  const loaded = await loadExport(file);
  loading = false;
  input.disabled = false;
  input.value = '';

  if (!loaded.ok) {
    track({ name: 'upload_fail', reason: loaded.reason });
    const { title, fix } = FAIL_MESSAGES[loaded.reason];
    setUpload('error', title, fix);
    return;
  }
  track({ name: 'upload_success' });
  uploads++;
  setWaiting(false);
  setUpload('idle');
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
    done.textContent = '복사했어요';
  } catch {
    done.textContent = link;
  }
});

// ── 상대·관계 선택 ──
function renderPartners(): void {
  if (!data) return;
  const query = byId<HTMLInputElement>('search').value.trim().toLowerCase();
  const found = data.partners.filter((p) => `${p.name} ${p.handle}`.toLowerCase().includes(query));
  if (sort === 'recent') found.sort((a, b) => b.lastTs - a.lastTs);
  byId('me').textContent = data.me;
  byId('find').hidden = data.partners.length < FIND_FROM;
  byId('partners').replaceChildren(
    ...partnerItems(found.slice(0, PARTNER_LIMIT), data.partners, (p) => {
      selected = p;
      go('relation');
    })
  );
  byId('partner-more').textContent =
    found.length > PARTNER_LIMIT
      ? `${PARTNER_LIMIT}명만 보여요`
      : found.length === 0
        ? '찾는 이름이 없어요'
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

function analyze(relation: Relation): void {
  if (!data || !selected) return;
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
    promo,
  };
  for (const event of resultEvents(uploads, selected.id)) track(event);
  go('result');
}

for (const option of document.querySelectorAll<HTMLButtonElement>('[data-relation]')) {
  option.addEventListener('click', () => analyze(option.dataset.relation as Relation));
}

// ── 시작 ──
document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
  const view = link?.getAttribute('href')?.slice(1) as View | undefined;
  if (!view || !VIEWS.includes(view)) return;
  event.preventDefault();
  go(view);
});
window.addEventListener('popstate', show);
window.addEventListener('resize', layoutPairs);

// 파일을 기다리던 사람이 돌아오면 업로드 화면부터 보여준다.
if (!location.hash && isWaiting()) history.replaceState(null, '', '#upload');
show();
for (const event of visitEvents()) track(event);
