import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface StepItem {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
}

export interface StepperProps extends React.HTMLAttributes<HTMLDivElement> {
  steps: StepItem[];
  currentStep: number;
  size?: 'sm' | 'md';
}

export function Stepper({
  steps,
  currentStep,
  size = 'md',
  className,
  ...props
}: StepperProps) {
  const { t } = useLanguage();
  return (
    <div
      role="list"
      aria-label={t("stepper.aria")}
      className={cn('flex w-full items-center justify-between gap-2', className)}
      {...props}
    >
      {steps.map((step, index) => {
        const isCompleted = index < currentStep;
        const isCurrent = index === currentStep;

        return (
          <React.Fragment key={index}>
            <div
              role="listitem"
              aria-current={isCurrent ? 'step' : undefined}
              className="flex items-center gap-2.5"
            >
              <div
                className={cn(
                  'flex shrink-0 items-center justify-center rounded-full font-display font-semibold transition-colors tabular-nums',
                  size === 'sm' ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-sm',
                  isCompleted &&
                    'bg-primary text-primary-foreground shadow-xs',
                  isCurrent &&
                    'border-2 border-primary bg-primary/10 text-primary-text ring-4 ring-primary/15',
                  !isCompleted &&
                    !isCurrent &&
                    'border border-border-strong bg-card text-muted-foreground'
                )}
              >
                {isCompleted ? (
                  <Check className="h-4 w-4 stroke-[2.5]" />
                ) : (
                  step.icon ?? index + 1
                )}
              </div>
              <div className="hidden sm:block">
                <p
                  className={cn(
                    'text-sm font-semibold leading-tight',
                    isCurrent || isCompleted
                      ? 'text-foreground'
                      : 'text-muted-foreground'
                  )}
                >
                  {step.title}
                </p>
                {step.description && (
                  <p className="text-xs text-muted-foreground">
                    {step.description}
                  </p>
                )}
              </div>
            </div>

            {index < steps.length - 1 && (
              <div
                className={cn(
                  'h-0.5 flex-1 rounded-full transition-colors',
                  isCompleted ? 'bg-primary' : 'bg-border'
                )}
                aria-hidden="true"
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
export default Stepper;
