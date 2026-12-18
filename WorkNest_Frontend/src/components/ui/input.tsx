import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, leftIcon, rightIcon, ...props }, ref) => {
    // Ô không có nhãn gắn bằng id thì lấy placeholder làm tên cho trình đọc màn hình
    const fallbackName =
      props['aria-label'] ?? (props.id || props['aria-labelledby'] ? undefined : props.placeholder);
    const baseClasses = cn(
      'flex h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3.5 py-2 text-[15px] text-foreground aria-invalid:border-destructive transition duration-base ease-out-soft',
      'placeholder:text-muted-foreground hover:border-border-strong',
      'focus-visible:outline-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-ring/35',
      'disabled:cursor-not-allowed disabled:bg-muted/60 disabled:text-muted-foreground disabled:opacity-70',
      error &&
        'border-destructive focus-visible:border-destructive focus-visible:ring-destructive/15',
      leftIcon && 'pl-10',
      rightIcon && 'pr-10',
      className
    );

    if (!leftIcon && !rightIcon) {
      return (
        <input
          type={type}
          className={baseClasses}
          ref={ref}
          aria-invalid={error || undefined}
          {...props}
          aria-label={fallbackName}
        />
      );
    }

    return (
      <div className="relative flex w-full items-center">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3.5 flex items-center text-muted-foreground [&_svg]:size-4">
            {leftIcon}
          </span>
        )}
        <input
          type={type}
          className={baseClasses}
          ref={ref}
          aria-invalid={error || undefined}
          {...props}
          aria-label={fallbackName}
        />
        {rightIcon && (
          <span className="absolute right-3 flex items-center text-muted-foreground [&_svg]:size-4">
            {rightIcon}
          </span>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';

export { Input };
