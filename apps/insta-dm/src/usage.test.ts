// @vitest-environment jsdom
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { parseEvent } from './events';

const at = (day: string) => new Date(`${day}T12:00:00`);
/** 페이지를 새로 연 것처럼 메모리 상태가 빈 모듈 */
async function open() {
  vi.resetModules();
  return import('./usage');
}

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('방문', () => {
  it.each([
    ['2026-12-01', 'same_day'],
    ['2026-12-02', 'd1_6'],
    ['2026-12-07', 'd1_6'],
    ['2026-12-08', 'd7_27'],
    ['2026-12-28', 'd7_27'],
    ['2026-12-29', 'd28_plus'],
    ['2026-11-30', 'unknown'],
  ])('12월 1일에 처음 오고 %s에 다시 오면 %s', async (day, since) => {
    const { visitEvents } = await open();
    expect(visitEvents(at('2026-12-01'))).toEqual([{ name: 'visit', since: 'first' }]);
    // 분석한 적이 없으면 파일을 기다리다 온 것일 수 있어 revisit이 아니다.
    expect(visitEvents(at(day))).toEqual([{ name: 'visit', since }]);
  });

  it('분석해 본 사람이 다른 날 오면 revisit을 하루 한 번만 보낸다', async () => {
    const { visitEvents, resultEvents } = await open();
    visitEvents(at('2026-12-01'));
    resultEvents(1, 'a', at('2026-12-01'));
    expect(visitEvents(at('2026-12-01')).map((e) => e.name)).toEqual(['visit']);
    expect(visitEvents(at('2026-12-04')).map((e) => e.name)).toEqual(['visit', 'revisit']);
    expect(visitEvents(at('2026-12-04')).map((e) => e.name)).toEqual(['visit']);
  });
});

describe('분석', () => {
  it('다른 상대, 새 파일, 같은 상대, 같은 날, 다른 날을 구분한다', async () => {
    let { resultEvents } = await open();
    const day = at('2026-12-01');
    expect(resultEvents(1, 'a', day)).toEqual([{ name: 'result_view', run: 'first' }]);
    expect(resultEvents(1, 'b', day)).toEqual([{ name: 'result_view', run: 'other_partner' }]);
    expect(resultEvents(1, 'b', day)).toEqual([{ name: 'result_view', run: 'same_partner' }]);
    expect(resultEvents(2, 'b', day)).toEqual([{ name: 'result_view', run: 'new_upload' }]);
    ({ resultEvents } = await open());
    expect(resultEvents(1, 'b', day)).toEqual([{ name: 'result_view', run: 'same_day' }]);
    ({ resultEvents } = await open());
    expect(resultEvents(1, 'b', at('2026-12-03'))).toEqual([{ name: 'result_view', run: 'later_day' }, { name: 'reuse' }]);
    expect(resultEvents(1, 'c', at('2026-12-03'))).toEqual([{ name: 'result_view', run: 'other_partner' }]);
  });

  it('브라우저에는 날짜 두 개만 남는다', async () => {
    const { visitEvents, resultEvents } = await open();
    visitEvents(at('2026-12-01'));
    resultEvents(1, '이새봄', at('2026-12-02'));
    expect({ ...localStorage }).toEqual({ 'insta-dm:days': '{"visit":"2026-12-01","used":"2026-12-02"}' });
  });
});

describe('저장소가 이상할 때', () => {
  it('막혀 있으면 unknown으로 보내고 멈추지 않는다', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { visitEvents, resultEvents } = await open();
    expect(visitEvents()).toEqual([{ name: 'visit', since: 'unknown' }]);
    expect(resultEvents(1, 'a')).toEqual([{ name: 'result_view', run: 'unknown' }]);
  });

  it.each(['', 'null', '[]', '7', '{깨짐', '{"visit":"홍길동","used":3}', '{"visit":"2026-99-99"}'])('%j 여도 허용한 값만 나간다', async (text) => {
    localStorage.setItem('insta-dm:days', text);
    const { visitEvents, resultEvents } = await open();
    for (const event of [...visitEvents(), ...resultEvents(1, 'a')]) expect(parseEvent(event)).toEqual(event);
  });
});
