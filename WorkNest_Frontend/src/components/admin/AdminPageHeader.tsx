import type { ReactNode } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TranslationType } from '@/locales/types';

interface AdminPageHeaderProps {
  title: ReactNode;
  lead: keyof TranslationType;
  children?: ReactNode;
}

/** Đầu trang quản trị: gọn để bảng dữ liệu lên sớm. */
export function AdminPageHeader({ title, lead, children }: AdminPageHeaderProps) {
  const { t } = useLanguage();
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
      <div className="min-w-0">
        <h1 className="workspace-title">{title}</h1>
        <p className="workspace-lead">{t(lead)}</p>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export default AdminPageHeader;
