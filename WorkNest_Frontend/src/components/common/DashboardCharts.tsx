import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { BarChart3 } from 'lucide-react';
import { AnimatedCounter } from '@/components/common/AnimatedCounter';
import { ErrorState } from '@/components/common/ErrorState';
import { Skeleton } from '@/components/ui/skeleton';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatNumber } from '@/lib/currency';
import { readCssHsl } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Màu biểu đồ lấy từ token CSS (SVG attribute không đọc được var()). */
const TONES = {
  primary: ['--primary', 'hsl(221, 69%, 46%)'],
  nest: ['--nest', 'hsl(183, 78%, 27%)'],
  roof: ['--roof', 'hsl(28, 91%, 61%)'],
  danger: ['--destructive', 'hsl(4, 77%, 40%)'],
  muted: ['--border-strong', 'hsl(214, 25%, 78%)'],
  info: ['--info', 'hsl(201, 96%, 36%)'],
} as const;
export type ChartTone = keyof typeof TONES;

function useTone() {
  return useMemo(() => {
    const map = {} as Record<ChartTone, string>;
    (Object.keys(TONES) as ChartTone[]).forEach((key) => {
      map[key] = readCssHsl(TONES[key][0], TONES[key][1]);
    });
    return map;
  }, []);
}

/** Bật cờ sau khung hình đầu để transition CSS (thanh, vòng tiến độ) chạy từ 0 tới giá trị thật. */
function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);
  return mounted;
}

export function ChartCard({
  title,
  action,
  loading,
  error,
  onRetry,
  empty,
  children,
  className,
}: {
  title: ReactNode;
  action?: ReactNode;
  loading?: boolean;
  /** API lỗi: hiện thông báo lỗi và nút thử lại, không hiện như "không có dữ liệu". */
  error?: boolean;
  onRetry?: () => void;
  empty?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const { t } = useLanguage();
  if (error) {
    return (
      <section className={cn('flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 shadow-card sm:p-6', className)}>
        <h2 className="text-h4">{title}</h2>
        <ErrorState className="mt-4 flex-1 py-6" onRetry={onRetry} />
      </section>
    );
  }
  return (
    <section className={cn('flex min-w-0 flex-col rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6', className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-h4">{title}</h2>
        {action}
      </div>
      <div className="mt-4 flex-1">
        {loading ? (
          <div aria-busy="true" className="space-y-3">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-5 w-1/2" />
          </div>
        ) : empty ? (
          <div className="flex h-full min-h-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border-strong/70 px-4 py-6 text-center text-sm text-muted-foreground">
            <BarChart3 className="h-6 w-6" aria-hidden="true" />
            {t('dash.chart.empty')}
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

export interface DonutSlice {
  key: string;
  label: string;
  value: number;
  tone: ChartTone;
}

/** Biểu đồ vòng từ số đếm thật; giữa vòng là tổng, chú thích kèm số và phần trăm. */
export function DonutChart({ slices }: { slices: DonutSlice[] }) {
  const { t } = useLanguage();
  const tone = useTone();
  const data = slices.filter((slice) => slice.value > 0);
  const total = data.reduce((sum, slice) => sum + slice.value, 0);

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative h-44 w-44 shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="label"
              innerRadius="68%"
              outerRadius="100%"
              paddingAngle={data.length > 1 ? 2 : 0}
              stroke="none"
              animationDuration={900}
              animationEasing="ease-out"
            >
              {data.map((slice) => (
                <Cell key={slice.key} fill={tone[slice.tone]} />
              ))}
            </Pie>
            <Tooltip
              cursor={false}
              formatter={(value: number, name: string) => [formatNumber(value), name]}
              contentStyle={{
                borderRadius: 12,
                border: '1px solid hsl(var(--border))',
                backgroundColor: 'hsl(var(--card))',
                color: 'hsl(var(--foreground))',
                boxShadow: 'var(--shadow-md)',
                fontSize: 13,
                padding: '6px 10px',
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <AnimatedCounter value={total} className="font-display text-3xl font-bold leading-none" />
          <span className="mt-1 text-caption text-muted-foreground">{t('dash.chart.total')}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-2.5 text-sm">
        {slices.map((slice) => (
          <li key={slice.key} className="flex items-center gap-2.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: tone[slice.tone] }} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-foreground/85">{slice.label}</span>
            <span className="font-semibold tabular-nums">{formatNumber(slice.value)}</span>
            <span className="w-11 text-right text-caption tabular-nums text-muted-foreground">
              {total ? `${Math.round((slice.value / total) * 100)}%` : '–'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface BarItem {
  key: string | number;
  label: string;
  value: number;
  to?: string;
  /** Chữ hiện bên phải thanh, mặc định là số. */
  valueLabel?: string;
}

/** Thanh ngang so sánh nhanh; thanh mọc từ trái sang khi xuất hiện (transform, không đổi layout). */
export function BarList({ items, tone = 'primary' }: { items: BarItem[]; tone?: ChartTone }) {
  const colors = useTone();
  const mounted = useMounted();
  const max = Math.max(1, ...items.map((item) => item.value));

  return (
    <ul className="space-y-3">
      {items.map((item, index) => {
        const body = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate font-medium group-hover:text-primary-text" title={item.label}>
                {item.label}
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{item.valueLabel ?? formatNumber(item.value)}</span>
            </span>
            <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full origin-left rounded-full transition-transform duration-700 ease-out-soft"
                style={{
                  background: colors[tone],
                  transform: `scaleX(${mounted ? item.value / max : 0})`,
                  transitionDelay: `${index * 60}ms`,
                }}
              />
            </span>
          </>
        );
        return (
          <li key={item.key}>
            {item.to ? (
              <Link to={item.to} className="group block rounded-md focus-visible:outline-offset-4">
                {body}
              </Link>
            ) : (
              <div>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Vòng tiến độ 0–100, vẽ dần khi xuất hiện. */
export function ProgressRing({
  value,
  size = 44,
  stroke = 5,
  tone = 'primary',
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  tone?: ChartTone;
  label?: string;
}) {
  const colors = useTone();
  const mounted = useMounted();
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;

  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="hsl(var(--muted))" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colors[tone]}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={mounted ? c * (1 - clamped / 100) : c}
          className="transition-[stroke-dashoffset] duration-1000 ease-out-soft"
        />
      </svg>
      <span className="absolute text-[11px] font-semibold tabular-nums">{clamped}%</span>
    </span>
  );
}
