import type { ComponentType, ReactNode } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TranslationType } from '@/locales/types';

interface AdminPageHeaderProps {
  title: ReactNode;
  lead: keyof TranslationType;
  icon?: ComponentType<{ className?: string }>;
  children?: ReactNode;
}

/** Đầu trang quản trị: gọn để bảng dữ liệu lên sớm. */
export function AdminPageHeader({ title, lead, icon: Icon, children }: AdminPageHeaderProps) {
  const { t } = useLanguage();
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
      <div className="flex min-w-0 items-center gap-4">
        {Icon && (
          <span aria-hidden="true" className="hidden h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-50 text-foreground sm:grid">
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="workspace-title">{title}</h1>
          <p className="workspace-lead">{t(lead)}</p>
        </div>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export default AdminPageHeader;
