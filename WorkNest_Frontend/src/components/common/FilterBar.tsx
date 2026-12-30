import * as React from 'react';
import { X, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export function ClearFiltersButton({ onClear, className }: { onClear: () => void; className?: string }) {
  const { t } = useLanguage();
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClear}
      leftIcon={<RotateCcw aria-hidden="true" />}
      className={cn('border-primary/50 bg-primary-50 px-3.5 hover:bg-primary-100', className)}
    >
      {t("common.clearFilter")}
    </Button>
  );
}

export interface FilterChipItem {
  key: string;
  label: React.ReactNode;
  onRemove?: () => void;
}

export interface FilterChipsProps extends React.HTMLAttributes<HTMLDivElement> {
  chips: FilterChipItem[];
  onClearAll?: () => void;
  clearLabel?: React.ReactNode;
}

export function FilterChips({
  chips,
  onClearAll,
  clearLabel: clearLabelProp,
  className,
  ...props
}: FilterChipsProps) {
  const { t } = useLanguage();
  const clearLabel = clearLabelProp ?? t("jobs.clearFilters");
  if (!chips || chips.length === 0) return null;

  return (
    <div
      className={cn('flex flex-wrap items-center gap-2', className)}
      {...props}
    >
      {chips.map((chip) => (
        <span
          key={chip.key}
          className="inline-flex h-7 items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 pl-3 pr-1.5 text-xs font-medium text-primary-text"
        >
          <span>{chip.label}</span>
          {chip.onRemove && (
            <button
              type="button"
              onClick={chip.onRemove}
              className="inline-flex h-4 w-4 items-center justify-center rounded-full transition-colors hover:bg-primary/20"
              aria-label={t("filter.removeOne")}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </span>
      ))}
      {onClearAll && chips.length > 1 && (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onClearAll}
          leftIcon={<RotateCcw className="h-3 w-3" />}
        >
          {clearLabel}
        </Button>
      )}
    </div>
  );
}

export function FilterBar({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export default FilterBar;
