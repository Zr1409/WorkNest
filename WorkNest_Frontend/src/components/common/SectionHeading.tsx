import * as React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface SectionHeadingProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  overline?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actionHref?: string;
  actionLabel?: React.ReactNode;
  action?: React.ReactNode;
  align?: 'left' | 'center';
}

export function SectionHeading({
  overline,
  title,
  description,
  actionHref,
  actionLabel: actionLabelProp,
  action,
  align = 'left',
  className,
  ...props
}: SectionHeadingProps) {
  const { t } = useLanguage();
  const actionLabel = actionLabelProp ?? t("common.viewAll");
  return (
    <div
      className={cn(
        'reveal flex flex-col gap-3',
        align === 'center'
          ? 'items-center text-center'
          : 'md:flex-row md:items-end md:justify-between',
        className
      )}
      {...props}
    >
      <div className={cn('space-y-2', align === 'center' && 'max-w-2xl')}>
        {overline && (
          <p className="eyebrow">{overline}</p>
        )}
        <h2 className="text-h2 text-foreground">{title}</h2>
        {description && (
          <p className="max-w-2xl text-sm text-muted-foreground md:text-base leading-relaxed">
            {description}
          </p>
        )}
      </div>

      {action ? (
        <div className="shrink-0">{action}</div>
      ) : actionHref ? (
        <Link
          to={actionHref}
          className="group inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-text transition-colors hover:text-primary"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : null}
    </div>
  );
}
export default SectionHeading;
