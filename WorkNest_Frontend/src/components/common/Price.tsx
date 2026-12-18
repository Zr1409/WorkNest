import * as React from 'react';
import { cn } from '@/lib/utils';
import { formatPrice, formatPriceRange } from '@/lib/currency';
import { useLanguage } from "@/contexts/LanguageContext";

export interface PriceProps extends React.HTMLAttributes<HTMLSpanElement> {
  amount?: number | string | null;
  maxAmount?: number | string | null;
  currency?: string;
  unit?: string;
  compact?: boolean;
  fallback?: string;
}

/** @deprecated Dùng formatPrice / formatVndExact trong "@/lib/currency". Giữ để tương thích. */
export function formatVnd(value: number | string, compact = false, currency = 'VND'): string {
  return currency === 'VND' ? formatPrice(value, { compact }) : String(value);
}

export function Price({
  amount,
  maxAmount,
  currency = 'VND',
  unit,
  compact = false,
  fallback: fallbackProp,
  className,
  ...props
}: PriceProps) {
  const { t } = useLanguage();
  const fallback = fallbackProp ?? t("common.negotiable");
  if (amount === null || amount === undefined || amount === '') {
    return (
      <span
        className={cn('font-semibold text-foreground tabular-nums', className)}
        {...props}
      >
        {fallback}
      </span>
    );
  }

  const formatted =
    currency === 'VND'
      ? formatPriceRange(amount, maxAmount, { compact })
      : [amount, maxAmount].filter((v) => v !== null && v !== undefined && v !== '').join(' – ');

  return (
    <span
      className={cn('inline-flex items-baseline gap-1 tabular-nums', className)}
      {...props}
    >
      <span className="font-semibold text-foreground">
        {formatted}
      </span>
      {unit && (
        <span className="text-xs font-normal text-muted-foreground">
          /{unit}
        </span>
      )}
    </span>
  );
}
export default Price;
