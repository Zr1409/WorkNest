import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface SpinnerProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
}

const SIZE_MAP = {
  xs: 'h-3.5 w-3.5',
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-9 w-9',
} as const;

export function Spinner({
  size = 'md',
  label: labelProp,
  className,
  ...props
}: SpinnerProps) {
  const { t } = useLanguage();
  const label = labelProp ?? t("common.loading");
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center justify-center gap-2', className)}
      {...props}
    >
      <Loader2
        className={cn('animate-spin text-primary', SIZE_MAP[size])}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}
export default Spinner;
