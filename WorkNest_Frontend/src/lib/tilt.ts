/**
 * Nghiêng 3D nhẹ cho thẻ có thuộc tính `data-tilt` (tối đa khoảng 4°, xem `.tilt-card` trong index.css).
 * Một bộ lắng nghe duy nhất cho cả trang (ủy quyền sự kiện), nên thẻ không cần hook riêng.
 * Chỉ bật với chuột thật và khi người dùng không chọn giảm chuyển động. Chỉ ghi biến CSS, cập nhật theo khung hình.
 */
const MAX_DEG = 4;

export function installTilt() {
  if (typeof window === 'undefined') return;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  let active: HTMLElement | null = null;
  let frame = 0;
  let rx = 0;
  let ry = 0;

  const apply = () => {
    frame = 0;
    if (!active) return;
    active.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
    active.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  };
  const reset = (card: HTMLElement) => {
    card.style.removeProperty('--rx');
    card.style.removeProperty('--ry');
  };

  document.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'mouse' || !fine.matches || reduce.matches) return;
      const card = (event.target as Element | null)?.closest<HTMLElement>('[data-tilt]') ?? null;
      if (card !== active) {
        if (active) reset(active);
        active = card;
      }
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      ry = x * MAX_DEG * 2;
      rx = -y * MAX_DEG * 2;
      if (!frame) frame = requestAnimationFrame(apply);
    },
    { passive: true },
  );
  document.addEventListener('pointerleave', () => {
    if (active) reset(active);
    active = null;
  });
}
