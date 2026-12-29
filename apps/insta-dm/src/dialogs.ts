// 화면 아래에서 올라오는 안내 창.

/** 아래 버튼이나 바깥(어두운 곳)을 누르면 닫는다. */
export function closable(dialog: HTMLDialogElement): HTMLDialogElement {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || (event.target as Element).closest('[data-close]')) dialog.close();
  });
  return dialog;
}
