import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Thanh tiến trình mảnh 2.5px màu Solid Blue ở mép trên khi chuyển trang.
 * Mang lại cảm giác chuyển trang mượt mà, phản hồi tức thì và tôn trọng prefers-reduced-motion.
 */
export function RouteProgressBar() {
  const { pathname, search } = useLocation();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    setVisible(true);
    setProgress(24);

    const t1 = window.setTimeout(() => setProgress(76), 70);
    const t2 = window.setTimeout(() => setProgress(100), 210);
    const t3 = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
    }, 420);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [pathname, search]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2.5px] bg-transparent"
    >
      <div
        className="h-full bg-primary transition-[width,opacity] duration-200 ease-out"
        style={{
          width: `${progress}%`,
          opacity: progress === 100 ? 0 : 1,
        }}
      />
    </div>
  );
}

export default RouteProgressBar;
