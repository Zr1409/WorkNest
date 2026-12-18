import { CompanyLogo } from "@/components/common/CompanyLogo";
import { PersonalHeader } from "@/components/common/PersonalHeader";
import clientsService from "@/api/clientsService";
import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "@/api/axiosConfig";
import { workProjectService, type WorkProjectSummary } from "@/api/workProjectService";
import { Button } from "@/components/ui/button";
import { DashboardStats } from "@/components/common/DashboardStats";
import { DashboardSection } from "@/components/common/DashboardSection";
import { AgendaMini } from "@/components/common/AgendaMini";
import { useLanguage } from "@/contexts/LanguageContext";
import { getRows, useBlock } from "@/hooks/useBlock";
import { formatDate } from "@/lib/currency";
import { cn, formatRemainingTime } from "@/lib/utils";
import { STATUS_META } from "@/pages/projects/projectMeta";
import { IconApplicants, IconAppointment, IconBriefcase, IconDeadline } from "@/components/icons";
import { BarList, ChartCard, DonutChart, ProgressRing } from "@/components/common/DashboardCharts";

interface PostedJob {
  id: number;
  title: string;
  applicants?: number;
  status: string;
  endDate?: string;
  remainingTimeInHours: number;
  remainingTimeFormatted?: string;
}

interface Appointment {
  id: number;
  name: string;
  topic?: string;
  startTime: string;
  isCompleted?: boolean;
}

interface Package {
  packageTypeName?: string;
  numberPost: number;
  postsRemaining: number;
  endDate?: string;
}

function readClientId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.clientId;
  } catch {
    return undefined;
  }
}

const isLive = (job: PostedJob) => ["OPEN", "POSTED"].includes(job.status);
const isExpired = (job: PostedJob) => Boolean(job.endDate) && new Date(job.endDate as string).getTime() <= Date.now();

const ClientDashboard = () => {
  const navigate = useNavigate();
  const [clientId] = useState(readClientId);

  useEffect(() => {
    if (!clientId) navigate("/login", { replace: true });
  }, [clientId, navigate]);

  return clientId ? <Overview clientId={clientId} /> : null;
};

function Overview({ clientId }: { clientId: number }) {
  const { t, language } = useLanguage();
  const [identity] = useBlock(
    useCallback(async () => [(await clientsService.getClientDetail(clientId)).data], [clientId]),
  );
  const me = identity.data?.[0];
  const company = me?.companies?.[0];

  const [posts, retryPosts] = useBlock(
    useCallback(() => getRows<PostedJob>(`/v1/jobs/PostedJobs/${clientId}`), [clientId]),
  );
  const [appointments, retryAppointments] = useBlock(
    useCallback(async () => {
      const list = await getRows<Appointment>(`/v1/appointments/clients/${clientId}`);
      return list
        .filter((item) => !item.isCompleted && new Date(item.startTime).getTime() > Date.now())
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
    }, [clientId]),
  );
  const [projects, retryProjects] = useBlock(
    useCallback(async () => {
      const page = await workProjectService.list({
        status: ["NOT_STARTED", "IN_PROGRESS", "PENDING_ACCEPTANCE", "PAUSED"],
        keyword: "",
        page: 0,
        size: 4,
      });
      return page.items as WorkProjectSummary[];
    }, []),
  );
  const [plan, retryPlan] = useBlock(
    useCallback(async () => {
      const res = (await api.get(`/v1/clients/soldpackages/current/${clientId}`)) as { data?: Package | null };
      return res.data ? [res.data] : [];
    }, [clientId]),
  );

  const open = posts.data?.filter((job) => isLive(job) && !isExpired(job)) ?? [];
  // Tin có ứng viên lên đầu: đó là việc client cần xử lý
  const review = {
    ...posts,
    data: posts.data
      ?.filter((job) => isLive(job) && Number(job.applicants) > 0)
      .sort((a, b) => Number(b.applicants) - Number(a.applicants)),
  };
  const closing = {
    ...posts,
    data: open.filter((job) => job.remainingTimeInHours <= 24 * 7).sort((a, b) => a.remainingTimeInHours - b.remainingTimeInHours),
  };
  // Chia nhóm giống các tab của trang Tin đã đăng
  const groups = { open: 0, expired: 0, draft: 0, closed: 0 };
  posts.data?.forEach((job) => {
    if (job.status === "DRAFT") groups.draft += 1;
    else if (!isLive(job)) groups.closed += 1;
    else if (isExpired(job)) groups.expired += 1;
    else groups.open += 1;
  });
  const reviewList = review.data ?? [];
  const fullName = [me?.lastName, me?.firstName].filter(Boolean).join(" ");

  return (
    <div className="bg-background">
      <PersonalHeader
        name={me?.firstName ? t("dashboard.hello").replace("{name}", me.firstName) : fullName}
        detail={[me?.firstName ? fullName : null, me?.title, company?.companyName].filter(Boolean).join(" · ")}
        avatar={me?.image}
        actions={
          <>
            <Button asChild>
              <Link to="/client/post-job">{t("nav.postJob")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/freelancers">{t("home.suitable.viewAll")}</Link>
            </Button>
          </>
        }
      />

      <div className="container pt-6">
        <DashboardStats
          items={[
            { label: t("workspace.openPosts"), to: "/client/posted-jobs", state: posts.state, value: open.length, icon: IconBriefcase },
            {
              label: t("workspace.applicants"),
              to: "/client/posted-jobs",
              state: posts.state,
              value: open.reduce((sum, job) => sum + Number(job.applicants ?? 0), 0),
              icon: IconApplicants,
            },
            { label: t("workspace.closing"), to: "/client/posted-jobs", state: posts.state, value: closing.data.length, icon: IconDeadline },
            {
              label: t("workspace.upcoming"),
              to: "/client/appointment",
              state: appointments.state,
              value: appointments.data?.length,
              icon: IconAppointment,
            },
          ]}
        />

        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <ChartCard
            title={t("dash.chart.applicantsByPost")}
            action={
              <Link to="/client/posted-jobs" className="text-sm font-semibold text-primary-text hover:underline">
                {t("common.viewAll")}
              </Link>
            }
            loading={posts.state === "loading"}
            error={posts.state === "error"}
            onRetry={retryPosts}
            empty={!reviewList.length}
          >
            <BarList
              items={reviewList.slice(0, 6).map((job) => ({
                key: job.id,
                label: job.title,
                value: Number(job.applicants),
                to: `/client/applicants/${job.id}`,
                valueLabel: t("postedJobs.applicantsCount").replace("{count}", String(job.applicants)),
              }))}
            />
          </ChartCard>
          <ChartCard
            title={t("dash.chart.postStatus")}
            loading={posts.state === "loading"}
            error={posts.state === "error"}
            onRetry={retryPosts}
            empty={!posts.data?.length}
          >
            <DonutChart
              slices={[
                { key: "open", label: t("postedJobs.st.OPEN"), value: groups.open, tone: "primary" },
                { key: "expired", label: t("posts.expired"), value: groups.expired, tone: "roof" },
                { key: "draft", label: t("postedJobs.st.DRAFT"), value: groups.draft, tone: "muted" },
                { key: "closed", label: t("postedJobs.statClosed"), value: groups.closed, tone: "danger" },
              ]}
            />
          </ChartCard>
        </div>
      </div>

      <div className="container grid grid-cols-[minmax(0,1fr)] gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-10">

          <DashboardSection
            title={t("dashboard.projects")}
            to="/projects"
            block={projects}
            retry={retryProjects}
            empty={t("clientDash.noProjects")}
          >
            {(list) => (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {list.map((project) => (
                  <li key={project.id}>
                    <Link
                      to={`/projects/${project.id}`}
                      className="flex flex-col gap-1 px-4 py-3.5 hover:bg-accent/40 sm:flex-row sm:justify-between sm:gap-6 sm:px-5"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <CompanyLogo src={project.freelancer.avatar} name={project.freelancer.name ?? undefined} fit="cover" size="sm" className="rounded-full" />
                        <span className="min-w-0">
                          <span className="block font-medium">{project.title}</span>
                          {project.freelancer.name && (
                            <span className="block text-[13px] text-muted-foreground">{project.freelancer.name}</span>
                          )}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-3">
                        <span className={cn("text-[13px]", project.overdue ? "text-destructive" : "text-muted-foreground")}>
                          {STATUS_META[project.status].label}
                        </span>
                        <ProgressRing value={project.progressPercent} label={project.title} tone={project.overdue ? "danger" : "primary"} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </DashboardSection>

          <DashboardSection
            title={t("clientDash.closing")}
            block={closing}
            retry={retryPosts}
            empty={t("clientDash.noClosing")}
          >
            {(list) => (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {list.slice(0, 5).map((job) => (
                  <li key={job.id}>
                    <Link
                      to={`/client/post-job?id=${job.id}`}
                      className="flex flex-col gap-1 px-4 py-3.5 hover:bg-accent/40 sm:flex-row sm:justify-between sm:gap-6 sm:px-5"
                    >
                      <span className="min-w-0 font-medium">{job.title}</span>
                      <span className="shrink-0 text-[13px] tabular-nums text-warning-700 dark:text-warning">
                        {t("jobs.timeLeft").replace("{time}", formatRemainingTime(job.remainingTimeFormatted, language))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </DashboardSection>
        </div>

        <aside className="min-w-0 space-y-5">
          <DashboardSection title={t("clientDash.plan")} block={plan} retry={retryPlan} empty={t("clientDash.noPlan")} card>
            {([current]) => {
              const total = Math.max(0, Number(current.numberPost) || 0);
              const used = Math.min(total, Math.max(0, total - (Number(current.postsRemaining) || 0)));
              return (
                <div className="text-sm">
                  <p className="text-base font-semibold">{current.packageTypeName}</p>
                  <p className="mt-1 tabular-nums">
                    {t("clientDash.postsLeft")
                      .replace("{n}", String(current.postsRemaining))
                      .replace("{total}", String(current.numberPost))}
                  </p>
                  {total > 0 && (
                    <div
                      className="mt-3 h-2 overflow-hidden rounded-full bg-muted"
                      role="progressbar"
                      aria-label={t("clientDash.postsUsed").replace("{used}", String(used)).replace("{total}", String(total))}
                      aria-valuenow={used}
                      aria-valuemin={0}
                      aria-valuemax={total}
                    >
                      <div className="bar-grow h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${(used / total) * 100}%` }} />
                    </div>
                  )}
                  {current.endDate && (
                    <p className="mt-2 text-muted-foreground">
                      {t("clientDash.until").replace("{date}", formatDate(current.endDate))}
                    </p>
                  )}
                  <p className="mt-4 flex gap-4 border-t border-border pt-3">
                    <Link to="/pricing" className="font-semibold text-primary-text hover:underline">
                      {t("pricing")}
                    </Link>
                    <Link to="/client/orders" className="font-semibold text-primary-text hover:underline">
                      {t("orders.title")}
                    </Link>
                  </p>
                </div>
              );
            }}
          </DashboardSection>
          {plan.state === "ready" && !plan.data?.length && (
            <p className="!mt-3 flex gap-4 text-sm">
              <Link to="/pricing" className="text-primary-text hover:underline">
                {t("pricing")}
              </Link>
              <Link to="/client/orders" className="text-primary-text hover:underline">
                {t("orders.title")}
              </Link>
            </p>
          )}

          <DashboardSection
            title={t("dashboard.appointments")}
            to="/client/appointment"
            block={appointments}
            retry={retryAppointments}
            empty={t("dashboard.noAppointments")}
            card
          >
            {(list) => (
              <AgendaMini items={list.slice(0, 4).map((item) => ({ id: item.id, startTime: item.startTime, title: item.topic, person: item.name }))} />
            )}
          </DashboardSection>
        </aside>
      </div>
    </div>
  );
}

export default ClientDashboard;
