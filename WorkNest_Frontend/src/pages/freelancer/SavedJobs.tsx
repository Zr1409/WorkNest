import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { IconDeadline, IconSaved, IconSearch } from "@/components/icons";
import { notification } from "antd";
import api from "@/api/axiosConfig";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Photo } from "@/components/common/Photo";
import { Price } from "@/components/common/Price";
import { workPhotos } from "@/config/assets";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn, formatRemainingTime } from "@/lib/utils";

interface SavedJobItem {
  jobId: number;
  title: string;
  companyName?: string;
  firstName?: string;
  lastName?: string;
  jobType?: string;
  skillNames?: string[];
  fromPrice?: number;
  toPrice?: number;
  endDate?: string | null;
  remainingTimeInHours?: number;
  remainingTimeFormatted?: string;
}

function readFreelancerId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.freelancerId;
  } catch {
    return undefined;
  }
}

const isExpired = (job: SavedJobItem) => Boolean(job.endDate) && new Date(job.endDate as string).getTime() <= Date.now();

const SavedJobs = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [freelancerId] = useState(readFreelancerId);
  const [jobs, setJobs] = useState<SavedJobItem[]>([]);
  const [term, setTerm] = useState("");
  const [tab, setTab] = useState<"all" | "open" | "expired">("all");
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [removing, setRemoving] = useState<SavedJobItem | null>(null);

  useEffect(() => {
    if (!freelancerId) {
      navigate("/login");
      return;
    }
    let active = true;
    setLoad("loading");
    api
      .get(`/v1/jobs/SavedJobs/${freelancerId}`)
      .then((res: { data?: unknown }) => {
        if (!active) return;
        setJobs(Array.isArray(res.data) ? (res.data as SavedJobItem[]) : []);
        setLoad("ready");
      })
      .catch((error: unknown) => {
        console.error("Error loading saved jobs:", error);
        if (active) setLoad("error");
      });
    return () => {
      active = false;
    };
  }, [freelancerId, navigate, reloadKey, language]);

  const remove = async (id: number | string) => {
    try {
      await api.post("/v1/jobs/unsave", { freelancerId, jobId: Number(id) });
      setJobs((prev) => prev.filter((job) => job.jobId !== Number(id)));
      notification.success({ message: t("saved.removed") });
    } catch (error) {
      console.error("Error unsaving job:", error);
      notification.error({ message: t("saved.removeFailed") });
    }
  };

  const needle = term.normalize("NFC").toLowerCase().trim();
  const openCount = jobs.filter((job) => !isExpired(job)).length;
  const tabs = [
    { key: "all" as const, label: t("common.all"), count: jobs.length },
    { key: "open" as const, label: t("saved.tabOpen"), count: openCount },
    { key: "expired" as const, label: t("saved.tabExpired"), count: jobs.length - openCount },
  ];
  const list = jobs
    .filter((job) => (tab === "all" ? true : tab === "open" ? !isExpired(job) : isExpired(job)))
    .filter((job) =>
      [job.title, job.companyName].some((value) => (value || "").normalize("NFC").toLowerCase().includes(needle)),
    )
    // Việc còn nhận hồ sơ lên trước
    .sort((a, b) => Number(isExpired(a)) - Number(isExpired(b)));

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader photo="jobs"
        lead={t("ws.lead.saved")}
        title={
          <>
            {t("saved.title")}
            {load === "ready" && <span className="ml-2 font-normal tabular-nums text-muted-foreground">({jobs.length})</span>}
          </>
        }
        actions={
          <Link to="/jobs" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary-text underline underline-offset-4">
            {t("saved.exploreMore")}
          </Link>
        }
      />


      <section className="mt-6 rounded-2xl border border-border bg-card shadow-xs">
        {load === "ready" && jobs.length > 0 && (
          <div className="flex flex-col gap-3 border-b border-border px-4 pt-2 sm:px-6 md:flex-row md:items-end md:justify-between">
            <div role="tablist" aria-label={t("saved.title")} className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
              {tabs.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.key}
                  onClick={() => setTab(item.key)}
                  className={cn(
                    "-mb-px inline-flex min-h-12 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-medium transition-colors",
                    tab === item.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {item.label}
                  <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">{item.count}</span>
                </button>
              ))}
            </div>
            <label className="relative mb-3 block w-full md:max-w-xs">
              <IconSearch size={18} className="pointer-events-none absolute left-3 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <input
                type="search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                aria-label={t("saved.searchPlaceholder")}
                placeholder={t("saved.searchPlaceholder")}
                className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
              />
            </label>
          </div>
        )}
      <div className="p-4 sm:p-6">
        {load === "loading" ? (
          <div aria-busy="true" className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{[0, 1, 2].map((i) => <div key={i} className="skeleton h-80 rounded-2xl" />)}</div>
        ) : load === "error" ? (
          <ErrorState onRetry={() => setReloadKey((key) => key + 1)} />
        ) : list.length === 0 ? (
          <EmptyState photo="jobs"
            icon={<IconSaved size={24} className="h-6 w-6" />}
            title={t("saved.emptyTitle")}
            description={term ? t("saved.emptyFiltered") : t("saved.emptyHint")}
            action={
              <Button asChild>
                <Link to="/jobs">{t("saved.explore")}</Link>
              </Button>
            }
          />
        ) : (
          <SavedGrid list={list} onRemove={setRemoving} />
        )}
      </div>
      </section>

      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t("jobCard.unsave")}
        description={removing?.title}
        confirmLabel={t("jobCard.unsave")}
        variant="destructive"
        onConfirm={async () => {
          if (!removing) return;
          await remove(removing.jobId);
          setRemoving(null);
        }}
      />
    </div>
  );
};

/** Lưới thẻ việc đã lưu kiểu Freeio dashboard-save: ảnh bìa theo lĩnh vực, nút bỏ lưu tròn ở góc ảnh. */
function SavedGrid({ list, onRemove }: { list: SavedJobItem[]; onRemove: (job: SavedJobItem) => void }) {
  const { t, language } = useLanguage();
  return (
    <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      {list.map((job, index) => {
        const expired = isExpired(job);
        const company = job.companyName || [job.lastName, job.firstName].filter(Boolean).join(" ");
        const deadline = expired
          ? t("jobDetail.expired")
          : job.remainingTimeFormatted
            ? t("jobs.timeLeft").replace("{time}", formatRemainingTime(job.remainingTimeFormatted, language))
            : undefined;
        return (
          <li
            key={job.jobId}
            className="stagger-item card-lift group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-all duration-150 hover:border-primary/45 hover:shadow-card-hover"
            style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
          >
            {/* Ảnh minh họa theo lĩnh vực, không phải ảnh của bên thuê */}
            <Photo
              name={workPhotos(job.title, job.jobType)[0]}
              sizes="(min-width: 1280px) 25vw, (min-width: 640px) 50vw, 100vw"
              className={cn("aspect-[16/10]", expired && "grayscale")}
              imgClassName="transition-transform duration-500 motion-safe:group-hover:scale-[1.04]"
            />
            <button
              type="button"
              onClick={() => onRemove(job)}
              aria-label={`${t("jobCard.unsave")}: ${job.title}`}
              title={t("jobCard.unsave")}
              className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600 shadow-sm transition-colors hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 dark:border-rose-400/40 dark:bg-card dark:text-rose-400 dark:hover:bg-rose-950"
            >
              <IconSaved size={20} fill="currentColor" aria-hidden="true" />
            </button>
            <div className="flex flex-1 flex-col p-5">
              {job.jobType && <span className="text-[13px] text-muted-foreground">{job.jobType}</span>}
              <h2 className="mt-1 line-clamp-2 text-[16px] font-bold leading-6">
                <Link to={`/jobs/${job.jobId}`} className="after:absolute after:inset-0 hover:text-primary-text">
                  {job.title}
                </Link>
              </h2>
              {company && <p className="mt-1 truncate text-sm text-muted-foreground">{company}</p>}
              {Boolean(job.skillNames?.length) && (
                <p className="mt-3 flex flex-wrap gap-1.5">
                  {job.skillNames?.slice(0, 3).map((skill) => (
                    <span key={skill} className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-text dark:bg-primary/15">
                      {skill}
                    </span>
                  ))}
                </p>
              )}
              <span aria-hidden="true" className="min-h-4 flex-1" />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                <span className="text-[15px] font-bold tabular-nums text-foreground [&_span]:text-inherit">
                  <Price amount={job.fromPrice} maxAmount={job.toPrice} compact />
                </span>
                {deadline && (
                  <span className={cn("inline-flex items-center gap-1 text-xs tabular-nums", expired ? "font-semibold text-destructive" : "text-muted-foreground")}>
                    <IconDeadline size={16} className="h-4 w-4" aria-hidden="true" />
                    {deadline}
                  </span>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default SavedJobs;
