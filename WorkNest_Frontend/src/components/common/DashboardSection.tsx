import { Link } from 'react-router-dom';
import { ErrorState } from '@/components/common/ErrorState';
import { useLanguage } from '@/contexts/LanguageContext';
import type { Block } from '@/hooks/useBlock';
import { cn } from '@/lib/utils';

/** Một khối dashboard có đủ đang tải, lỗi kèm thử lại và rỗng. `card` bọc cả khối trong thẻ trắng (dùng ở cột phải). */
export function DashboardSection<T>({
  title,
  to,
  block,
  retry,
  empty,
  card = false,
  children,
}: {
  title: string;
  to?: string;
  block: Block<T[]>;
  retry: () => void;
  empty: string;
  card?: boolean;
  children: (list: T[]) => React.ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <section className={cn(card && 'rounded-2xl border border-border bg-card p-5')}>
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className={cn('font-semibold', card ? 'text-base' : 'text-lg')}>{title}</h2>
        {to && (
          <Link to={to} className="shrink-0 text-sm font-semibold text-primary-text hover:underline">
            {t('common.viewAll')}
          </Link>
        )}
      </div>
      {block.state === 'loading' ? (
        <div aria-busy="true" className={cn('divide-y divide-border', !card && 'rounded-2xl border border-border bg-card')}>
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex justify-between gap-6 px-4 py-4">
              <div className="skeleton h-4 w-3/5 rounded-md" />
              <div className="skeleton h-4 w-16 rounded-md" />
            </div>
          ))}
        </div>
      ) : block.state === 'error' ? (
        <ErrorState onRetry={retry} className="py-5" />
      ) : block.data?.length ? (
        children(block.data)
      ) : (
        <p className="rounded-xl border border-dashed border-border px-4 py-5 text-sm text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}

export default DashboardSection;
