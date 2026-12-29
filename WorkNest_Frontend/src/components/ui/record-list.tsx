import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import './record-list.css';

/** Chọn bố cục theo chỗ còn lại sau khi mở/thu menu, không phụ thuộc chiều rộng màn hình. */
export function RecordList({ children, wide = false, className }: {
  children: ReactNode;
  wide?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [stacked, setStacked] = useState(false);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setStacked(node.clientWidth < (wide ? 1000 : 720));
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [wide]);

  return (
    <div ref={ref} className={cn('record-list', stacked && 'record-list-stacked', className)}>
      {children}
    </div>
  );
}
