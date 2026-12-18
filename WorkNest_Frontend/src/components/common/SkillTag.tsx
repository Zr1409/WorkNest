import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SkillTagProps extends React.HTMLAttributes<HTMLSpanElement> {
  active?: boolean;
  onRemove?: () => void;
}

export function SkillTag({
  children,
  active = false,
  className,
  ...props
}: SkillTagProps) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-lg px-2.5 text-xs font-medium transition-colors',
        active
          ? 'bg-primary/10 text-primary-text ring-1 ring-inset ring-primary/20'
          : 'bg-muted text-foreground/80 hover:bg-accent hover:text-foreground',
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export interface SkillListProps extends React.HTMLAttributes<HTMLDivElement> {
  skills: string[];
  max?: number;
}

export function SkillList({
  skills = [],
  max = 4,
  className,
  ...props
}: SkillListProps) {
  const visible = skills.slice(0, max);
  const remaining = skills.length - visible.length;

  return (
    <div
      className={cn('flex flex-wrap items-center gap-1.5', className)}
      {...props}
    >
      {visible.map((skill, idx) => (
        <SkillTag key={`${skill}-${idx}`}>{skill}</SkillTag>
      ))}
      {remaining > 0 && (
        <span className="inline-flex h-6 items-center rounded-lg bg-muted/70 px-2 text-xs font-semibold text-muted-foreground tabular-nums">
          +{remaining}
        </span>
      )}
    </div>
  );
}
export default SkillTag;
