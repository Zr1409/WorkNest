import { Link } from 'react-router-dom';
import { CheckCircle2, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProgressRing } from '@/components/common/DashboardCharts';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

/** Thẻ mức hoàn thiện hồ sơ: phần trăm tính từ các mục thật đã điền / chưa điền. */
export function ProfileCompletion({ items, to }: { items: Array<{ label: string; done: boolean }>; to: string }) {
  const { t } = useLanguage();
  if (!items.length) return null;
  const done = items.filter((item) => item.done).length;
  const percent = Math.round((done / items.length) * 100);
  const label = t('dash.profilePercent').replace('{n}', String(percent));

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex items-center gap-4">
        <ProgressRing value={percent} size={64} stroke={6} label={label} tone={percent === 100 ? 'nest' : 'primary'} />
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{t('jobDetail.completeProfile')}</h2>
          <p className="text-sm text-muted-foreground">{percent === 100 ? t('dash.profileDone') : label}</p>
        </div>
      </div>
      <ul className="mt-4 space-y-2 text-sm">
        {items.map((item) => (
          <li key={item.label} className={cn('flex items-center gap-2', item.done && 'text-muted-foreground')}>
            {item.done ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden="true" />
            ) : (
              <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            )}
            <span className={cn(item.done && 'line-through decoration-border')}>{item.label}</span>
          </li>
        ))}
      </ul>
      {percent < 100 && (
        <Button asChild size="sm" className="mt-4 w-full">
          <Link to={to}>{t('dashboard.editProfile')}</Link>
        </Button>
      )}
    </section>
  );
}

export default ProfileCompletion;
