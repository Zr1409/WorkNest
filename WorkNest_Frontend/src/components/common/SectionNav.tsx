import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

interface SectionNavProps {
  items: Array<[id: string, label: string]>;
  label?: string;
  inset?: boolean;
  /** Dùng liên kết gốc của trình duyệt để giữ mã mục trong URL và lịch sử. */
  useHash?: boolean;
}

export function SectionNav({ items, label, inset = false, useHash = false }: SectionNavProps) {
  const [activeId, setActiveId] = useState(items[0]?.[0]);
  const clickedAt = useRef<number | null>(null);
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const sections = items
      .map(([id]) => document.getElementById(id))
      .filter((section): section is HTMLElement => section !== null);
    if (!sections.length) return;

    const offset = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) + 1;
    const syncActive = () => {
      // Các mục ngắn ở cuối trang có thể cùng một vị trí cuộn. Ưu tiên mục vừa chọn.
      if (window.scrollY === clickedAt.current) return;
      clickedAt.current = null;
      const atEnd = window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1;
      let current = sections[0];
      for (const section of sections) {
        if (!atEnd && section.getBoundingClientRect().top > offset) break;
        current = section;
      }
      setActiveId(current.id);
    };

    syncActive();
    window.addEventListener('scroll', syncActive, { passive: true });
    window.addEventListener('resize', syncActive);
    return () => {
      window.removeEventListener('scroll', syncActive);
      window.removeEventListener('resize', syncActive);
    };
  }, [items]);

  useEffect(() => {
    const list = listRef.current;
    const active = list?.querySelector('[aria-current="location"]');
    if (!list || !active || list.scrollWidth <= list.clientWidth) return;
    const bounds = list.getBoundingClientRect();
    const link = active.getBoundingClientRect();
    const shift = Math.min(0, link.left - bounds.left) + Math.max(0, link.right - bounds.right);
    if (shift) list.scrollBy({ left: shift, behavior: 'instant' });
  }, [activeId]);

  return (
    <nav
      aria-label={label}
      className={cn(
        'sticky top-16',
        inset
          ? 'z-20 -mt-2 rounded-2xl border border-border bg-card/95 px-2 shadow-xs backdrop-blur'
          : 'z-30 border-b border-border bg-card',
      )}
    >
      <ul ref={listRef} className={cn('flex overflow-x-auto [scrollbar-width:none]', inset ? 'gap-1' : 'container')}>
        {items.map(([id, label]) => (
          <li key={id} className="shrink-0">
            <a
              href={`#${id}`}
              aria-current={activeId === id ? 'location' : undefined}
              data-active={activeId === id}
              onClick={(event) => {
                const target = document.getElementById(id);
                if (!target) return;
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                if (!useHash) {
                  event.preventDefault();
                  target.scrollIntoView({ behavior: 'instant', block: 'start' });
                  target.setAttribute('tabindex', '-1');
                  target.focus({ preventScroll: true });
                }
                clickedAt.current = window.scrollY;
                setActiveId(id);
              }}
              className="nav-underline relative flex min-h-12 items-center px-3 text-sm font-medium text-foreground/75 transition-colors hover:text-primary-text"
            >
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default SectionNav;
