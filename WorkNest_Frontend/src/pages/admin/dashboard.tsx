import type { ReactNode } from "react";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import {
  IconApplicants,
  IconBriefcase,
  IconCompany,
  IconDashboard,
  IconProfile,
  IconProgress,
  IconWallet,
} from "@/components/icons";
import { useCallback } from "react";
import { Link } from "react-router-dom";
import api from "@/api/axiosConfig";
import { DashboardSection } from "@/components/common/DashboardSection";
import { StatCard } from "@/components/common/StatCard";
import { AnimatedCounter } from "@/components/common/AnimatedCounter";
import { UserStats } from "@/components/admin/dashboard/stats/user-stats";
import { PostStats } from "@/components/admin/dashboard/stats/post-stats";
import { useLanguage } from "@/contexts/LanguageContext";
import { getRows, useBlock } from "@/hooks/useBlock";
import { formatDate } from "@/lib/currency";
import { cn } from "@/lib/utils";

interface Report {
  id: number;
  jobTitle?: string;
  fullName?: string;
  reasonFreelancer?: string;
  status?: string;
  createdAt?: string;
}

interface Row {
  key: string;
  label: string;
  value: ReactNode;
  growth?: number;
  to?: string;
  icon: ReactNode;
}

/**
 * Tổng quan quản trị: thẻ số liệu, việc cần xử lý, rồi biểu đồ doanh thu. Mọi số đều lấy từ API.
 */
export default function DashboardPage() {
  const { t } = useLanguage();

  const [queue, retryQueue] = useBlock(
    useCallback(async () => {
      const list = await getRows<Report>("/v1/reported-jobs");
      return list
        .filter((report) => report.status !== "RESOLVED")
        .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
    }, []),
  );

  const [totals, retryTotals] = useBlock(
    useCallback(async () => {
      const stats = (await api.get("statistics/home")) as unknown as Record<string, number | boolean>;
      if (!stats?.success) throw new Error("statistics unavailable");
      // Tăng trưởng là phụ: thiếu thì để trống, không hiện 0% giả
      const growth = (await api.get("v1/revenues/growth-rate").catch(() => ({}))) as Record<string, number>;
      return [
        { stats, growth },
      ];
    }, []),
  );

  const rowsOf = (stats: Record<string, number | boolean>, growth: Record<string, number>): Row[] => [
    { key: "accounts", label: t("admin.accounts"), value: <AnimatedCounter value={Number(stats.totalAccounts)} />, growth: growth.accountGrowth, to: "/accounts", icon: <IconProfile size={20} /> },
    { key: "freelancers", label: t("freelancers"), value: <AnimatedCounter value={Number(stats.totalFreelancers)} />, growth: growth.freelancerGrowth, to: "/freelancers", icon: <IconApplicants size={20} /> },
    { key: "clients", label: t("nav.clients"), value: <AnimatedCounter value={Number(stats.totalClients)} />, growth: growth.clientGrowth, to: "/employers", icon: <IconCompany size={20} /> },
    { key: "jobs", label: t("admin.posts"), value: <AnimatedCounter value={Number(stats.postedJobs)} />, growth: growth.jobGrowth, to: "/posts", icon: <IconBriefcase size={20} /> },
    { key: "hires", label: t("admin.hires"), value: <AnimatedCounter value={Number(stats.approvedFreelancerJobs)} />, growth: growth.approvedJobGrowth, icon: <IconProgress size={20} /> },
    { key: "revenue", label: t("admin.revenue"), value: <AnimatedCounter value={Number(stats.totalRevenue)} format="vnd" />, growth: growth.revenueGrowth, icon: <IconWallet size={20} /> },
  ];

  return (
    <div className="space-y-10">
      <AdminPageHeader title={t("admin.dashboardTitle")} lead="admin.lead.dashboard" icon={IconDashboard} />

      <DashboardSection title={t("admin.totals")} block={totals} retry={retryTotals} empty={t("admin.totalsEmpty")}>
        {([{ stats, growth }]) => (
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
            {rowsOf(stats, growth).map((row) => {
              const card = (
                <StatCard
                  label={row.label}
                  value={row.value}
                  icon={row.icon}
                  delta={typeof row.growth === "number" ? Number(row.growth.toFixed(1)) : undefined}
                  deltaLabel={typeof row.growth === "number" ? t("admin.growth") : undefined}
                  className={cn("h-full break-words p-4 md:p-5", row.to && "card-lift")}
                />
              );
              return (
                <li key={row.key} className={cn("min-w-0", (row.key === "hires" || row.key === "revenue") && "max-sm:col-span-2")}>
                  {row.to ? (
                    <Link to={row.to} className="block h-full rounded-lg">
                      {card}
                    </Link>
                  ) : (
                    card
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </DashboardSection>

        <DashboardSection title={t("admin.queue")} to="/reports" block={queue} retry={retryQueue} empty={t("admin.queueEmpty")}>
          {(list) => (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {list.slice(0, 6).map((report) => (
                <li key={report.id}>
                  <Link
                    to="/reports"
                    className="flex flex-col gap-1 px-4 py-3 hover:bg-accent/40 sm:flex-row sm:justify-between sm:gap-6"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">{report.jobTitle}</span>
                      <span className="line-clamp-1 text-[13px] text-muted-foreground">
                        {[report.fullName, report.reasonFreelancer].filter(Boolean).join(": ")}
                      </span>
                    </span>
                    <span className="shrink-0 text-[13px] sm:text-right">
                      <span className="block font-medium text-warning-700 dark:text-warning">
                        {report.status === "IN_PROGRESS" ? t("admin.inProgress") : t("admin.new")}
                      </span>
                      {report.createdAt && <span className="block text-muted-foreground">{formatDate(report.createdAt)}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DashboardSection>


      <section>
        <h2 className="mb-3 text-lg font-semibold">{t("admin.packageRevenue")}</h2>
        <UserStats />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">{t("admin.bannerRevenue")}</h2>
        <PostStats />
      </section>
    </div>
  );
}
