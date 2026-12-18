import { useEffect, type RefObject } from 'react';

/**
 * Chuyển động cho hero:
 * - Parallax theo chuột: ghi `--px`/`--py` (từ -1 tới 1) lên phần tử gốc; lớp con `.parallax-layer`
 *   tự lệch theo `--depth`. Chỉ chạy với chuột thật (pointer: fine) và khi không bật giảm chuyển động.
 * - Gắn `data-inview` theo IntersectionObserver để CSS dừng các chuyển động lặp khi hero ra khỏi màn hình.
 * Chỉ đổi biến CSS, không gây re-render React.
 */
export function useHeroMotion(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    const observer = new IntersectionObserver(([entry]) => {
      root.dataset.inview = entry.isIntersecting ? 'true' : 'false';
    });
    observer.observe(root);

    const canParallax =
      window.matchMedia('(pointer: fine)').matches &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canParallax) return () => observer.disconnect();

    let frame = 0;
    let x = 0;
    let y = 0;
    const apply = () => {
      frame = 0;
      root.style.setProperty('--px', x.toFixed(3));
      root.style.setProperty('--py', y.toFixed(3));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const rect = root.getBoundingClientRect();
      x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      schedule();
    };
    const onLeave = () => {
      x = 0;
      y = 0;
      schedule();
    };

    root.addEventListener('pointermove', onMove, { passive: true });
    root.addEventListener('pointerleave', onLeave);
    return () => {
      observer.disconnect();
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      if (frame) cancelAnimationFrame(frame);
      root.style.removeProperty('--px');
      root.style.removeProperty('--py');
    };
  }, [ref]);
}
