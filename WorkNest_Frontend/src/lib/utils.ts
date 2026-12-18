import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';
import { formatPrice } from './currency';

// Cỡ chữ riêng trong index.css. Không khai báo thì tailwind-merge coi là màu chữ và bỏ mất
// cỡ chữ khi đứng cạnh text-muted-foreground và các màu khác.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: ['display', 'h1', 'h2', 'h3', 'h4', 'title', 'body-lg', 'overline', 'caption'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Giá niêm yết (đầu vào VND) theo tiền tệ của ngôn ngữ đang chọn.
 * Giữ tên cũ để không phải sửa các nơi đang gọi; xem src/lib/currency.ts.
 */
export function formatCurrency(amount: number | string | null | undefined): string {
  return formatPrice(amount, { fallback: '' });
}

/**
 * Định dạng thời gian còn lại (vd: "25 ngày 13 giờ") theo ngôn ngữ được chọn.
 */
export function formatRemainingTime(timeStr?: string | null, lang: string = 'vi'): string {
  if (!timeStr) return '';
  if (lang === 'vi') return timeStr;

  const isExpired = /hết\s*hạn/i.test(timeStr);
  if (isExpired) {
    if (lang === 'en') return 'Expired';
    if (lang === 'ja') return '期限切れ';
    if (lang === 'ko') return '만료됨';
    if (lang === 'zhcn') return '已过期';
    return 'Expired';
  }

  const daysMatch = timeStr.match(/(\d+)\s*ngày/i);
  const hoursMatch = timeStr.match(/(\d+)\s*giờ/i);
  const minsMatch = timeStr.match(/(\d+)\s*phút/i);

  const days = daysMatch ? parseInt(daysMatch[1], 10) : null;
  const hours = hoursMatch ? parseInt(hoursMatch[1], 10) : null;
  const mins = minsMatch ? parseInt(minsMatch[1], 10) : null;

  if (days === null && hours === null && mins === null) {
    return timeStr;
  }

  if (lang === 'en') {
    const parts: string[] = [];
    if (days !== null) parts.push(`${days} ${days === 1 ? 'day' : 'days'}`);
    if (hours !== null) parts.push(`${hours} ${hours === 1 ? 'hour' : 'hours'}`);
    if (mins !== null) parts.push(`${mins} ${mins === 1 ? 'min' : 'mins'}`);
    return parts.join(' ');
  }

  if (lang === 'ja') {
    const parts: string[] = [];
    if (days !== null) parts.push(`${days}日`);
    if (hours !== null) parts.push(`${hours}時間`);
    if (mins !== null) parts.push(`${mins}分`);
    return parts.join(' ');
  }

  if (lang === 'ko') {
    const parts: string[] = [];
    if (days !== null) parts.push(`${days}일`);
    if (hours !== null) parts.push(`${hours}시간`);
    if (mins !== null) parts.push(`${mins}분`);
    return parts.join(' ');
  }

  if (lang === 'zhcn') {
    const parts: string[] = [];
    if (days !== null) parts.push(`${days}天`);
    if (hours !== null) parts.push(`${hours}小时`);
    if (mins !== null) parts.push(`${mins}分钟`);
    return parts.join(' ');
  }

  return timeStr;
}
