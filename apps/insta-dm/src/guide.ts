// 안내 네 장. 옆으로 밀거나 아래 버튼으로 넘긴다.
import { byId } from './dom';

export function setupGuide(onRequested: () => void, onBack: () => void): { reset: () => void } {
  const slides = byId('slides');
  const next = byId('next');
  const dots = byId('dots');
  const last = slides.children.length - 1;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let at = 0;

  function mark(index: number): void {
    at = index;
    [...dots.children].forEach((dot, i) => dot.classList.toggle('now', i === index));
    dots.setAttribute('aria-label', `${last + 1}단계 중 ${index + 1}단계`);
    next.textContent = index === last ? '요청했어요' : '다음';
    byId('have').style.visibility = index === 0 ? '' : 'hidden';
  }
  const slideTo = (index: number) =>
    slides.scrollTo({ left: index * slides.clientWidth, behavior: calm.matches ? 'auto' : 'smooth' });

  slides.addEventListener(
    'scroll',
    () => {
      const index = Math.round(slides.scrollLeft / (slides.clientWidth || 1));
      if (index !== at && index <= last) mark(index);
    },
    { passive: true }
  );
  next.addEventListener('click', () => (at < last ? slideTo(at + 1) : onRequested()));
  byId('guide-back').addEventListener('click', () => (at > 0 ? slideTo(at - 1) : onBack()));

  return {
    reset() {
      slides.scrollLeft = 0;
      mark(0);
    },
  };
}
