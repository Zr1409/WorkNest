/**
 * Định dạng tiền và ngày giờ theo ngôn ngữ giao diện.
 *
 * Quy ước WorkNest:
 * - Mọi số tiền trong Database/API là VND.
 * - Giá niêm yết (ngân sách việc, giá theo giờ, gói dịch vụ) được QUY ĐỔI sang tiền tệ của
 *   ngôn ngữ đang chọn để tham khảo: vi → VND, en → USD, ko → KRW, ja → JPY, zhcn → CNY.
 * - Số tiền sổ sách (số dư ví, giao dịch, kết quả thanh toán) luôn hiển thị đúng VND đã giao dịch,
 *   chỉ đổi cách viết số theo ngôn ngữ (formatVndExact).
 *
 * Tỷ giá: lấy từ open.er-api.com (miễn phí, không cần key), lưu localStorage 12 giờ;
 * khi không tải được thì dùng DEFAULT_VND_PER_UNIT.
 */

export type AppLanguage = 'vi' | 'en' | 'ko' | 'ja' | 'zhcn';
export type CurrencyCode = 'VND' | 'USD' | 'KRW' | 'JPY' | 'CNY';

interface LocaleConfig {
  locale: string;
  currency: CurrencyCode;
}

export const LANGUAGE_LOCALE: Record<AppLanguage, LocaleConfig> = {
  vi: { locale: 'vi-VN', currency: 'VND' },
  en: { locale: 'en-US', currency: 'USD' },
  ko: { locale: 'ko-KR', currency: 'KRW' },
  ja: { locale: 'ja-JP', currency: 'JPY' },
  zhcn: { locale: 'zh-CN', currency: 'CNY' },
};

/** Số VND cho 1 đơn vị ngoại tệ (dự phòng khi không lấy được tỷ giá trực tuyến). */
const DEFAULT_VND_PER_UNIT: Record<CurrencyCode, number> = {
  VND: 1,
  USD: 26000,
  KRW: 18.5,
  JPY: 170,
  CNY: 3600,
};

const RATES_CACHE_KEY = 'worknest.fxRates.v1';
const RATES_TTL_MS = 12 * 60 * 60 * 1000;
const RATES_URL = 'https://open.er-api.com/v6/latest/VND';

let currentLanguage: AppLanguage = readStoredLanguage();
let vndPerUnit: Record<CurrencyCode, number> = { ...DEFAULT_VND_PER_UNIT };
let ratesUpdatedAt: number | null = null;

function readStoredLanguage(): AppLanguage {
  try {
    const v = typeof window !== 'undefined' ? localStorage.getItem('language') : null;
    return v && v in LANGUAGE_LOCALE ? (v as AppLanguage) : 'vi';
  } catch {
    return 'vi';
  }
}

/** Gọi từ LanguageProvider mỗi khi đổi ngôn ngữ. */
export function setCurrentLanguage(lang: AppLanguage) {
  currentLanguage = lang;
}

/** Ngôn ngữ đang chọn (dùng cho mã ngoài React, ví dụ lib/i18n.tr). */
export function getCurrentLanguage(): AppLanguage {
  return currentLanguage;
}

export function getCurrentLocale(): LocaleConfig {
  return LANGUAGE_LOCALE[currentLanguage] ?? LANGUAGE_LOCALE.vi;
}

export function getRatesUpdatedAt(): number | null {
  return ratesUpdatedAt;
}

function applyRates(rates: Record<string, number>, at: number) {
  // API trả "1 VND = x đơn vị"; đổi sang "VND cho 1 đơn vị".
  const next = { ...DEFAULT_VND_PER_UNIT };
  (Object.keys(next) as CurrencyCode[]).forEach((code) => {
    const perVnd = rates[code];
    if (code !== 'VND' && typeof perVnd === 'number' && perVnd > 0) next[code] = 1 / perVnd;
  });
  vndPerUnit = next;
  ratesUpdatedAt = at;
}

/**
 * Tải tỷ giá (có cache). Trả về true nếu tỷ giá thay đổi so với trước.
 * Không ném lỗi: thất bại thì giữ tỷ giá dự phòng.
 */
export async function loadExchangeRates(): Promise<boolean> {
  try {
    const cached = localStorage.getItem(RATES_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as { at: number; rates: Record<string, number> };
      if (Date.now() - parsed.at < RATES_TTL_MS) {
        applyRates(parsed.rates, parsed.at);
        return true;
      }
    }
  } catch {
    /* bỏ qua cache hỏng */
  }
  try {
    const res = await fetch(RATES_URL);
    if (!res.ok) return false;
    const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
    if (data.result !== 'success' || !data.rates) return false;
    const at = Date.now();
    applyRates(data.rates, at);
    try {
      localStorage.setItem(RATES_CACHE_KEY, JSON.stringify({ at, rates: data.rates }));
    } catch {
      /* bộ nhớ trình duyệt bị chặn: vẫn dùng tỷ giá trong phiên */
    }
    return true;
  } catch {
    return false;
  }
}

function toNumber(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = typeof value === 'string' ? Number(value) : value;
  return Number.isFinite(n) ? n : null;
}

/** Quy đổi số tiền VND sang tiền tệ của ngôn ngữ hiện tại. */
export function convertFromVnd(amountVnd: number, currency = getCurrentLocale().currency): number {
  return amountVnd / (vndPerUnit[currency] || 1);
}

function fractionDigits(currency: CurrencyCode, value: number): number {
  if (currency === 'VND' || currency === 'KRW' || currency === 'JPY') return 0;
  return Math.abs(value) >= 100 ? 0 : 2;
}

const VND_UNITS = [
  { size: 1_000_000_000, word: 'tỷ' },
  { size: 1_000_000, word: 'triệu' },
  { size: 1_000, word: 'nghìn' },
];

function vndUnit(n: number) {
  return VND_UNITS.find((unit) => Math.abs(n) >= unit.size);
}

function inUnit(n: number, size = 1): string {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n / size);
}

/** Tiếng Việt viết chữ thay vì "Tr ₫": "6 triệu", "1,5 tỷ", "500 nghìn". */
function shortVnd(n: number): string {
  const unit = vndUnit(n);
  return unit ? `${inUnit(n, unit.size)} ${unit.word}` : `${inUnit(n)} đồng`;
}

/**
 * Giá niêm yết: nhận VND, hiển thị theo tiền tệ của ngôn ngữ đang chọn.
 * `compact` cho số gọn (vd. 15 triệu, $580, 1.2K).
 */
export function formatPrice(
  amountVnd: number | string | null | undefined,
  options: { compact?: boolean; fallback?: string } = {}
): string {
  const n = toNumber(amountVnd);
  if (n === null) return options.fallback ?? '';
  const { locale, currency } = getCurrentLocale();
  if (options.compact && currency === 'VND') return shortVnd(n);
  const value = convertFromVnd(n, currency);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    notation: options.compact ? 'compact' : 'standard',
    maximumFractionDigits: options.compact ? 1 : fractionDigits(currency, value),
    minimumFractionDigits: 0,
  }).format(value);
}

/**
 * Khoảng giá "từ – đến" theo tiền tệ hiện tại.
 * Tiếng Việt dạng gọn ghi đơn vị một lần khi hai đầu cùng đơn vị: "6 – 20 triệu", "500 nghìn – 2 triệu".
 */
export function formatPriceRange(
  fromVnd: number | string | null | undefined,
  toVnd: number | string | null | undefined,
  options: { compact?: boolean; fallback?: string } = {}
): string {
  const a = toNumber(fromVnd);
  const b = toNumber(toVnd);
  if (a === null && b === null) return options.fallback ?? '';
  if (a === null) return formatPrice(b, options);
  if (b === null || a === b) return formatPrice(a, options);
  if (options.compact && getCurrentLocale().currency === 'VND') {
    const unit = vndUnit(b);
    if (unit && (a === 0 || vndUnit(a) === unit)) {
      return `${inUnit(a, unit.size)} – ${inUnit(b, unit.size)} ${unit.word}`;
    }
  }
  return `${formatPrice(a, options)} – ${formatPrice(b, options)}`;
}

/** Số tiền sổ sách: luôn là VND đã giao dịch, chỉ đổi cách viết số theo ngôn ngữ. */
export function formatVndExact(amountVnd: number | string | null | undefined, fallback = ''): string {
  const n = toNumber(amountVnd);
  if (n === null) return fallback;
  return new Intl.NumberFormat(getCurrentLocale().locale, {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(n);
}

/** Số thường (đếm, thống kê) theo ngôn ngữ. */
export function formatNumber(value: number | string | null | undefined): string {
  const n = toNumber(value);
  if (n === null) return '';
  return new Intl.NumberFormat(getCurrentLocale().locale).format(n);
}

function toDate(value: string | number | Date | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Ngày giờ theo ngôn ngữ (vd. 20/11/2026 14:05 hoặc 11/20/2026, 2:05 PM). */
export function formatDateTime(value: string | number | Date | null | undefined, fallback = ''): string {
  const d = toDate(value);
  if (!d) return fallback;
  // Ngày trước, giờ sau: "11/11/2026 20:45" (tiếng Việt dd/mm/yyyy, giờ 24h)
  const time = new Intl.DateTimeFormat(getCurrentLocale().locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
  return `${formatDate(d)} ${time}`;
}

/** Ngày theo ngôn ngữ. */
export function formatDate(value: string | number | Date | null | undefined, fallback = ''): string {
  const d = toDate(value);
  if (!d) return fallback;
  // Ngày dạng số (tiếng Việt: dd/mm/yyyy), không dùng tên tháng viết tắt "thg"
  return new Intl.DateTimeFormat(getCurrentLocale().locale, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(d);
}
