import { getCurrentLocale } from '@/lib/currency';

/** Danh sách lịch hẹn gọn cho cột phải dashboard: ô ngày/tháng + giờ, chủ đề, người hẹn. */
export function AgendaMini({ items }: { items: Array<{ id: number; startTime: string; title?: string; person?: string }> }) {
  const { locale } = getCurrentLocale();
  return (
    <ul className="divide-y divide-border">
      {items.map((item) => {
        const date = new Date(item.startTime);
        const valid = !Number.isNaN(date.getTime());
        return (
          <li key={item.id} className="flex gap-3 py-3 text-sm first:pt-0 last:pb-0">
            {valid && (
              <span className="flex h-12 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-primary-50 text-primary-text">
                <span className="text-base font-bold leading-none tabular-nums">{date.getDate()}</span>
                <span className="mt-0.5 whitespace-nowrap text-[10px] font-semibold uppercase">{date.toLocaleDateString(locale, { month: 'short' })}</span>
              </span>
            )}
            <span className="min-w-0">
              {valid && (
                <span className="block text-[13px] font-semibold tabular-nums text-muted-foreground">
                  {date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
              {item.title && <span className="block truncate font-medium">{item.title}</span>}
              {item.person && <span className="block truncate text-muted-foreground">{item.person}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default AgendaMini;
