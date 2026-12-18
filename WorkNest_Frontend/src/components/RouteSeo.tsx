import type { ReactNode } from 'react';
import SEO from '@/components/SEO';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TranslationType } from '@/locales/types';

type Key = keyof TranslationType;

/**
 * Tiêu đề + mô tả riêng cho một route, dịch theo ngôn ngữ đang chọn.
 * Trang chi tiết (việc làm, freelancer…) có thể tự đặt <SEO> cụ thể hơn: Helmet lấy thẻ khai báo sau cùng.
 */
export function RouteSeo({ titleKey, descKey, noindex, children }: {
  titleKey: Key;
  descKey?: Key;
  noindex?: boolean;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <>
      <SEO
        title={`${t(titleKey)} | WorkNest`}
        description={t(descKey ?? 'seo.defaultDesc')}
        noindex={noindex}
      />
      {children}
    </>
  );
}

export default RouteSeo;
