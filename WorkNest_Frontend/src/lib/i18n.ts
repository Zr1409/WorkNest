import type { TranslationType } from '../locales/types';
import { vi } from '../locales/vi';

let activeTranslations: TranslationType = vi;

export function setActiveTranslations(translations: TranslationType): void {
  activeTranslations = translations;
}

/**
 * Dịch theo ngôn ngữ đang chọn, dùng được ngoài component React (thông báo trong lib/,
 * aria-label trong component forwardRef). Trong component thường hãy dùng `useLanguage().t`
 * để giao diện tự cập nhật ngay khi đổi ngôn ngữ.
 */
export function tr(key: keyof TranslationType): string {
  return activeTranslations[key] || vi[key] || (key as string);
}
