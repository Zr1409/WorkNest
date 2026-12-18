import * as React from 'react';
import { ChevronLeft, ChevronRight, MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface PaginationProps extends React.HTMLAttributes<HTMLElement> {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  siblingCount?: number;
}

function buildPageRange(
  current: number,
  total: number,
  siblings = 1
): (number | 'dots')[] {
  const totalNumbers = siblings * 2 + 5;
  if (total <= totalNumbers) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const leftSibling = Math.max(current - siblings, 1);
  const rightSibling = Math.min(current + siblings, total);
  const showLeftDots = leftSibling > 2;
  const showRightDots = rightSibling < total - 1;

  if (!showLeftDots && showRightDots) {
    const leftCount = 3 + 2 * siblings;
    const leftRange = Array.from({ length: leftCount }, (_, i) => i + 1);
    return [...leftRange, 'dots', total];
  }

  if (showLeftDots && !showRightDots) {
    const rightCount = 3 + 2 * siblings;
    const rightRange = Array.from(
      { length: rightCount },
      (_, i) => total - rightCount + i + 1
    );
    return [1, 'dots', ...rightRange];
  }

  const middleRange = Array.from(
    { length: rightSibling - leftSibling + 1 },
    (_, i) => leftSibling + i
  );
  return [1, 'dots', ...middleRange, 'dots', total];
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  siblingCount = 1,
  className,
  ...props
}: PaginationProps) {
  const { t } = useLanguage();
  if (totalPages <= 1) return null;

  const pages = buildPageRange(currentPage, totalPages, siblingCount);

  return (
    <nav
      role="navigation"
      aria-label={t("pagination.label")}
      className={cn('flex items-center justify-center gap-1.5', className)}
      {...props}
    >
      <Button
        variant="outline"
        size="sm"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        aria-label={t("pagination.prev")}
      >
        <ChevronLeft className="h-4 w-4" />
        <span className="hidden sm:inline">{t("pagination.prevShort")}</span>
      </Button>

      {pages.map((page, idx) =>
        page === 'dots' ? (
          <span
            key={`dots-${idx}`}
            className="inline-flex h-8 w-8 items-center justify-center text-muted-foreground"
            aria-hidden="true"
          >
            <MoreHorizontal className="h-4 w-4" />
          </span>
        ) : (
          <Button
            key={page}
            variant={page === currentPage ? 'default' : 'outline'}
            size="icon-sm"
            onClick={() => onPageChange(page)}
            aria-label={t("pagination.page").replace("{page}", String(page))}
            aria-current={page === currentPage ? 'page' : undefined}
            className="tabular-nums"
          >
            {page}
          </Button>
        )
      )}

      <Button
        variant="outline"
        size="sm"
        disabled={currentPage >= totalPages}
        onClick={() => onPageChange(currentPage + 1)}
        aria-label={t("pagination.next")}
      >
        <span className="hidden sm:inline">{t("pagination.nextShort")}</span>
        <ChevronRight className="h-4 w-4" />
      </Button>
    </nav>
  );
}
export default Pagination;
