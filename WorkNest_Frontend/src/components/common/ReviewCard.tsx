import * as React from 'react';
import { Card } from '@/components/ui/card';
import { CompanyLogo } from './CompanyLogo';
import { RatingStars } from './RatingStars';
import { useLanguage } from '@/contexts/LanguageContext';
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
  const { t } = useLanguage();
  return (
    <Card className={cn('rounded-xl bg-background p-4 shadow-none sm:p-5', className)} {...props}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <CompanyLogo src={avatar} name={reviewer || project} fit="cover" className="h-10 w-10 rounded-full" />
          <h3 className="min-w-0 break-words text-[15px] font-semibold tracking-normal">{project || reviewer}</h3>
        </div>
        {rating > 0 ? (
          <RatingStars rating={rating} className="shrink-0 text-warning-700 dark:text-warning" />
        ) : (
          <span className="text-sm text-muted-foreground">{t('common.noReviews')}</span>
        )}
      </div>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 break-words text-[13px] text-muted-foreground">
        {reviewer && project && <span className="min-w-0">{reviewer}</span>}
        {date && <span>{date}</span>}
        {meta}
      </div>
      {comment && <p className="mt-2 max-w-[72ch] whitespace-pre-line break-words text-sm leading-6">{comment}</p>}
    </Card>
  );
}

export default ReviewCard;
