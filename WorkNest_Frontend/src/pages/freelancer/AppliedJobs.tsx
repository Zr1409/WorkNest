import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { useCompanyLogos } from "@/hooks/useCompanyLogos";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, FolderKanban, Send } from "lucide-react";
import { notification } from "antd";
import api from "@/api/axiosConfig";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatDate, formatPriceRange } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { useBlock } from "@/hooks/useBlock";
import { loadMyProjects } from "@/lib/myProjects";

interface Application {
  /** id của VIỆC. API đánh giá cần freelancerJobId, không phải id này. */
  id: number;
  freelancerJobId: number;
  jobTitle: string;
  companyName?: string;
  clientId?: number;
  firstName?: string;
  lastName?: string;
  jobType?: string;
  fromPrice?: number;
  toPrice?: number;
  applyDate?: string;
  endDate?: string;
  status: string;
}

const STATUSES = ["applied", "approved", "rejected"] as const;
type Status = (typeof STATUSES)[number];

const statusOf = (item: Application) => (item.status || "").toLowerCase();

function readFreelancerId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.freelancerId;
  } catch {
    return undefined;
  }
}

const AppliedJobs = () => {
  const companyLogos = useCompanyLogos();
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [freelancerId] = useState(readFreelancerId);
  const [items, setItems] = useState<Application[]>([]);
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [term, setTerm] = useState("");
  const [tab, setTab] = useState<Status | "">("");
  const [withdrawing, setWithdrawing] = useState<Application | null>(null);
  // Đơn đã thành dự án chuyển sang "Dự án của tôi"; trang này chỉ giữ đơn đang chờ / phỏng vấn / chờ tạo dự án
  const [projects] = useBlock(
    useCallback(async () => new Set((await loadMyProjects()).map((item) => item.freelancerJobId).filter((id): id is number => id != null)), []),
  );

  useEffect(() => {
    if (!freelancerId) {
      navigate("/login");
      return;
    }
    let active = true;
    setLoad("loading");
    api
      .get(`/v1/jobs/ApplyJobs/${freelancerId}`)
      .then((res: { data?: unknown }) => {
        if (!active) return;
        const list = Array.isArray(res.data) ? [...(res.data as Application[])] : [];
        list.sort((a, b) => new Date(b.applyDate || 0).getTime() - new Date(a.applyDate || 0).getTime());
        setItems(list);
        setLoad("ready");
      })
      .catch((error: unknown) => {
        console.error("Error fetching applications:", error);
        if (active) setLoad("error");
      });
    return () => {
      active = false;
    };
  }, [freelancerId, navigate, reloadKey, language]);

  const label: Record<Status, string> = {
    applied: t("applied.submitted"),
    approved: t("applied.approved"),
    rejected: t("applied.rejected"),
  };

  const withdraw = async () => {
    if (!withdrawing) return;
    try {
      await api.post("/v1/jobs/unapply", { freelancerId, jobId: withdrawing.id });
      notification.success({ message: t("applied.withdrawn") });
      setReloadKey((key) => key + 1);
    } catch (error) {
      console.error("Error withdrawing application:", error);
      notification.error({ message: t("applied.withdrawFailed") });
    }
  };

  const needle = term.normalize("NFC").toLowerCase().trim();
  const moved = items.filter((item) => projects.data?.has(item.freelancerJobId));
  const active = items.filter((item) => !projects.data?.has(item.freelancerJobId));
  const list = active.filter(
    (item) =>
      (!tab || statusOf(item) === tab) &&
      [item.jobTitle, item.companyName].some((value) => (value || "").normalize("NFC").toLowerCase().includes(needle)),
  );

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader photo="candidate" title={t("applied.title")} lead={t("ws.lead.applied")} />

      <div className="mt-5 flex flex-wrap gap-1 border-b border-border" role="group" aria-label={t("applied.statusPlaceholder")}>
        {(["", ...STATUSES] as const).map((key) => {
          const count = key ? active.filter((item) => statusOf(item) === key).length : active.length;
          return (
            <button
              key={key || "all"}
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
              <span>{key ? label[key] : t("common.all")}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-xs", tab === key ? "bg-primary-50 text-primary-text dark:bg-primary/15" : "bg-muted text-muted-foreground")}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {moved.length > 0 && (
        <Link
          to="/projects"
          className="group mt-4 flex items-center gap-3 rounded-xl border border-primary/25 bg-primary-50 px-4 py-3 text-sm text-primary-text transition-colors hover:border-primary dark:bg-primary/10"
        >
          <FolderKanban className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 flex-1">{t("applied.movedToProjects").replace("{n}", String(moved.length))}</span>
          <ArrowRight className="h-4 w-4 shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      )}

      {items.length > 0 && (
        <input
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label={t("applied.searchPlaceholder")}
          placeholder={t("applied.searchPlaceholder")}
          className="mt-4 h-11 w-full max-w-md rounded-lg border border-input bg-card px-3.5 text-[15px] transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
        />
      )}

      <div className="mt-5">
        {load === "loading" ? (
          <div aria-busy="true" className="space-y-3">
            {[0, 1, 2].map((row) => (
              <div key={row} className="skeleton h-24 rounded-2xl" />
            ))}
          </div>
        ) : load === "error" ? (
          <ErrorState onRetry={() => setReloadKey((key) => key + 1)} />
        ) : list.length === 0 ? (
          <EmptyState photo="candidate"
            icon={<Send className="h-6 w-6" />}
            title={t("applied.emptyTitle")}
            description={term || tab ? t("applied.emptyFiltered") : t("applied.emptyNone")}
            action={
              <Button asChild>
                <Link to="/jobs">{t("applied.explore")}</Link>
              </Button>
            }
          />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            {list.map((item) => {
              const status = statusOf(item);
              const decided = status === "approved" || status === "rejected";
              const employer = item.companyName || [item.lastName, item.firstName].filter(Boolean).join(" ");
              return (
                <li
                  key={item.freelancerJobId}
                  className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 py-5 sm:px-5 md:grid-cols-[minmax(0,1fr)_280px] md:gap-8"
                >
                  <div className="flex min-w-0 gap-4">
                  <CompanyLogo src={item.clientId ? companyLogos.get(item.clientId) : undefined} name={employer} size="md" className="bg-card" />
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[17px] font-semibold leading-6 tracking-normal">
                      <Link to={`/jobs/${item.id}`} className="hover:text-primary-text">
                        {item.jobTitle}
                      </Link>
                    </h2>
                    {employer && (
                      <Link to={`/companies/${item.clientId}`} className="mt-1 inline-block text-sm text-primary-text hover:underline">
                        {employer}
                      </Link>
                    )}
                    <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
                      <span className="font-semibold tabular-nums text-foreground">
                        {formatPriceRange(item.fromPrice, item.toPrice, { compact: true, fallback: t("common.negotiable") })}
                      </span>
                      {item.jobType && <span>{item.jobType}</span>}
                      {item.endDate && (
                        <span>
                          {t("jobDetail.applyBy")}: {formatDate(item.endDate)}
                        </span>
                      )}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {status === "applied" && (
                        <>
                          <Button asChild variant="outline" size="sm">
                            <Link to="/freelancer/appointment">{t("applied.interviewSchedule")}</Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => setWithdrawing(item)}
                          >
                            {t("applied.withdraw")}
                          </Button>
                        </>
                      )}
                      {/* Đã chấp nhận nhưng chưa có dự án: chờ nhà tuyển dụng tạo. Đánh giá làm trong trang dự án sau khi nghiệm thu */}
                      {status === "approved" && (
                        <p className="text-[13px] text-muted-foreground">{t("applied.waitProject")}</p>
                      )}
                    </div>
                  </div>
                  </div>

                  {/* Hai mốc thật của một đơn: đã gửi, rồi có kết quả */}
                  <ol className="space-y-3 text-sm">
                    <li className="flex gap-3">
                      <span aria-hidden="true" className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary" />
                      <span>
                        <span className="block font-medium">{t("applied.submitted")}</span>
                        {item.applyDate && (
                          <span className="block text-[13px] text-muted-foreground">{formatDate(item.applyDate)}</span>
                        )}
                      </span>
                    </li>
                    <li className="flex gap-3">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                          status === "approved" ? "bg-success" : status === "rejected" ? "bg-destructive" : "border-2 border-amber-brand",
                        )}
                      />
                      <span className={cn("font-medium", !decided && "text-muted-foreground")}>
                        {decided ? label[status as Status] : t("applied.processing")}
                      </span>
                    </li>
                  </ol>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(withdrawing)}
        onOpenChange={(open) => !open && setWithdrawing(null)}
        title={t("applied.withdrawTitle")}
        description={withdrawing?.jobTitle}
        confirmLabel={t("applied.withdraw")}
        variant="destructive"
        onConfirm={withdraw}
      />

    </div>
  );
};

export default AppliedJobs;
