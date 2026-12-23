import './style.css';
import { analyzeThread } from './analysis/report';
import type { AnalysisPartner, IngestResult } from './analysis/types';
import { track } from './analytics';
import { byId, h } from './dom';
import { FAIL_MESSAGES, loadExport } from './load';
import { relationContext, type Relation } from './present';
import { isWaiting, setWaiting } from './progress';
import { renderResult, type ResultView } from './result';
import { sampleThread, SAMPLE_ME, SAMPLE_PARTNER } from './sample';

const VIEWS = ['intro', 'guide', 'upload', 'partner', 'result', 'sample'] as const;
type View = (typeof VIEWS)[number];

const PARTNER_LIMIT = 50;

// 분석에 쓰는 데이터는 이 탭의 메모리에만 있다.
let data: IngestResult | null = null;
let selected: AnalysisPartner | null = null;
let result: ResultView | null = null;

function currentView(): View {
  const name = location.hash.slice(1) as View;
  return VIEWS.includes(name) ? name : 'intro';
}

function show(): void {
  let view = currentView();
  if ((view === 'partner' && !data) || (view === 'result' && !result)) {
    history.replaceState(null, '', '#upload');
    view = 'upload';
  }
  const section = view === 'sample' ? 'result' : view;
  for (const el of document.querySelectorAll<HTMLElement>('[data-view]')) el.hidden = el.dataset.view !== section;

  if (view === 'result') byId('result-body').replaceChildren(...renderResult(result!));
  if (view === 'sample') byId('result-body').replaceChildren(...renderResult(sampleResult()));
  if (view === 'partner') renderPartners();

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
  status.className = 'notice';
  status.textContent = '파일을 읽는 중이에요. 크면 1분 가까이 걸릴 수 있어요.';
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
  byId('me').textContent = `‘${data.me}’님을 나로 보고 분석해요.`;
  byId('partners').replaceChildren(
    ...found.slice(0, PARTNER_LIMIT).map((p) => {
      const button = h(
        'button',
        { type: 'button', class: 'partner', 'aria-pressed': String(p === selected) },
        h('span', { class: 'partner-name' }, p.name),
        h('span', { class: 'muted' }, `메시지 ${p.messageCount.toLocaleString('ko-KR')}개${p.analyzable ? '' : ' · 적음'}`)
      );
      button.addEventListener('click', () => {
        selected = p;
        renderPartners();
        byId('relation').hidden = false;
        byId('relation').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      return h('li', {}, button);
    })
  );
  byId('partner-more').textContent =
    found.length > PARTNER_LIMIT
      ? `메시지가 많은 ${PARTNER_LIMIT}명만 보여요. 이름으로 찾아보세요.`
      : found.length === 0
        ? '찾는 이름이 없어요.'
        : '';
  byId('relation').hidden = !selected;
}

byId('search').addEventListener('input', renderPartners);

for (const button of document.querySelectorAll<HTMLButtonElement>('[data-relation]')) {
  button.addEventListener('click', () => {
    if (!data || !selected) return;
    const relation = button.dataset.relation as Relation;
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

// 파일을 기다리던 사람이 돌아오면 업로드 화면부터 보여준다.
if (!location.hash && isWaiting()) history.replaceState(null, '', '#upload');
document.documentElement.classList.add('ready');
show();
track({ name: 'visit' });
