import * as React from 'react';
import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface RatingStarsProps extends React.HTMLAttributes<HTMLDivElement> {
  rating: number;
  max?: number;
  count?: number;
  showValue?: boolean;
  size?: 'sm' | 'md';
}

export function RatingStars({
  rating,
  max = 5,
  count,
  showValue = true,
  size = 'sm',
  className,
  ...props
}: RatingStarsProps) {
  const { t } = useLanguage();
  const safeRating = Math.max(0, Math.min(max, Number(rating) || 0));
  const value = safeRating.toFixed(1);
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <div
      className={cn('inline-flex items-center gap-1.5 text-sm text-foreground', className)}
      aria-label={t("rating.aria").replace("{value}", value).replace("{max}", String(max))}
      {...props}
    >
      <div className="inline-flex items-center gap-0.5">
        {Array.from({ length: max }, (_, idx) => {
          const fill = Math.min(1, Math.max(0, Number(value) - idx));
          return (
            <span key={idx} className={cn('relative inline-flex', iconSize)} aria-hidden="true">
              {fill < 1 && <Star className="h-full w-full fill-border-strong text-border-strong" />}
              {fill > 0 && (
                <Star
                  className="absolute inset-0 h-full w-full fill-warning text-warning"
                  style={fill < 1 ? { clipPath: `inset(0 ${(1 - fill) * 100}% 0 0)` } : undefined}
                />
              )}
            </span>
          );
        })}
      </div>
      {showValue && (
        <span className="font-semibold tabular-nums">
          {value}
        </span>
      )}
      {count !== undefined && (
        <span className="text-xs text-muted-foreground tabular-nums">
          ({count})
        </span>
      )}
    </div>
  );
}
export default RatingStars;
