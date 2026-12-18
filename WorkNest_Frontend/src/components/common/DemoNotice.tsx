import type { TranslationType } from '@/locales/types';

interface DemoNoticeProps {
  /** Tên thương hiệu thật khi dữ liệu mẫu mượn tên của họ. */
  brand?: string;
  messageKey?: keyof TranslationType;
  className?: string;
}

/*
 * Dòng thông báo và nhãn "Dữ liệu mẫu" đã được TẮT theo yêu cầu người dùng (2026-11-28).
 * Các trang vẫn gọi hai component này; muốn hiện lại, khôi phục bản trong
 * .backups/2026-11-28-frontend-remove-demo-notices/DemoNotice.tsx.
 */
export function DemoNotice(props: DemoNoticeProps): null {
  void props;
  return null;
}

export function DemoTag(props: { className?: string }): null {
  void props;
  return null;
}

export default DemoNotice;
