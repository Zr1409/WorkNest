import * as React from 'react';
import { Card } from '@/components/ui/card';
import { CompanyLogo } from './CompanyLogo';
import { RatingStars } from './RatingStars';
import { cn } from '@/lib/utils';

export interface ReviewCardProps extends React.HTMLAttributes<HTMLDivElement> {
  reviewer: string;
  avatar?: string | null;
  rating: number;
  date?: string;
  project?: string;
  comment?: string;
  meta?: React.ReactNode;
}

/**
 * Thẻ đánh giá chuẩn WorkNest Solid Blue: avatar, tên người đánh giá, số sao, ngày, dự án và nội dung nhận xét.
 */
export function ReviewCard({
  reviewer,
  avatar,
  rating,
  date,
  project,
  comment,
  meta,
  className,
  ...props
}: ReviewCardProps) {
  return (
    <Card className={cn('p-5', className)} {...props}>
      <div className="flex items-start gap-3.5">
        <CompanyLogo
          fit="cover"
          src={avatar}
          name={reviewer || project}
          className="h-11 w-11 shrink-0 rounded-full"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-display text-[15px] font-semibold text-foreground">
                {reviewer}
              </p>
              {project && (
                <p className="truncate text-xs font-medium text-muted-foreground">{project}</p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <RatingStars rating={rating} size="sm" />
              {date && (
                <span className="text-xs tabular-nums text-muted-foreground">{date}</span>
              )}
            </div>
          </div>
          {comment && (
            <p className="mt-2.5 text-sm leading-relaxed text-foreground/90 whitespace-pre-line break-words">
              {comment}
            </p>
          )}
          {meta && <div className="mt-2.5 text-xs text-muted-foreground">{meta}</div>}
        </div>
      </div>
    </Card>
  );
}

export default ReviewCard;
