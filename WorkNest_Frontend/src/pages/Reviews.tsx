import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Star, X } from "lucide-react";
import { IconReview } from "@/components/icons";
import api from "@/api/axiosConfig";
import clientsService from "@/api/clientsService";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { RatingStars } from "@/components/common/RatingStars";
import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useBlock } from "@/hooks/useBlock";
import { formatDate } from "@/lib/currency";
import { cn } from "@/lib/utils";

/** Một đánh giá đã chuẩn hóa từ hai nguồn API khác nhau. */
interface ReviewItem {
  key: string;
  rating: number;
  note?: string;
  reviewer?: string;
  avatar?: string;
  project: string;
  date?: string;
  meta?: string;
}

interface FreelancerHistory {
  projectName: string;
  scope?: string;
  rating?: number;
  hourWork?: number;
  startDate?: string;
  endDate?: string;
  clientName?: string;
  note?: string;
}

/**
 * Đánh giá nhận được, dùng lại API công khai sẵn có:
 * - Freelancer: GET /v1/jobs/freelancer-job/details/{freelancerId} (lịch sử việc đã làm kèm điểm, nhận xét)
 * - Client: GET /v1/clients/{clientId}/detail (trường reviews)
 * Không có API trả lời/ẩn đánh giá nên trang chỉ để đọc.
 */
const Reviews = () => {
  const { t } = useLanguage();
  const { userInfo, session } = useAuth();
  const role = session.role;
  const freelancerId = userInfo?.freelancerId;
  const clientId = userInfo?.clientId;

  const [block, reload] = useBlock(
    useCallback(async (): Promise<ReviewItem[]> => {
      if (role === "FREELANCER" && freelancerId) {
        const res = (await api.get(`/v1/jobs/freelancer-job/details/${freelancerId}`)) as { data?: FreelancerHistory[] };
        return (Array.isArray(res.data) ? res.data : [])
          .filter((item) => Boolean(item.rating) || Boolean(item.note))
          .map((item, index) => ({
            key: `f-${index}`,
            rating: item.rating ?? 0,
            note: item.note,
            reviewer: item.clientName,
            project: item.projectName,
            date: item.endDate || item.startDate,
            meta: item.hourWork ? t("fDetail.hoursWorked").replace("{count}", String(item.hourWork)) : item.scope,
          }));
      }
      if (role === "CLIENT" && clientId) {
        const res = await clientsService.getClientDetail(clientId);
        return (res.data?.reviews ?? []).map((review) => ({
          key: `c-${review.id}`,
          rating: review.rating ?? 0,
          note: review.note,
          reviewer: review.reviewerName,
          avatar: review.freelancerAvatar,
          project: review.projectTitle,
          date: review.projectStartDate,
        }));
      }
      return [];
    }, [role, freelancerId, clientId, t]),
  );

  const items = block.data ?? [];
  const rated = items.filter((item) => item.rating > 0);
  // Tab lọc theo số sao kiểu Freeio dashboard-reviews; chỉ lọc trên danh sách đã tải, không gọi thêm API
  const [filter, setFilter] = useState<"all" | "5" | "4" | "low">("all");
  const inFilter = (rating: number) =>
    filter === "all" ? true : filter === "low" ? rating > 0 && Math.round(rating) <= 3 : Math.round(rating) === Number(filter);
  const tabs = [
    { key: "all" as const, label: t("common.all") },
    { key: "5" as const, label: t("reviews.stars").replace("{n}", "5") },
    { key: "4" as const, label: t("reviews.stars").replace("{n}", "4") },
    { key: "low" as const, label: t("reviews.filterLow") },
  ].map((tab) => ({ ...tab, count: tab.key === "all" ? items.length : items.filter((item) => {
    const rating = item.rating;
    return tab.key === "low" ? rating > 0 && Math.round(rating) <= 3 : Math.round(rating) === Number(tab.key);
  }).length }));
  // ?project=<tên dự án>: mở từ trang dự án, chỉ hiện đánh giá của dự án đó
  const [params, setParams] = useSearchParams();
  const projectParam = (params.get("project") ?? "").trim();
  const norm = (value?: string) => (value ?? "").normalize("NFC").trim().toLowerCase();
  const inProject = (item: ReviewItem) => !projectParam || norm(item.project) === norm(projectParam);
  const clearProject = () => {
    const next = new URLSearchParams(params);
    next.delete("project");
    setParams(next, { replace: true });
  };
  const shown = items.filter((item) => inFilter(item.rating) && inProject(item));
  // Mở từ trang dự án: cuộn tới danh sách để thấy ngay đánh giá của dự án đó (màn hẹp danh sách nằm dưới thẻ điểm)
  const listRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (projectParam && block.state === "ready") listRef.current?.scrollIntoView({ block: "start" });
  }, [projectParam, block.state]);
  const average = rated.length ? rated.reduce((sum, item) => sum + item.rating, 0) / rated.length : 0;
  const publicPage = role === "FREELANCER" ? `/freelancers/${freelancerId}` : `/companies/${clientId}`;

  return (
    <div className="container space-y-6 py-6 lg:py-8">
      <WorkspaceHeader
        title={t("nav.reviews")}
        lead={t(role === "CLIENT" ? "ws.lead.reviewsClient" : "ws.lead.reviewsFreelancer")}
        actions={
          (freelancerId || clientId) && (
            <Button asChild variant="outline">
              <Link to={publicPage}>{t("reviews.publicProfile")}</Link>
            </Button>
          )
        }
      />

      {block.state === "loading" ? (
        <div aria-busy="true" className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <div className="skeleton h-64 rounded-2xl" />
          <div className="space-y-4">
            {[0, 1, 2].map((row) => (
              <div key={row} className="skeleton h-32 rounded-2xl" />
            ))}
          </div>
        </div>
      ) : block.state === "error" ? (
        <ErrorState onRetry={reload} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<IconReview size={24} className="h-6 w-6" />}
          title={t(role === "CLIENT" ? "clientDetail.noReviews" : "fDetail.noReviews")}
          className="rounded-2xl border border-border bg-card py-14 shadow-card"
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
          <section aria-label={t("reviews.average")} className="rounded-2xl border border-border bg-card p-6 shadow-card lg:sticky lg:top-24">
            <p className="text-caption text-muted-foreground">{t("reviews.average")}</p>
            <p className="mt-1 font-display text-5xl font-extrabold tabular-nums">{average ? average.toFixed(1) : "–"}</p>
            <RatingStars rating={average} showValue={false} size="md" className="mt-2" />
            <p className="mt-1 text-sm text-muted-foreground">{t("reviews.total").replace("{count}", String(items.length))}</p>
            <ul className="mt-5 space-y-2 border-t border-border pt-5">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = rated.filter((item) => Math.round(item.rating) === star).length;
                const share = rated.length ? (count / rated.length) * 100 : 0;
                return (
                  <li key={star} className="flex items-center gap-3 text-sm">
                    <span className="w-12 shrink-0 tabular-nums text-muted-foreground">{t("reviews.stars").replace("{n}", String(star))}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-warning" style={{ width: `${share}%` }} />
                    </span>
                    <span className="w-6 shrink-0 text-right tabular-nums">{count}</span>
                  </li>
                );
              })}
            </ul>
          </section>

          <section ref={listRef} className="min-w-0 scroll-mt-24 rounded-2xl border border-border bg-card shadow-xs">
            <div role="tablist" aria-label={t("nav.reviews")} className="flex gap-1 overflow-x-auto border-b border-border px-4 [scrollbar-width:none] sm:px-6">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.key}
                  onClick={() => setFilter(tab.key)}
                  className={cn(
                    "-mb-px inline-flex min-h-12 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-medium transition-colors",
                    filter === tab.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {tab.label}
                  <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">{tab.count}</span>
                </button>
              ))}
            </div>
            {projectParam && (
              <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-3 text-sm sm:px-6">
                <span className="inline-flex min-w-0 items-center rounded-full bg-primary-50 px-3 py-1 font-medium text-primary-text dark:bg-primary/15">
                  <span className="truncate">{t("reviews.projectFilter").replace("{name}", projectParam)}</span>
                </span>
                <button type="button" onClick={clearProject} className="inline-flex min-h-8 items-center gap-1 text-muted-foreground hover:text-foreground">
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  {t("reviews.clearFilter")}
                </button>
              </div>
            )}
            {shown.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-muted-foreground">
                {t(projectParam ? "reviews.noneForProject" : "reviews.noneInFilter")}
              </p>
            ) : (
              <ul role="tabpanel" className="divide-y divide-border px-4 sm:px-6">
                {shown.map((item, index) => (
                  <li key={item.key} className="stagger-item py-6" style={{ "--i": Math.min(index, 8) } as React.CSSProperties}>
                    <div className="flex items-start gap-4">
                      <CompanyLogo fit="cover" src={item.avatar} name={item.reviewer || item.project} className="h-12 w-12 shrink-0 rounded-full" />
                      <div className="min-w-0 flex-1">
                        <h2 className="break-words text-[15px] font-semibold">{item.reviewer || item.project}</h2>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                          {item.rating > 0 && (
                            <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                              <Star className="h-4 w-4 fill-brand-accent text-brand-accent" aria-hidden="true" />
                              {item.rating.toFixed(1)}
                            </span>
                          )}
                          {item.date && <span>{formatDate(item.date)}</span>}
                          {item.reviewer && item.project && <span className="font-medium text-secondary-600">{item.project}</span>}
                          {item.meta && <span>{item.meta}</span>}
                        </p>
                      </div>
                    </div>
                    {item.note && <p className="mt-4 max-w-[80ch] whitespace-pre-line break-words text-[15px] leading-7 text-foreground/90">{item.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

export default Reviews;
