// "내보내기를 요청하고 파일을 기다리는 중"이라는 표시만 저장한다. 대화·이름·점수는 저장하지 않는다.
const KEY = 'insta-dm:waiting';

export function isWaiting(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function setWaiting(waiting: boolean): void {
  try {
    if (waiting) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // 저장이 막힌 브라우저에서는 이어가기만 안 된다.
  }
}
