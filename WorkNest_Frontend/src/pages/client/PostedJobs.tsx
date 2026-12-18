import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Briefcase, Download, Plus } from "lucide-react";
import { notification } from "antd";
import api from "@/api/axiosConfig";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useLanguage } from "@/contexts/LanguageContext";
import { getRows, useBlock } from "@/hooks/useBlock";
import { formatDate } from "@/lib/currency";
import { cn, formatRemainingTime } from "@/lib/utils";
import { loadMyProjects } from "@/lib/myProjects";

interface PostedJob {
  id: number;
  title: string;
  type?: string;
  applicants?: number;
  postedDate: string;
  status: string;
  endDate?: string;
  remainingTimeInHours: number;
  remainingTimeFormatted?: string;
}

type Tab = "all" | "open" | "expired" | "draft" | "closed" | "project";
type Sort = "posted" | "applicants" | "deadline" | "title";

function readClientId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.clientId;
  } catch {
    return undefined;
  }
}

const isLive = (job: PostedJob) => job.status === "OPEN" || job.status === "POSTED";

/** Quá hạn mà còn OPEN thì xếp riêng, không gọi là đang tuyển. */
function tabOf(job: PostedJob, now: number): Tab {
  if (job.status === "DRAFT") return "draft";
  if (!isLive(job)) return "closed";
  return job.endDate && new Date(job.endDate).getTime() <= now ? "expired" : "open";
}

const PostedJobs = () => {
  const navigate = useNavigate();
  const [clientId] = useState(readClientId);

  useEffect(() => {
    if (!clientId) navigate("/login", { replace: true });
  }, [clientId, navigate]);

  return clientId ? <Posts clientId={clientId} /> : null;
};

function Posts({ clientId }: { clientId: number }) {
  const { t, language } = useLanguage();
  const [posts, reload] = useBlock(
    useCallback(() => getRows<PostedJob>(`/v1/jobs/PostedJobs/${clientId}`), [clientId]),
  );
  const [tab, setTab] = useState<Tab>("all");
  const [sort, setSort] = useState<Sort>("posted");
  const [term, setTerm] = useState("");
  const [closing, setClosing] = useState<PostedJob | null>(null);
  // Tin đã chấp nhận ứng viên và tạo dự án: gom vào tab riêng, ẩn khỏi các tab còn lại cho gọn
  const [projects] = useBlock(
    useCallback(async () => {
      const map = new Map<number, number>();
      (await loadMyProjects()).forEach((item) => item.jobId != null && !map.has(item.jobId) && map.set(item.jobId, item.id));
      return map;
    }, []),
  );
  const projectOf = (job: PostedJob) => projects.data?.get(job.id);
  const inTab = (job: PostedJob, key: Tab) =>
    key === "project" ? projectOf(job) != null : projectOf(job) == null && (key === "all" || tabOf(job, now) === key);

  const now = Date.now();
  const all = posts.data ?? [];
  const needle = term.normalize("NFC").toLowerCase().trim();
  const compare: Record<Sort, (a: PostedJob, b: PostedJob) => number> = {
    posted: (a, b) => new Date(b.postedDate).getTime() - new Date(a.postedDate).getTime(),
    applicants: (a, b) => Number(b.applicants ?? 0) - Number(a.applicants ?? 0),
    deadline: (a, b) => a.remainingTimeInHours - b.remainingTimeInHours,
    title: (a, b) => (a.title || "").localeCompare(b.title || ""),
  };
  const list = all
    .filter(
      (job) =>
        inTab(job, tab) &&
        [job.title, job.type].some((value) => (value || "").normalize("NFC").toLowerCase().includes(needle)),
    )
    .sort(compare[sort]);

  const statusText = (job: PostedJob) => {
    const state = tabOf(job, now);
    if (state === "expired") return t("posts.expired");
    if (state === "draft") return t("postedJobs.st.DRAFT");
    if (state === "open") return t("postedJobs.st.OPEN");
    return job.status === "BANNED" ? t("postedJobs.st.BANNED") : t("postedJobs.st.CLOSED");
  };

  const exportList = async () => {
    const XLSX = await import("xlsx"); // chỉ tải khi bấm xuất
    const sheet = XLSX.utils.json_to_sheet(
      list.map((job) => ({
        [t("postedJobs.colTitle")]: job.title || "",
        [t("postedJobs.colType")]: job.type || "",
        [t("postedJobs.colApplicants")]: job.applicants ?? 0,
        [t("postedJobs.colPosted")]: formatDate(job.postedDate),
        [t("postedJobs.colRemaining")]: formatRemainingTime(job.remainingTimeFormatted, language),
        [t("common.status")]: statusText(job),
      })),
    );
    sheet["!cols"] = [30, 20, 15, 15, 20, 15].map((wch) => ({ wch }));
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, t("postedJobs.sheetName"));
    XLSX.writeFile(book, `WorkNest_${new Date().toISOString().slice(0, 10)}.xlsx`);
    notification.success({ message: t("postedJobs.exportOk") });
  };

  const close = async () => {
    if (!closing) return;
    try {
      // DELETE chỉ chuyển trạng thái sang CLOSED, không xóa dữ liệu
      await api.delete(`/v1/jobs/${closing.id}`);
      notification.success({ message: t("postedJobs.closeOk") });
      reload();
    } catch (error) {
      console.error("Error closing job:", error);
      notification.error({ message: t("postedJobs.closeFailed") });
    }
  };

  const tabs: [Tab, string][] = [
    ["all", t("common.all")],
    ["open", t("postedJobs.st.OPEN")],
    ["expired", t("posts.expired")],
    ["draft", t("postedJobs.st.DRAFT")],
    ["closed", t("postedJobs.statClosed")],
    ["project", t("postedJobs.tabProject")],
  ];

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader photo="companies"
        title={t("postedJobs.title")}
        lead={t("ws.lead.posted")}
        actions={
          <Button asChild variant="accent" className="gap-2">
            <Link to="/client/post-job">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("postedJobs.newPost")}
            </Link>
          </Button>
        }
      />

      <div role="group" aria-label={t("common.status")} className="mt-5 flex flex-wrap gap-1 border-b border-border">
        {tabs.map(([key, label]) => {
          const count = all.filter((job) => inTab(job, key)).length;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                "-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 px-3.5 text-sm font-medium tabular-nums transition-colors",
                tab === key
                  ? "border-primary text-primary-text"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <span>{label}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-xs", tab === key ? "bg-primary-50 text-primary-text dark:bg-primary/15" : "bg-muted text-muted-foreground")}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {all.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            aria-label={t("postedJobs.searchPlaceholder")}
            placeholder={t("postedJobs.searchPlaceholder")}
            className="h-11 min-w-0 flex-[1_1_240px] rounded-lg border border-input bg-card px-3.5 text-[15px] transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            aria-label={t("jobs.sort")}
            className="h-11 rounded-lg border border-input bg-card px-3 text-sm transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          >
            <option value="posted">{t("jobs.sortNewest")}</option>
            <option value="applicants">{t("posts.sortApplicants")}</option>
            <option value="deadline">{t("jobs.sortDeadline")}</option>
            <option value="title">{t("postedJobs.colTitle")}</option>
          </select>
          <Button variant="outline" className="h-11 gap-2" onClick={exportList} disabled={list.length === 0}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {t("common.exportExcel")}
          </Button>
        </div>
      )}

      <div className="mt-5">
        {posts.state === "loading" ? (
          <div aria-busy="true" className="space-y-3">
            {[0, 1, 2].map((row) => (
              <div key={row} className="skeleton h-24 rounded-2xl" />
            ))}
          </div>
        ) : posts.state === "error" ? (
          <ErrorState onRetry={reload} />
        ) : list.length === 0 ? (
          <EmptyState photo="employer"
            icon={<Briefcase className="h-6 w-6" />}
            title={all.length ? t("postedJobs.emptyFiltered") : t("postedJobs.empty")}
            description={all.length ? t("postedJobs.emptyFilteredDesc") : t("postedJobs.emptyDesc")}
            action={
              all.length ? undefined : (
                <Button asChild>
                  <Link to="/client/post-job">{t("postedJobs.newPost")}</Link>
                </Button>
              )
            }
          />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            {list.map((job) => {
              const state = tabOf(job, now);
              const editable = isLive(job) || state === "draft";
              return (
                <li key={job.id} className="px-4 py-5 transition-colors hover:bg-muted/40 sm:px-5">
                  <div className="flex flex-col gap-2 md:flex-row md:justify-between md:gap-8">
                    <div className="min-w-0">
                      <h2 className="break-words text-[17px] font-semibold leading-6 tracking-normal">
                        {state === "draft" ? (
                          <Link to={`/client/post-job?id=${job.id}`} className="hover:text-primary-text">
                            {job.title}
                          </Link>
                        ) : (
                          <Link to={`/jobs/${job.id}`} className="hover:text-primary-text">
                            {job.title}
                          </Link>
                        )}
                      </h2>
                      <p className="mt-1 flex flex-wrap gap-x-4 text-[13px] text-muted-foreground">
                        {job.type && <span>{job.type}</span>}
                        <span>{formatDate(job.postedDate)}</span>
                        {state === "open" && job.remainingTimeFormatted && (
                          <span>
                            {t("jobs.timeLeft").replace("{time}", formatRemainingTime(job.remainingTimeFormatted, language))}
                          </span>
                        )}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-sm font-medium",
                        state === "open" && "text-success",
                        state === "expired" && "text-warning-700 dark:text-warning",
                        state === "draft" && "text-muted-foreground",
                        state === "closed" && (job.status === "BANNED" ? "text-destructive" : "text-muted-foreground"),
                      )}
                    >
                      {statusText(job)}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {state !== "draft" && (
                      <Button asChild size="sm" variant={Number(job.applicants) > 0 ? "default" : "outline"}>
                        <Link to={`/client/applicants/${job.id}`}>
                          {t("postedJobs.applicantsCount").replace("{count}", String(job.applicants ?? 0))}
                        </Link>
                      </Button>
                    )}
                    {projectOf(job) != null && (
                      <Button asChild size="sm">
                        <Link to={`/projects/${projectOf(job)}`}>{t("applicants.viewProject")}</Link>
                      </Button>
                    )}
                    {editable && (
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/client/post-job?id=${job.id}`}>{t("postedJobs.edit")}</Link>
                      </Button>
                    )}
                    {state !== "draft" && (
                      <Button asChild size="sm" variant="ghost">
                        <Link to={`/reports-job/${job.id}`}>{t("postedJobs.reports")}</Link>
                      </Button>
                    )}
                    {editable && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setClosing(job)}
                      >
                        {t("postedJobs.closeJob")}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(closing)}
        onOpenChange={(open) => !open && setClosing(null)}
        title={t("posts.confirmClose")}
        description={closing?.title}
        confirmLabel={t("postedJobs.closeJob")}
        variant="destructive"
        onConfirm={close}
      />
    </div>
  );
}

export default PostedJobs;
