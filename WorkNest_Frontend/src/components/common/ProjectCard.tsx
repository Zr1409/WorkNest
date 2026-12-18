import * as React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { StatusBadge } from './StatusBadge';
import { Price } from './Price';
import { IconDeadline, IconProjects } from '@/components/icons';
import { cn } from '@/lib/utils';

export interface ProjectCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'id'> {
  id: string | number;
  title: string;
  counterpart?: string;
  status?: string | null;
  progress?: number;
  budget?: number | string | null;
  deadline?: string;
  href?: string;
  meta?: React.ReactNode;
}

/**
 * Thẻ dự án chuẩn WorkNest Solid Blue: tiêu đề, đối tác, trạng thái, thanh tiến độ, ngân sách và hạn chót.
 */
export function ProjectCard({
  id,
  title,
  counterpart,
  status,
  progress,
  budget,
  deadline,
  href,
  meta,
  className,
  ...props
}: ProjectCardProps) {
  const link = href ?? `/projects/${id}`;
  const pct = typeof progress === 'number' ? Math.max(0, Math.min(100, progress)) : undefined;

  return (
    <Card
      variant="interactive"
      className={cn('group relative flex flex-col gap-4 p-5', className)}
      {...props}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-foreground">
            <IconProjects size={20} className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="line-clamp-2 font-display text-base font-semibold leading-snug text-foreground">
              <Link to={link} className="after:absolute after:inset-0 group-hover:text-primary-text">
                {title}
              </Link>
            </h3>
            {counterpart && (
              <p className="mt-0.5 truncate text-sm text-muted-foreground">{counterpart}</p>
            )}
          </div>
        </div>
        {status && <StatusBadge status={status} size="sm" />}
      </div>

      {pct !== undefined && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground tabular-nums">
            <span>{pct}%</span>
          </div>
          <Progress value={pct} className="h-2" />
        </div>
      )}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-3.5 text-sm">
        {budget !== undefined && budget !== null ? (
          <span className="font-semibold tabular-nums text-nest-text [&_span]:text-inherit">
            <Price amount={budget} compact />
          </span>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
          {deadline && (
            <span className="inline-flex items-center gap-1.5">
              <IconDeadline size={15} className="h-3.5 w-3.5 text-foreground/75" aria-hidden="true" />
              {deadline}
            </span>
          )}
          {meta}
        </div>
      </div>
    </Card>
  );
}

export default ProjectCard;
