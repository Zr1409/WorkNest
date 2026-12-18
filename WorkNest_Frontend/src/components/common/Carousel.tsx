import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

/**
 * Băng trượt ngang kiểu Freeio, không cần thư viện: cuộn bằng CSS scroll-snap,
 * vuốt được trên điện thoại, hai nút tròn trước/sau trên màn từ 768 px.
 * Mỗi phần tử con là một thẻ; số thẻ hiển thị đặt bằng `itemClassName` (mặc định 1 → 2 → 3 → 4).
 */
export function Carousel({
  label,
  children,
  itemClassName = 'basis-[85%] sm:basis-[calc((100%-20px)/2)] lg:basis-[calc((100%-40px)/3)] xl:basis-[calc((100%-60px)/4)]',
  className,
}: {
  label: string;
  children: React.ReactNode;
  itemClassName?: string;
  className?: string;
}) {
  const { t } = useLanguage();
  const track = React.useRef<HTMLUListElement>(null);
  const [edge, setEdge] = React.useState({ start: true, end: false });

  const update = React.useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft <= 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  React.useEffect(() => {
    const el = track.current;
    if (!el) return;
    update();
    el.addEventListener('scroll', update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      observer.disconnect();
    };
  }, [update]);

  const move = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: 'smooth' });
  };

  const items = React.Children.toArray(children);
  const arrow =
    'absolute top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-foreground shadow-md transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:pointer-events-none disabled:opacity-0 md:flex';

  return (
    <div className={cn('relative', className)} role="region" aria-roledescription="carousel" aria-label={label}>
      <ul
        ref={track}
        className="-mx-1 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-1 pb-3 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, index) => (
          <li key={index} className={cn('min-w-0 shrink-0 snap-start', itemClassName)}>
            {item}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => move(-1)} disabled={edge.start} aria-label={t('carousel.prev')} className={cn(arrow, '-left-5')}>
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button type="button" onClick={() => move(1)} disabled={edge.end} aria-label={t('carousel.next')} className={cn(arrow, '-right-5')}>
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

export default Carousel;
