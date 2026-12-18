import type { TranslationType } from '@/locales/types';
import { tr } from '@/lib/i18n';

export type StatusSemantic =
  | 'success'
  | 'warning'
  | 'destructive'
  | 'info'
  | 'soft'
  | 'secondary'
  | 'outline';

export interface StatusConfig {
  variant: StatusSemantic;
  labelVi: string;
  labelEn: string;
  dot?: boolean;
  /** Mã trong STATUS_MAP (OPEN, PENDING...) để dịch theo khóa status.<code>; không có với trạng thái lạ. */
  code?: string;
}

const STATUS_MAP: Record<string, StatusConfig> = {
  // Job & Post statuses
  OPEN: { variant: 'success', labelVi: 'Đang tuyển', labelEn: 'Open', dot: true },
  ACTIVE: { variant: 'success', labelVi: 'Đang hoạt động', labelEn: 'Active', dot: true },
  PUBLISHED: { variant: 'success', labelVi: 'Đã đăng', labelEn: 'Published', dot: true },
  APPROVED: { variant: 'success', labelVi: 'Đã duyệt', labelEn: 'Approved', dot: true },
  ACCEPTED: { variant: 'success', labelVi: 'Đã chấp nhận', labelEn: 'Accepted', dot: true },
  COMPLETED: { variant: 'success', labelVi: 'Hoàn thành', labelEn: 'Completed', dot: true },
  SUCCESS: { variant: 'success', labelVi: 'Thành công', labelEn: 'Success', dot: true },
  PAID: { variant: 'success', labelVi: 'Đã thanh toán', labelEn: 'Paid', dot: true },
  DEPOSIT: { variant: 'success', labelVi: 'Nạp tiền', labelEn: 'Deposit', dot: true },
  RESOLVED: { variant: 'success', labelVi: 'Đã xử lý', labelEn: 'Resolved', dot: true },

  // Pending / Review
  PENDING: { variant: 'warning', labelVi: 'Chờ duyệt', labelEn: 'Pending', dot: true },
  IN_PROGRESS: { variant: 'info', labelVi: 'Đang thực hiện', labelEn: 'In progress', dot: true },
  INTERVIEW: { variant: 'info', labelVi: 'Phỏng vấn', labelEn: 'Interview', dot: true },
  SCHEDULED: { variant: 'info', labelVi: 'Đã lên lịch', labelEn: 'Scheduled', dot: true },
  VIEWED: { variant: 'info', labelVi: 'Đã xem', labelEn: 'Viewed', dot: true },
  APPLIED: { variant: 'soft', labelVi: 'Đã ứng tuyển', labelEn: 'Applied', dot: true },
  SUBMITTED: { variant: 'soft', labelVi: 'Đã nộp', labelEn: 'Submitted', dot: true },
  DRAFT: { variant: 'secondary', labelVi: 'Bản nháp', labelEn: 'Draft', dot: false },

  // Closed / Neutral
  CLOSED: { variant: 'secondary', labelVi: 'Đã đóng', labelEn: 'Closed', dot: true },
  INACTIVE: { variant: 'secondary', labelVi: 'Ngừng hoạt động', labelEn: 'Inactive', dot: true },
  EXPIRED: { variant: 'secondary', labelVi: 'Hết hạn', labelEn: 'Expired', dot: true },

  // Negative / Error
  REJECTED: { variant: 'destructive', labelVi: 'Từ chối', labelEn: 'Rejected', dot: true },
  BANNED: { variant: 'destructive', labelVi: 'Bị khóa', labelEn: 'Banned', dot: true },
  BLOCKED: { variant: 'destructive', labelVi: 'Đã chặn', labelEn: 'Blocked', dot: true },
  CANCELLED: { variant: 'destructive', labelVi: 'Đã hủy', labelEn: 'Cancelled', dot: true },
  CANCELED: { variant: 'destructive', labelVi: 'Đã hủy', labelEn: 'Canceled', dot: true },
  FAILED: { variant: 'destructive', labelVi: 'Thất bại', labelEn: 'Failed', dot: true },
  WITHDRAW: { variant: 'warning', labelVi: 'Rút tiền', labelEn: 'Withdraw', dot: true },
  PAYMENT: { variant: 'info', labelVi: 'Thanh toán', labelEn: 'Payment', dot: true },
};

/**
 * Tra cứu cấu hình hiển thị trạng thái chuẩn toàn ứng dụng.
 * Hỗ trợ cả mã tiếng Anh (OPEN, PENDING...) và chuỗi tiếng Việt hiện có.
 */
const VI_STATUS_ALIAS: Record<string, string> = {
  'hoạt động': 'ACTIVE',
  'đang hoạt động': 'ACTIVE',
  'ngừng hoạt động': 'INACTIVE',
  'khóa': 'BANNED',
  'khoá': 'BANNED',
  'bị khóa': 'BANNED',
  'bị khoá': 'BANNED',
  'bị cấm': 'BANNED',
  'đóng': 'CLOSED',
  'đã đóng': 'CLOSED',
  'mở': 'OPEN',
  'đang tuyển': 'OPEN',
  'bản nháp': 'DRAFT',
  'nháp': 'DRAFT',
  'đã đăng': 'PUBLISHED',
  'chờ duyệt': 'PENDING',
  'chờ xử lý': 'PENDING',
  'đã duyệt': 'APPROVED',
  'từ chối': 'REJECTED',
  'hết hạn': 'EXPIRED',
  'hoàn thành': 'COMPLETED',
  'đã hủy': 'CANCELLED',
  'đã huỷ': 'CANCELLED',
};

/** Nhãn trạng thái đã dịch, dạng chữ thường (không huy hiệu). Trạng thái lạ trả nguyên văn. */
export function statusLabel(rawStatus?: string | null): string {
  const resolved = resolveStatus(rawStatus);
  if (!resolved.code) return rawStatus ?? '';
  const key = `status.${resolved.code}` as keyof TranslationType;
  const text = tr(key);
  return text === key ? (rawStatus ?? '') : text;
}

export function resolveStatus(rawStatus?: string | null): StatusConfig {
  if (!rawStatus) {
    return { variant: 'secondary', labelVi: 'Không rõ', labelEn: 'Unknown', dot: false, code: 'UNKNOWN' };
  }

  const normalized = rawStatus.trim().toUpperCase().replace(/\s+/g, '_');
  if (STATUS_MAP[normalized]) {
    return { ...STATUS_MAP[normalized], code: normalized };
  }

  // Backend còn trả một số trạng thái bằng tiếng Việt: quy về mã để huy hiệu dịch được theo ngôn ngữ đang chọn.
  const alias = VI_STATUS_ALIAS[rawStatus.trim().toLowerCase()];
  if (alias && STATUS_MAP[alias]) {
    return { ...STATUS_MAP[alias], code: alias };
  }

  const lower = rawStatus.trim().toLowerCase();
  if (
    lower.includes('đang tuyển') ||
    lower.includes('hoạt động') ||
    lower.includes('thành công') ||
    lower.includes('đã duyệt') ||
    lower.includes('chấp nhận') ||
    lower.includes('hoàn thành')
  ) {
    return { variant: 'success', labelVi: rawStatus, labelEn: rawStatus, dot: true };
  }
  if (
    lower.includes('chờ') ||
    lower.includes('pending') ||
    lower.includes('xử lý')
  ) {
    return { variant: 'warning', labelVi: rawStatus, labelEn: rawStatus, dot: true };
  }
  if (
    lower.includes('từ chối') ||
    lower.includes('khóa') ||
    lower.includes('cấm') ||
    lower.includes('hủy') ||
    lower.includes('thất bại') ||
    lower.includes('lỗi')
  ) {
    return { variant: 'destructive', labelVi: rawStatus, labelEn: rawStatus, dot: true };
  }
  if (
    lower.includes('đã xem') ||
    lower.includes('phỏng vấn') ||
    lower.includes('lịch')
  ) {
    return { variant: 'info', labelVi: rawStatus, labelEn: rawStatus, dot: true };
  }
  if (lower.includes('đóng') || lower.includes('hết hạn')) {
    return { variant: 'secondary', labelVi: rawStatus, labelEn: rawStatus, dot: true };
  }

  return { variant: 'soft', labelVi: rawStatus, labelEn: rawStatus, dot: true };
}
