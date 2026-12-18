/*
 * Bộ lọc sổ ví. `activity` là nhãn cố định backend trả (ActivityType @JsonValue), không phải chữ hiển thị.
 */
export const DEPOSIT = 'Nạp tiền';
export const WITHDRAW = 'Rút tiền';

/** Khớp PaymentServiceImpl.MIN_DEPOSIT / MAX_DEPOSIT. */
export const MIN_TOPUP = 10_000;
export const MAX_TOPUP = 500_000_000;

export interface Transaction {
  id: number;
  money: number;
  activity: string;
  createdAt: string;
  description?: string;
  status: string;
  /** VNPAY | MOMO với giao dịch nạp qua cổng; null với giao dịch nội bộ. */
  paymentMethod?: string | null;
}

export interface LedgerFilter {
  method?: string;
  term: string;
  type: string;
  status: string;
  /** yyyy-MM-dd theo giờ máy người dùng, rỗng là không giới hạn */
  from: string;
  to: string;
}

export const NO_FILTER: LedgerFilter = { method: '', term: '', type: '', status: '', from: '', to: '' };

function localDay(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const fold = (value: string) => value.normalize('NFC').toLowerCase();

/** Mới nhất trước. Mỗi đầu khoảng ngày dùng độc lập và tính cả ngày được chọn. */
export function filterLedger(rows: Transaction[], filter: LedgerFilter): Transaction[] {
  const term = fold(filter.term.trim());
  return rows
    .filter((row) => {
      if (filter.method && row.paymentMethod !== filter.method) return false;
      if (filter.type && row.activity !== filter.type) return false;
      if (filter.status && row.status !== filter.status) return false;
      if (term && !fold(row.description ?? '').includes(term)) return false;
      if (filter.from || filter.to) {
        const day = localDay(row.createdAt);
        if (!day || (filter.from && day < filter.from) || (filter.to && day > filter.to)) return false;
      }
      return true;
    })
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));
}

export function isValidTopUp(amount: number): boolean {
  return Number.isInteger(amount) && amount >= MIN_TOPUP && amount <= MAX_TOPUP;
}
