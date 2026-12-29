import { useLayoutEffect, useState } from 'react';

/** Menu cao hơn màn hình cuộn theo trang đến khi hiện được mục cuối. */
export function usePageSidebar() {
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!panel || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      panel.style.top = `min(var(--sidebar-top, 4rem), 100dvh - ${panel.offsetHeight}px)`;
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [panel]);
  return setPanel;
}
