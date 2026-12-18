import * as React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface ErrorStateProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  title?: React.ReactNode;
  headingLevel?: 'h1' | 'h2' | 'h3';
  description?: React.ReactNode;
  retryLabel?: React.ReactNode;
  onRetry?: () => void;
}

export function ErrorState({
  title: titleProp,
  headingLevel = 'h3',
  description: descriptionProp,
  retryLabel: retryLabelProp,
  onRetry,
  className,
  ...props
}: ErrorStateProps) {
  const { t } = useLanguage();
  const title = titleProp ?? t("errorState.title");
  const description = descriptionProp ?? t("errorState.description");
  const retryLabel = retryLabelProp ?? t("common.retry");
  const Heading = headingLevel;
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-destructive/25 bg-destructive/5 px-6 py-10 text-center',
        className
      )}
      {...props}
    >
      <div aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
        <AlertTriangle className="h-6 w-6" />
      </div>
      <Heading
        className={cn(
          'mt-4 font-display font-semibold text-foreground',
          headingLevel === 'h1' ? 'text-title' : 'text-base',
        )}
      >
        {title}
      </Heading>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground leading-relaxed">
          {description}
        </p>
      )}
      {onRetry && (
        <div className="mt-5">
          <Button
            variant="outline"
            size="md"
            leftIcon={<RotateCw className="h-4 w-4" />}
            onClick={onRetry}
          >
            {retryLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
export default ErrorState;
