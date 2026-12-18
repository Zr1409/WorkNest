import { useLanguage } from '@/contexts/LanguageContext';

/** Liên kết "bỏ qua tới nội dung": ẩn tới khi nhận focus bằng bàn phím (Tab đầu tiên). */
export function SkipLink({ target = 'main-content' }: { target?: string }) {
  const { t } = useLanguage();
  return (
    <a
      href={`#${target}`}
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-toast focus:rounded-md focus:bg-primary focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
    >
      {t('common.skipToContent')}
    </a>
  );
}

export default SkipLink;
