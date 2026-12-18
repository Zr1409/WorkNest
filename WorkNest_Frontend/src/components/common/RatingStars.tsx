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
  const rounded = Math.round(safeRating);
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';

  return (
    <div
      className={cn('inline-flex items-center gap-1.5 text-sm', className)}
      aria-label={t("rating.aria").replace("{value}", safeRating.toFixed(1)).replace("{max}", String(max))}
      {...props}
    >
      <div className="inline-flex items-center gap-0.5">
        {Array.from({ length: max }).map((_, idx) => (
          <Star
            key={idx}
            className={cn(
              iconSize,
              idx < rounded
                ? 'fill-warning text-warning'
                : 'fill-muted text-border-strong'
            )}
            aria-hidden="true"
          />
        ))}
      </div>
      {showValue && (
        <span className="font-semibold text-foreground tabular-nums">
          {safeRating.toFixed(1)}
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
