/** Thanh nhảy tới phần trong hồ sơ dài. Không có hiệu ứng cuộn vì được dùng thường xuyên. */
export function SectionNav({ items }: { items: Array<[id: string, label: string]> }) {
  return (
    <nav className="sticky top-16 z-30 border-b border-border bg-card">
      <ul className="container flex overflow-x-auto [scrollbar-width:none]">
        {items.map(([id, label]) => (
          <li key={id} className="shrink-0">
            <a
              href={`#${id}`}
              onClick={(event) => {
                const target = document.getElementById(id);
                if (!target) return;
                // Giữ nguyên lịch sử của router
                event.preventDefault();
                target.scrollIntoView({ behavior: 'instant', block: 'start' });
                target.setAttribute('tabindex', '-1');
                target.focus({ preventScroll: true });
              }}
              className="flex min-h-12 items-center border-b-2 border-transparent px-3 text-sm font-medium text-foreground/75 hover:border-primary hover:text-primary-text"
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
