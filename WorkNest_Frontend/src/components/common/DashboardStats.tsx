import type { ComponentType, CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { AnimatedCounter } from '@/components/common/AnimatedCounter';
import { Skeleton } from '@/components/ui/skeleton';
import type { Block } from '@/hooks/useBlock';
import { cn } from '@/lib/utils';

export interface DashboardStat {
  label: string;
  to: string;
  state: Block<unknown>['state'];
  value?: number;
  icon?: ComponentType<{ className?: string; strokeWidth?: number }>;
}

/**
 * Hàng thẻ số liệu kiểu Freeio dashboard: nhãn, số lớn, icon nét mảnh trong vòng tròn bên phải.
 * Số đếm tăng dần khi tải xong. Lỗi thì hiện "–", không bao giờ hiện 0 thay cho số chưa lấy được.
 */
export function DashboardStats({ items, className }: { items: DashboardStat[]; className?: string }) {
  return (
    <ul className={cn('grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4', className)}>
      {items.map(({ icon: Icon, ...item }, index) => (
        <li key={item.label} className="stagger-item min-w-0" style={{ '--i': index } as CSSProperties}>
          <Link
            to={item.to}
            className="card-lift group flex h-full items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4 shadow-card transition-all duration-150 hover:border-primary/45 hover:shadow-card-hover sm:p-6"
          >
            <span className="min-w-0">
              <span className="block text-sm font-medium leading-5 [overflow-wrap:anywhere] text-muted-foreground">{item.label}</span>
              <span className="mt-2 block font-display text-[26px] font-bold leading-8 tracking-tight tabular-nums text-foreground sm:text-[30px] sm:leading-9">
                {item.state === 'loading' ? (
                  <Skeleton className="h-8 w-12" />
                ) : item.state === 'error' || item.value == null ? (
                  '–'
                ) : (
                  <AnimatedCounter value={item.value} />
                )}
              </span>
            </span>
            {Icon && (
              <span className="flex h-10 w-10 min-[360px]:hidden sm:h-12 sm:w-12 sm:!flex shrink-0 items-center justify-center rounded-full bg-primary-50 text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground dark:bg-primary/15">
                <Icon className="size-5 sm:size-6" strokeWidth={1.6} aria-hidden="true" />
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default DashboardStats;
