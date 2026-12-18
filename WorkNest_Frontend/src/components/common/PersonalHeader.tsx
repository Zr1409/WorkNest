import type { ReactNode } from 'react';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { useLanguage } from '@/contexts/LanguageContext';

interface PersonalHeaderProps {
  name?: string;
  detail?: string;
  avatar?: string | null;
  actions: ReactNode;
}

/**
 * Đầu bảng làm việc kiểu Freeio dashboard: tiêu đề lớn + một dòng mô tả trên nền trang,
 * không dải ảnh; avatar nhỏ bên trái, việc chính ở bên phải.
 */
export function PersonalHeader({ name, detail, avatar, actions }: PersonalHeaderProps) {
  const { t } = useLanguage();

  return (
    <header className="container flex flex-col gap-4 pt-6 md:flex-row md:items-end md:justify-between lg:pt-8">
      <div className="flex min-w-0 items-center gap-4">
        <CompanyLogo src={avatar} name={name} fit="cover" size="lg" className="rounded-full ring-4 ring-card" />
        <div className="min-w-0">
          {name && <p className="eyebrow mb-1.5">{t('nav.myDashboard')}</p>}
          <h1 className="text-reveal break-words font-display text-[1.875rem] font-bold leading-[1.15] tracking-[-.03em] text-foreground lg:text-[2.375rem]">
            {name || t('nav.myDashboard')}
          </h1>
          {detail && <p className="mt-1.5 break-words text-[15px] text-muted-foreground">{detail}</p>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2.5">{actions}</div>
    </header>
  );
}

export default PersonalHeader;
