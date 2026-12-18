import * as React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export interface StatCardProps extends React.HTMLAttributes<HTMLDivElement> {
  label: React.ReactNode;
  value: React.ReactNode;
  delta?: number | string;
  deltaLabel?: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  icon?: React.ReactNode;
}

export function StatCard({
  label,
  value,
  delta,
  deltaLabel,
  trend,
  icon,
  className,
  ...props
}: StatCardProps) {
  const computedTrend: 'up' | 'down' | 'neutral' = React.useMemo(() => {
    if (trend) return trend;
    if (typeof delta === 'number') {
      if (delta > 0) return 'up';
      if (delta < 0) return 'down';
    }
    return 'neutral';
  }, [trend, delta]);

  return (
    <Card className={cn('p-5 md:p-6 transition-shadow duration-150 hover:border-border-strong hover:shadow-card-hover', className)} {...props}>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-muted-foreground">
          {label}
        </span>
        {icon && (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-50 dark:bg-primary/15 text-foreground [&_svg]:size-5">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-2 break-words font-display text-2xl font-bold tracking-tight text-foreground md:text-3xl tabular-nums">
        {value}
      </div>

      {(delta !== undefined || deltaLabel) && (
        <div className="mt-2 flex items-center gap-1.5 text-xs">
          {delta !== undefined && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 font-semibold tabular-nums',
                computedTrend === 'up' && 'text-success',
                computedTrend === 'down' && 'text-destructive',
                computedTrend === 'neutral' && 'text-muted-foreground'
              )}
            >
              {computedTrend === 'up' && <TrendingUp className="h-3.5 w-3.5" />}
              {computedTrend === 'down' && (
                <TrendingDown className="h-3.5 w-3.5" />
              )}
              {typeof delta === 'number' ? `${delta > 0 ? '+' : ''}${delta}%` : delta}
            </span>
          )}
          {deltaLabel && (
            <span className="text-muted-foreground">{deltaLabel}</span>
          )}
        </div>
      )}
    </Card>
  );
}
export default StatCard;
