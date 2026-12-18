import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
/** Trang dùng chung cho Client và Freelancer: danh sách dự án thực tế (/projects). Admin xem qua API. */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { IconDeadline, IconProjects, IconSearch } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { Pagination } from '@/components/common/Pagination';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TranslationType } from '@/locales/types';
import { formatPrice, formatDate } from '@/lib/currency';
import { cn } from '@/lib/utils';
import {
  ApiError,
  workProjectService,
  type PageResponse,
  type WorkProjectStatus,
  type WorkProjectSummary,
} from '@/api/workProjectService';
import { STATUS_META, remainingLabel } from './projectMeta';

// label là khóa dịch, dịch khi hiển thị
const TABS: { key: string; label: keyof TranslationType; statuses?: WorkProjectStatus[] }[] = [
  { key: 'all', label: 'common.all' },
  { key: 'active', label: 'proj.status.IN_PROGRESS', statuses: ['NOT_STARTED', 'IN_PROGRESS', 'PENDING_ACCEPTANCE'] },
  { key: 'paused', label: 'proj.status.PAUSED', statuses: ['PAUSED'] },
  { key: 'done', label: 'proj.status.COMPLETED', statuses: ['COMPLETED'] },
  { key: 'closed', label: 'wps.closed', statuses: ['CANCELLED', 'EXPIRED'] },
];

const PAGE_SIZE = 10;

const WorkProjects = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [tab, setTab] = useState('all');
  const [keyword, setKeyword] = useState('');
  const [appliedKeyword, setAppliedKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageResponse<WorkProjectSummary> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    workProjectService
      .list({
        status: TABS.find((t) => t.key === tab)?.statuses,
        keyword: appliedKeyword,
        page: page - 1,
        size: PAGE_SIZE,
      })
      .then((res) => !cancelled && setData(res))
      .catch((e: ApiError) => !cancelled && setError(e))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [tab, appliedKeyword, page, reloadKey]);

  if (error?.status === 401) {
    return (
      <div className="container py-16">
        <EmptyState photo="management"
          icon={<IconProjects size={28} strokeWidth={1.6} className="h-7 w-7" />}
          title={t("wp.loginToView")}
          description={t("wps.loginDesc")}
          action={<Button onClick={() => navigate('/login')}>{t("wp.login")}</Button>}
        />
      </div>
    );
  }

  return (
    <div className="bg-background">
      <div className="container flex flex-col gap-5 py-8 lg:py-10">
        <WorkspaceHeader photo="management" title={t("wp.myProjects")} lead={t("wps.subtitle")} />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedKeyword(keyword.trim());
              setPage(1);
            }}
            className="flex w-full gap-2 sm:w-auto"
          >
            <label htmlFor="project-search" className="sr-only">{t("wps.search")}</label>
            <input
              id="project-search"
              type="search"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder={t("wps.searchPh")}
              className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-card px-3.5 text-[15px] transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25 sm:w-72"
            />
            <Button type="submit" variant="outline" className="h-11" aria-label={t("wps.search")}>
              <IconSearch size={18} className="h-[18px] w-[18px]" aria-hidden="true" />
            </Button>
          </form>
        </div>

        <div role="group" aria-label={t("wps.filterByStatus")} className="flex flex-wrap gap-x-5 border-b border-border">
          {TABS.map((tb) => (
            <button
              key={tb.key}
              type="button"
              aria-pressed={tab === tb.key}
              onClick={() => {
                setTab(tb.key);
                setPage(1);
              }}
              className={cn(
                '-mb-px h-11 border-b-2 text-sm font-semibold',
                tab === tb.key ? 'border-primary text-primary-text' : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t(tb.label)}
            </button>
          ))}
        </div>

        <section aria-live="polite" className="flex flex-col gap-4">
          {loading ? (
            <div aria-busy="true" className="space-y-3">
              {[0, 1, 2].map((row) => (
                <div key={row} className="skeleton h-28 rounded-2xl" />
              ))}
            </div>
          ) : error ? (
            <ErrorState description={error.message} onRetry={() => setReloadKey((k) => k + 1)} />
          ) : !data || data.items.length === 0 ? (
            <EmptyState photo="management"
              icon={<IconProjects size={28} strokeWidth={1.6} className="h-7 w-7" />}
              title={t("wps.emptyTitle")}
              description={t("wps.emptyDesc")}
            />
          ) : (
            <>
              <ul className="space-y-3">
                {data.items.map((p) => (
                  <li key={p.id}>
                    <ProjectRow p={p} />
                  </li>
                ))}
              </ul>
              {data.totalPages > 1 && (
                <Pagination className="pt-2" currentPage={page} totalPages={data.totalPages} onPageChange={setPage} />
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};

function ProjectRow({ p }: { p: WorkProjectSummary }) {
  const { t } = useLanguage();
  const meta = STATUS_META[p.status];
  return (
    <Link
      to={`/projects/${p.id}`}
      className="card-lift group flex flex-col gap-4 rounded-2xl border border-border bg-card p-5 shadow-card transition-all duration-150 hover:border-primary/45 hover:shadow-card-hover sm:flex-row sm:items-center sm:justify-between sm:gap-6"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-foreground sm:flex">
          <IconProjects size={22} className="h-[22px] w-[22px]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="break-words font-display text-base font-semibold tracking-normal text-foreground group-hover:text-primary-text">
              {p.title}
            </h2>
            <Badge variant={meta.variant} size="sm">{meta.label}</Badge>
          </div>
          <p className="mt-1 flex flex-wrap gap-x-4 text-[13px] text-muted-foreground">
            {p.client.name && <span>{t("help.forClient")}: {p.client.name}</span>}
            {p.freelancer.name && <span>{t("help.forFreelancer")}: {p.freelancer.name}</span>}
          </p>
          <div className="mt-3 flex max-w-sm items-center gap-3">
            <div
              className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={p.progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("wps.progressAria")}
            >
              <div className={cn('bar-grow h-full rounded-full transition-all', p.overdue ? 'bg-destructive' : 'bg-primary')} style={{ width: `${p.progressPercent}%` }} />
            </div>
            <span className="text-xs font-semibold tabular-nums text-foreground">{p.progressPercent}%</span>
          </div>
        </div>
      </div>
      <div className="shrink-0 border-t border-border pt-3 sm:w-56 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0 sm:text-right">
        <p className="font-display text-lg font-bold tabular-nums text-foreground">{formatPrice(p.budget)}</p>
        <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground sm:justify-end">
          <IconDeadline size={15} className="h-3.5 w-3.5 shrink-0 text-foreground/75" aria-hidden="true" />
          <span>{p.plannedEndDate ? t("wp.due").replace("{date}", formatDate(p.plannedEndDate)) : t("wps.noDeadline")}</span>
        </p>
        <p className={cn('mt-1 text-xs', p.overdue ? 'font-semibold text-destructive' : 'text-muted-foreground')}>
          {remainingLabel(p)}
        </p>
      </div>
    </Link>
  );
}

export default WorkProjects;
