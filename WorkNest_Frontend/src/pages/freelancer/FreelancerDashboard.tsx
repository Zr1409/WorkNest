import { useNotifications } from "@/hooks/useNotifications";
import { notificationTarget } from "@/lib/notificationTarget";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { PersonalHeader } from "@/components/common/PersonalHeader";
import { useCompanyLogos } from "@/hooks/useCompanyLogos";
import { useCallback, useEffect, useState } from "react";
import { getRows as rows, useBlock } from "@/hooks/useBlock";
import { Link, useNavigate } from "react-router-dom";
import api from "@/api/axiosConfig";
import { workProjectService, type WorkProjectSummary } from "@/api/workProjectService";
import { Button } from "@/components/ui/button";
import { DashboardSection as Section } from "@/components/common/DashboardSection";
import { JobCard } from "@/components/common/JobCard";
import { DashboardStats } from "@/components/common/DashboardStats";
import { ProfileCompletion } from "@/components/common/ProfileCompletion";
import { AgendaMini } from "@/components/common/AgendaMini";
import { useLanguage } from "@/contexts/LanguageContext";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import { formatDate, formatDateTime } from "@/lib/currency";
import type { JobListItem } from "@/lib/jobSearch";
import { cn, formatRemainingTime } from "@/lib/utils";
import { STATUS_META } from "@/pages/projects/projectMeta";
import { IconApplications, IconAppointment, IconDeadline, IconNotification } from "@/components/icons";
import { ChartCard, DonutChart, ProgressRing } from "@/components/common/DashboardCharts";

interface Application {
  id: number;
  freelancerJobId: number;
  jobTitle: string;
  clientId?: number;
  companyName?: string;
  status: string;
  applyDate?: string;
}

interface Appointment {
  id: number;
  name: string;
  topic?: string;
  jobTitle?: string;
  startTime: string;
  isCompleted?: boolean;
}

interface Profile {
  name?: string;
  avatar?: string;
  categoryName?: string;
  description?: string;
  hourlyRate?: number;
  skills?: string[];
}

function readUser(): { freelancerId?: number; userId?: number } {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}") ?? {};
  } catch {
    return {};
  }
}

const FreelancerDashboard = () => {
  const navigate = useNavigate();
  const [user] = useState(readUser);

  useEffect(() => {
    if (!user.freelancerId) navigate("/login", { replace: true });
  }, [navigate, user.freelancerId]);

  return user.freelancerId ? <Overview freelancerId={user.freelancerId} /> : null;
};

function Overview({ freelancerId }: { freelancerId: number; userId?: number }) {
  const { t, language } = useLanguage();
  const { saved, toggle } = useSavedJobs();
  const companyLogos = useCompanyLogos();

  const [profile] = useBlock(
    useCallback(async () => {
      const res = (await api.get(`/v1/freelancers/${freelancerId}`)) as { data?: Profile };
      return res.data ?? {};
    }, [freelancerId]),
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
  const [applications, retryApplications] = useBlock(
    useCallback(async () => {
      const list = await rows<Application>(`/v1/jobs/ApplyJobs/${freelancerId}`);
      return [...list].sort((a, b) => new Date(b.applyDate || 0).getTime() - new Date(a.applyDate || 0).getTime());
    }, [freelancerId]),
  );
  const [appointments, retryAppointments] = useBlock(
    useCallback(async () => {
      const list = await rows<Appointment>(`/v1/appointments/freelancers/${freelancerId}`);
      return list
        .filter((item) => !item.isCompleted && new Date(item.startTime).getTime() > Date.now())
        .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
    }, [freelancerId]),
  );
  const { notices, retry: retryNotices, markAsRead } = useNotifications();
  const [matches, retryMatches] = useBlock(
    useCallback(async () => {
      const list = await rows<JobListItem>(`/v1/jobs/recommended/${freelancerId}`);
      return list.filter((job) => (job.remainingTimeInHours ?? 1) > 0);
    }, [freelancerId]),
  );

  const me = profile.data;
  const checklist = me
    ? [
        { label: t("settings.f.avatar"), done: Boolean(me.avatar) },
        { label: t("settings.f.field"), done: Boolean(me.categoryName) },
        { label: t("settings.f.intro"), done: Boolean(me.description) },
        { label: t("settings.f.rate"), done: Number(me.hourlyRate) > 0 },
        { label: t("settings.f.skills"), done: Boolean(me.skills?.length) },
      ]
    : [];

  const pending = applications.data?.filter((item) => item.status.toLowerCase() === "applied").length;
  const unread = notices.data?.filter((item) => item.read === false).length;

  const byStatus = { applied: 0, processing: 0, approved: 0, rejected: 0 };
  applications.data?.forEach((item) => {
    const key = item.status.toLowerCase();
    if (key === "applied" || key === "approved" || key === "rejected") byStatus[key] += 1;
    else byStatus.processing += 1;
  });
  const firstName = me?.name?.trim().split(/\s+/).pop();

  const statusText = (status: string) => {
    const key = status.toLowerCase();
    if (key === "applied") return t("applied.submitted");
    if (key === "approved") return t("applied.approved");
    if (key === "rejected") return t("applied.rejected");
    return t("applied.processing");
  };

  return (
    <div className="bg-background">
      <PersonalHeader
        name={firstName ? t("dashboard.hello").replace("{name}", firstName) : me?.name}
        detail={[firstName ? me?.name : null, me?.categoryName].filter(Boolean).join(" · ")}
        avatar={me?.avatar}
        actions={
          <>
            <Button asChild>
              <Link to="/jobs">{t("home.cta.findJobs")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/messaging">{t("dashboard.messages")}</Link>
            </Button>
          </>
        }
      />

      <div className="container pt-6">
        <DashboardStats
          items={[
            { label: t("workspace.applications"), to: "/applications", state: applications.state, value: applications.data?.length, icon: IconApplications },
            { label: t("workspace.pending"), to: "/applications", state: applications.state, value: pending, icon: IconDeadline },
            {
              label: t("workspace.upcoming"),
              to: "/freelancer/appointment",
              state: appointments.state,
              value: appointments.data?.length,
              icon: IconAppointment,
            },
            { label: t("workspace.unread"), to: "/notifications", state: notices.state, value: unread, icon: IconNotification },
          ]}
        />

        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <ChartCard
            title={t("dash.chart.applicationStatus")}
            action={
              <Link to="/applications" className="text-sm font-semibold text-primary-text hover:underline">
                {t("common.viewAll")}
              </Link>
            }
            loading={applications.state === "loading"}
            error={applications.state === "error"}
            onRetry={retryApplications}
            empty={!applications.data?.length}
          >
            <DonutChart
              slices={[
                { key: "applied", label: t("applied.submitted"), value: byStatus.applied, tone: "info" },
                { key: "processing", label: t("applied.processing"), value: byStatus.processing, tone: "roof" },
                { key: "approved", label: t("applied.approved"), value: byStatus.approved, tone: "nest" },
                { key: "rejected", label: t("applied.rejected"), value: byStatus.rejected, tone: "danger" },
              ]}
            />
          </ChartCard>
          <ChartCard
            title={t("dash.chart.projectProgress")}
            action={
              <Link to="/projects" className="text-sm font-semibold text-primary-text hover:underline">
                {t("common.viewAll")}
              </Link>
            }
            loading={projects.state === "loading"}
            error={projects.state === "error"}
            onRetry={retryProjects}
            empty={!projects.data?.length}
          >
            <ul className="divide-y divide-border">
              {projects.data?.map((project) => (
                <li key={project.id}>
                  <Link to={`/projects/${project.id}`} className="group flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                    <ProgressRing
                      value={project.progressPercent}
                      size={48}
                      label={project.title}
                      tone={project.overdue ? "danger" : "primary"}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold group-hover:text-primary-text">{project.title}</span>
                      <span className={cn("block text-[13px]", project.overdue ? "text-destructive" : "text-muted-foreground")}>
                        {STATUS_META[project.status].label}
                        {project.plannedEndDate && `, ${formatDate(project.plannedEndDate)}`}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </ChartCard>
        </div>
      </div>

      <div className="container grid grid-cols-[minmax(0,1fr)] gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-10">

          <Section
            title={t("dashboard.applications")}
            to="/applications"
            block={applications}
            retry={retryApplications}
            empty={t("applied.emptyNone")}
          >
            {(list) => (
              <ul className="divide-y divide-border rounded-2xl border border-border bg-card">
                {list.slice(0, 5).map((item) => (
                  <li key={item.freelancerJobId}>
                    <Link
                      to={`/jobs/${item.id}`}
                      className="flex flex-col gap-1 px-4 py-3.5 hover:bg-accent/40 sm:flex-row sm:justify-between sm:gap-6 sm:px-5"
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <CompanyLogo src={item.clientId ? companyLogos.get(item.clientId) : undefined} name={item.companyName} size="sm" className="bg-card" />
                        <span className="min-w-0">
                          <span className="block font-medium">{item.jobTitle}</span>
                          {item.companyName && <span className="block text-[13px] text-muted-foreground">{item.companyName}</span>}
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] sm:text-right">
                        <span
                          className={cn(
                            "block font-medium",
                            item.status.toLowerCase() === "approved" && "text-success",
                            item.status.toLowerCase() === "rejected" && "text-destructive",
                          )}
                        >
                          {statusText(item.status)}
                        </span>
                        {item.applyDate && <span className="block text-muted-foreground">{formatDate(item.applyDate)}</span>}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            title={t("dashboard.matches")}
            to="/jobs"
            block={matches}
            retry={retryMatches}
            empty={t("dashboard.noMatches")}
          >
            {(list) => (
              <div className="divide-y divide-border rounded-2xl border border-border bg-card">
                {list.slice(0, 4).map((job) => (
                  <JobCard
                    key={job.id}
                    id={job.id}
                    title={job.title}
                    companyName={job.companyName}
                    companyLogo={job.companyImage}
                    location={job.companyAddress}
                    skills={job.skillName}
                    minBudget={job.fromPrice}
                    maxBudget={job.toPrice}
                    deadline={
                      job.remainingTimeFormatted
                        ? t("jobs.timeLeft").replace("{time}", formatRemainingTime(job.remainingTimeFormatted, language))
                        : undefined
                    }
                    isSaved={saved.has(Number(job.id))}
                    onToggleSave={toggle}
                  />
                ))}
              </div>
            )}
          </Section>
        </div>

        <aside className="min-w-0 space-y-5">
          <ProfileCompletion items={checklist} to="/settingsfreelancer" />

          <Section
            title={t("dashboard.appointments")}
            to="/freelancer/appointment"
            block={appointments}
            retry={retryAppointments}
            empty={t("dashboard.noAppointments")}
            card
          >
            {(list) => (
              <AgendaMini items={list.slice(0, 4).map((item) => ({ id: item.id, startTime: item.startTime, title: item.topic || item.jobTitle, person: item.name }))} />
            )}
          </Section>

          <Section title={t("nav.notifications")} to="/notifications" block={notices} retry={retryNotices} empty={t("dashboard.noNotices")} card>
            {(list) => (
              <ul className="divide-y divide-border">
                {list.slice(0, 5).map((item) => {
                  const body = (
                    <>
                      <span className={cn("block", item.read === false && "font-semibold")}>{item.message || item.title}</span>
                      {(item.createdAt || item.time) && (
                        <span className="block text-[13px] text-muted-foreground">
                          {formatDateTime(item.createdAt || item.time, item.time)}
                        </span>
                      )}
                    </>
                  );
                  // Thông báo cũ lưu đường dẫn không có "/" ở đầu. Không mở địa chỉ ngoài.
                  const internal = item.url && !/^[a-z][\w+.-]*:|^\/\/|\\/i.test(item.url);
                  return (
                    <li key={item.id} className="flex gap-3 py-3 text-sm first:pt-0 last:pb-0">
                      <span
                        className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", item.read === false ? "bg-primary" : "bg-border")}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                      {internal ? (
                        <Link onClick={() => { if (!item.read) void markAsRead(item.id); }} to={notificationTarget(item.url) ?? "/notifications"} className="hover:text-primary-text">
                          {body}
                        </Link>
                      ) : (
                        body
                      )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Section>
        </aside>
      </div>
    </div>
  );
}

export default FreelancerDashboard;
