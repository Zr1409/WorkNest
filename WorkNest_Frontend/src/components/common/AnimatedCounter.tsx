import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { formatNumber, formatPrice, formatVndExact, getCurrentLocale } from '@/lib/currency';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

/**
 * Cách viết số có sẵn:
 * - `number`: số đếm theo ngôn ngữ (1.234 / 1,234)
 * - `vnd`: tiền sổ sách, luôn VND (số dư ví, giao dịch)
 * - `price`: giá niêm yết, đổi sang tiền tệ của ngôn ngữ đang chọn
 * - `percent`: giá trị 0–100 → "42%"
 * - `compact`: số gọn (1,2K / 1.2万)
 */
export type CounterFormat = 'number' | 'vnd' | 'price' | 'percent' | 'compact' | ((value: number) => string);

export interface AnimatedCounterProps {
  /** Giá trị thật từ backend. `null`/`undefined` = chưa có số → hiện `placeholder`, không bao giờ hiện 0 giả. */
  value: number | null | undefined;
  /** Đang tải: hiện khung xương thay cho số. */
  loading?: boolean;
  /** Định dạng hiển thị; mặc định số theo ngôn ngữ hiện tại. */
  format?: CounterFormat;
  /** Số chữ số thập phân khi đang đếm. */
  decimals?: number;
  /** Thời gian đếm (ms). */
  duration?: number;
  /** Hiện khi không có giá trị. */
  placeholder?: string;
  className?: string;
}

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function resolveFormat(format: CounterFormat | undefined): (value: number) => string {
  if (typeof format === 'function') return format;
  switch (format) {
    case 'vnd':
      return (n) => formatVndExact(n);
    case 'price':
      return (n) => formatPrice(n);
    case 'percent':
      return (n) => new Intl.NumberFormat(getCurrentLocale().locale, { maximumFractionDigits: 1 }).format(n) + '%';
    case 'compact':
      return (n) => new Intl.NumberFormat(getCurrentLocale().locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
    default:
      return formatNumber;
  }
}

/**
 * Số đếm tăng dần tới giá trị thật khi phần tử xuất hiện trên màn hình.
 * - Chỉ chạy lại khi `value` đổi (re-render không làm đếm lại); lần đổi sau đếm từ số cũ sang số mới.
 * - Giảm chuyển động (`prefers-reduced-motion`) thì hiện ngay số thật.
 * - Kết thúc luôn đúng `value`; trình đọc màn hình chỉ đọc giá trị cuối.
 * - Chỉ đổi chữ (không animate layout); dùng `tabular-nums` để chiều rộng ổn định.
 */
export function AnimatedCounter({
  value,
  loading = false,
  format,
  decimals = 0,
  duration = 1200,
  placeholder = '–',
  className,
}: AnimatedCounterProps) {
  const reduceMotion = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const from = useRef(0);
  const target = typeof value === 'number' && Number.isFinite(value) ? value : null;
  const [shown, setShown] = useState(reduceMotion && target !== null ? target : 0);
  const render = resolveFormat(format);

  useEffect(() => {
    if (target === null) return;
    if (reduceMotion || target === from.current) {
      setShown(target);
      from.current = target;
      return;
    }
    const start = from.current;
    let frame = 0;
    let started = false;

    const run = () => {
      started = true;
      const t0 = performance.now();
      const step = (now: number) => {
        // Mốc của khung hình đầu có thể sớm hơn t0: chặn dưới 0 để không ra số âm
        const progress = Math.min(1, Math.max(0, (now - t0) / duration));
        if (progress >= 1) {
          setShown(target);
          from.current = target;
          return;
        }
        setShown(start + (target - start) * easeOutCubic(progress));
        frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    };

    const el = ref.current;
    let observer: IntersectionObserver | undefined;
    if (el && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver((entries) => {
        if (!started && entries.some((entry) => entry.isIntersecting)) {
          observer?.disconnect();
          run();
        }
      });
      observer.observe(el);
    } else {
      run();
    }

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      // Bị ngắt giữa chừng (value đổi tiếp, unmount): lần sau đếm tiếp từ giá trị đã tới đích
      if (started) from.current = target;
    };
  }, [target, duration, reduceMotion]);

  if (loading) {
    return <Skeleton aria-hidden="true" className={cn('inline-block h-[1em] w-16 align-middle', className)} />;
  }
  if (target === null) {
    return <span className={cn('tabular-nums', className)}>{placeholder}</span>;
  }

  const rounded = shown === target ? target : decimals > 0 ? Number(shown.toFixed(decimals)) : Math.round(shown);
  const display = Object.is(rounded, -0) ? 0 : rounded;

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      <span className="sr-only">{render(target)}</span>
      <span aria-hidden="true">{render(display)}</span>
    </span>
  );
}

export default AnimatedCounter;
