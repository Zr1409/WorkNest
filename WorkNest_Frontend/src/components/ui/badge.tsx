import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex max-w-full items-center justify-center gap-1.5 rounded-2xl text-center align-middle whitespace-normal [overflow-wrap:anywhere] [&>svg]:shrink-0 border font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 select-none',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-primary text-primary-foreground shadow-xs hover:bg-primary/90',
        solid:
          'border-transparent bg-primary text-primary-foreground shadow-xs hover:bg-primary/90',
        soft:
          'border-transparent bg-mint text-primary-600 dark:bg-primary/15 dark:text-primary-text',
        secondary:
          'border-transparent bg-mint-surface text-muted-foreground dark:bg-muted',
        destructive:
          'border-transparent bg-destructive-50 text-destructive-700 dark:bg-destructive/15 dark:text-destructive',
        success:
          'border-transparent bg-success-100 text-success-700 dark:bg-success/15 dark:text-success',
        warning:
          'border-transparent bg-amber-soft text-amber-text dark:bg-warning/15 dark:text-warning',
        info:
          'border-info/20 bg-info/10 text-info-700 dark:text-info',
        rejected:
          'border-destructive/20 bg-destructive/10 text-destructive-700 dark:text-destructive',
        outline:
          'border-border-strong bg-transparent text-foreground hover:bg-accent',
      },
      size: {
        sm: 'px-2.5 py-[3px] text-xs leading-4',
        md: 'px-3 py-[5px] text-xs leading-4',
        default: 'px-3 py-[5px] text-xs leading-4',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean;
}

function Badge({ className, variant, size, dot = false, children, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot && (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-current"
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}

export { Badge, badgeVariants };
