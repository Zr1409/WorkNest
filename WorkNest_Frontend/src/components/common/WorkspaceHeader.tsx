import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import type { PhotoName } from '@/config/assets';
import { cn } from '@/lib/utils';

interface WorkspaceHeaderProps {
  title: ReactNode;
  lead?: ReactNode;
  back?: { to: string; label: ReactNode };
  actions?: ReactNode;
  photo?: PhotoName;
  className?: string;
}

/** Đầu trang khu làm việc: tên việc và nút chính, gọn gàng không dùng ảnh nền. */
export function WorkspaceHeader({ title, lead, back, actions, photo: _photo, className }: WorkspaceHeaderProps) {
  void _photo;
  const backLink = back && (
    <Link to={back.to} className="-ml-1 mb-1 inline-flex min-h-11 items-center gap-1 text-caption text-muted-foreground hover:text-primary-text">
      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      {back.label}
    </Link>
  );

  return (
    <header className={cn('flex flex-col gap-3 border-b border-border pb-5 md:flex-row md:items-end md:justify-between md:gap-6', className)}>
      <div className="min-w-0">
        {backLink}
        <h1 className="workspace-title">{title}</h1>
        {lead && <div className="workspace-lead">{lead}</div>}
      </div>
      {actions && <div className="flex max-w-full flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export default WorkspaceHeader;
