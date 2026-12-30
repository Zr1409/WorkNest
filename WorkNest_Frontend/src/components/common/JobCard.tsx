import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  IconBriefcase,
  IconCalendarPosted,
  IconDeadline,
  IconLocation,
  IconSaved,
} from '@/components/icons';
import { CompanyLogo } from './CompanyLogo';
import { StatusBadge } from './StatusBadge';
import { Price } from './Price';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import { useEmployerDirectory } from '@/hooks/useEmployerDirectory';
import { DemoTag } from './DemoNotice';

export interface JobCardProps extends Omit<React.HTMLAttributes<HTMLElement>, 'id'> {
  id: string | number;
  title: string;
  companyName?: string;
  companyLogo?: string | null;
  location?: string;
  postedAt?: string;
  deadline?: string;
  skills?: string[];
  minBudget?: number | string | null;
  maxBudget?: number | string | null;
  budgetText?: React.ReactNode;
  jobType?: string;
  /** Mô tả ngắn (chữ thuần) hiện 2 dòng ở dạng `row`. */
  description?: string;
  status?: string | null;
  isSaved?: boolean;
  onToggleSave?: (id: string | number) => void;
  href?: string;
  /** `row` cho danh sách, `card` cho lưới việc nổi bật. */
  variant?: 'row' | 'card';
  /** Dạng `row` trong trang danh sách: cột tiền tách bằng vạch dọc, giá lớn và nút (kiểu Freeio project list). */
  wide?: boolean;
}

/**
 * Một việc = một dòng: việc gì và của ai ở bên trái, tiền và thời hạn thành cột thẳng hàng ở bên phải.
 * Xếp nhiều dòng trong một khung `divide-y`. Dưới 640px cột tiền xuống dưới tên việc.
 * Dạng `card` dùng cho việc nổi bật: tiền và thời hạn thành chân thẻ thẳng hàng.
 */
export function JobCard({
  id,
  title,
  companyName: companyNameProp,
  companyLogo,
  location,
  postedAt,
  deadline,
  skills = [],
  minBudget,
  maxBudget,
  budgetText,
  jobType,
  description,
  status,
  isSaved = false,
  onToggleSave,
  href,
  variant = 'row',
  wide = false,
  className,
  ...props
}: JobCardProps) {
  const { t } = useLanguage();
  const companyName = companyNameProp || t('jobCard.defaultCompany');
  const { sampleCompany } = useEmployerDirectory();
  // Nhãn chỉ dành cho tin mẫu mượn tên thương hiệu thật; các tin mẫu khác ghi chung một dòng ở trang
  const borrowed = Boolean(sampleCompany(companyLogo)?.brandId);

  const locationInfo = location && (
    <span className="inline-flex min-w-0 items-center gap-1.5" title={location}>
      <IconLocation size={16} className="text-foreground/75" aria-hidden="true" />
      <span className="truncate">{location}</span>
    </span>
  );
  const postedInfo = postedAt && (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <IconCalendarPosted size={16} className="text-foreground/75" aria-hidden="true" />
      {postedAt}
    </span>
  );

  const saveBesideBudget = variant === 'row' && !wide;
  const saveButton = onToggleSave && (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggleSave(id);
      }}
      aria-pressed={isSaved}
      aria-label={`${isSaved ? t('jobCard.unsave') : t('jobCard.save')}: ${title}`}
      className={cn(
        'bookmark-btn z-10 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border shadow-xs transition-[color,background-color,border-color,transform] duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card motion-safe:active:scale-90',
        saveBesideBudget ? 'relative' : 'absolute right-3 top-3',
        isSaved
          ? 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-400/40 dark:bg-rose-400/10 dark:text-rose-400 dark:hover:bg-rose-400/20'
          : 'border-input bg-card text-muted-foreground hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-400/50 dark:hover:bg-rose-400/10 dark:hover:text-rose-400',
      )}
    >
      <IconSaved size={20} fill={isSaved ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  );

  if (variant === 'card') {
    return (
      <article
        className={cn(
          'card-lift group relative flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 shadow-card hover:border-primary/45 hover:shadow-card-hover',
          className,
        )}
        {...props}
      >
        <div className={cn('flex gap-3.5', onToggleSave && 'pr-10')}>
          <CompanyLogo src={companyLogo} name={companyName} size="lg" className="rounded-xl border border-border/80 bg-card shadow-2xs transition-transform duration-card ease-spring motion-safe:group-hover:scale-105" />
          <div className="min-w-0">
            <h3 className="line-clamp-2 font-display text-[16px] font-bold leading-snug tracking-tight text-foreground">
              <Link to={href ?? `/jobs/${id}`} className="transition-colors after:absolute after:inset-0 group-hover:text-primary-text">
                {title}
              </Link>
            </h3>
            <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm font-medium text-muted-foreground">
              <span className="max-w-full truncate" title={companyName}>{companyName}</span>
              {borrowed && <DemoTag />}
            </p>
          </div>
        </div>
        {(location || postedAt || jobType) && (
          <div className="mt-4 flex flex-col gap-1.5 text-[13px] text-muted-foreground">
            {(location || postedAt) && (
              <p className="flex items-center gap-4">
                {locationInfo}
                {postedInfo}
              </p>
            )}
            {jobType && (
              <p className="flex items-center gap-1.5" title={jobType}>
                <IconBriefcase size={16} className="text-foreground/75" aria-hidden="true" />
                <span className="truncate">{jobType}</span>
              </p>
            )}
          </div>
        )}
        {skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {skills.slice(0, 3).map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-text dark:bg-primary/15"
              >
                {skill}
              </span>
            ))}
            {skills.length > 3 && (
              <span className="inline-flex items-center px-1 text-xs font-medium text-muted-foreground">
                +{skills.length - 3}
              </span>
            )}
          </div>
        )}
        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-t border-border/80 pt-3.5">
            <span className="text-[16px] font-bold tabular-nums text-nest-text [&_span]:text-inherit">
              {budgetText ?? <Price amount={minBudget} maxAmount={maxBudget} compact />}
            </span>
            {deadline && <span className="text-xs font-medium tabular-nums text-muted-foreground">{deadline}</span>}
            {status && <StatusBadge status={status} size="sm" />}
          </div>
        </div>
        {saveButton}
      </article>
    );
  }

  return (
    <article
      className={cn(
        'group relative flex gap-3 px-4 py-5 transition-colors hover:bg-accent/40 focus-within:bg-accent/40 sm:gap-4 sm:px-5',
        className,
      )}
      {...props}
    >
      <CompanyLogo src={companyLogo} name={companyName} size="lg" className="h-14 w-14 rounded-xl border border-border/80 bg-card sm:h-16 sm:w-16" />

      <div className={cn('flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:justify-between sm:gap-6', wide && 'md:items-stretch')}>
        <div className={cn('min-w-0', wide && onToggleSave && 'pr-11 sm:pr-0')}>
          <h3 className="line-clamp-2 text-[17px] font-semibold leading-6 tracking-normal">
            {/* after:inset-0 biến cả dòng thành vùng bấm mà không lồng nút vào trong thẻ a */}
            <Link to={href ?? `/jobs/${id}`} className="after:absolute after:inset-0 hover:text-primary-text">
              {title}
            </Link>
          </h3>
          <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-foreground/80">
            <span className="max-w-full truncate" title={companyName}>{companyName}</span>
            {borrowed && <DemoTag />}
          </p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            {locationInfo}
            {jobType && (
              <span className="inline-flex items-center gap-1.5">
                <IconBriefcase size={16} className="h-4 w-4 shrink-0 text-foreground/75" aria-hidden="true" />
                {jobType}
              </span>
            )}
            {postedInfo}
          </p>
          {description && (
            <p className="mt-2 line-clamp-2 max-w-[72ch] text-sm leading-6 text-muted-foreground">{description}</p>
          )}
          {skills.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {skills.slice(0, 4).map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-medium text-primary-text dark:bg-primary/15"
                >
                  {skill}
                </span>
              ))}
              {skills.length > 4 && (
                <span className="inline-flex items-center px-1 text-xs text-muted-foreground">
                  +{skills.length - 4}
                </span>
              )}
            </div>
          )}
        </div>

        {wide ? (
          <div className="flex shrink-0 flex-col gap-1 border-t border-border pt-3 sm:w-56 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0 sm:text-right">
            <span className={cn('text-[20px] font-bold leading-7 tabular-nums text-foreground [&_span]:text-inherit', onToggleSave ? 'sm:mt-10' : 'sm:mt-8')}>
              {budgetText ?? <Price amount={minBudget} maxAmount={maxBudget} compact />}
            </span>
            <span className="text-[13px] text-muted-foreground">{t('jobCard.budgetLabel')}</span>
            {deadline && (
              <span className="inline-flex items-center gap-1.5 text-[13px] tabular-nums text-muted-foreground sm:justify-end">
                <IconDeadline size={16} className="h-4 w-4 shrink-0 text-foreground/75" aria-hidden="true" />
                {deadline}
              </span>
            )}
            {status && <StatusBadge status={status} size="sm" />}
            <span
              aria-hidden="true"
              className="mt-3 inline-flex min-h-10 items-center justify-center rounded-lg bg-primary-50 px-4 text-sm font-semibold text-primary-text transition-colors group-hover:bg-primary group-hover:text-primary-foreground dark:bg-primary/15"
            >
              {t('jobCard.viewDetail')}
            </span>
          </div>
        ) : (
          <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 sm:w-52 sm:flex-col sm:items-end sm:text-right">
            <div className={cn('inline-flex max-w-full items-center gap-2.5', onToggleSave && 'sm:-mt-2')}>
              {saveButton}
              <span className="min-w-0 text-[15px] font-semibold tabular-nums text-nest-text sm:min-w-[6.5rem] [&_span]:text-inherit">
                {budgetText ?? <Price amount={minBudget} maxAmount={maxBudget} compact />}
              </span>
            </div>
            {deadline && <span className="text-[13px] tabular-nums text-muted-foreground">{deadline}</span>}
            {status && <StatusBadge status={status} size="sm" />}
            {/* Cả thẻ đã là liên kết; nhãn này chỉ báo hiệu hành động, không phải nút riêng */}
            <span
              aria-hidden="true"
              className="mt-2 hidden min-h-9 items-center rounded-lg border border-primary/30 px-3 text-sm font-semibold text-primary-text transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground sm:inline-flex"
            >
              {t('jobCard.viewDetail')}
            </span>
          </div>
        )}
      </div>

      {wide && saveButton}
    </article>
  );
}
export default JobCard;
