import * as React from 'react';
import { cn } from '@/lib/utils';

export interface PageTransitionProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

/*
 * Khung bao nội dung trang. KHÔNG đặt transform hay filter ở đây: chúng biến thành mốc định vị
 * cho position: fixed, khiến thanh dính đáy và lớp nổi trong trang bị đẩy xuống cuối tài liệu.
 */
export function PageTransition({ children, className }: PageTransitionProps) {
  return <div className={cn('page-enter w-full', className)}>{children}</div>;
}
export default PageTransition;

