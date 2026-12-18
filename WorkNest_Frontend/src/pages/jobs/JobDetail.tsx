import { Link, useNavigate, useParams } from "react-router-dom";
import { useState, useEffect, useCallback } from "react";
import type { ComponentType, CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { DemoNotice } from "@/components/common/DemoNotice";
import { useEmployerDirectory } from "@/hooks/useEmployerDirectory";
import { ErrorState } from "@/components/common/ErrorState";
import { JobCard } from "@/components/common/JobCard";
import { Loader2, Plus, Share2 } from "lucide-react";
import {
  IconApplicants,
  IconCalendarDeadline,
  IconCalendarPosted,
  IconCv,
  IconDuration,
  IconEye,
  IconLevel,
  IconLocation,
  IconRemote,
  IconReport,
  IconSaved,
  type WnIconProps,
} from "@/components/icons";
import { Photo } from "@/components/common/Photo";
import { photoForCategory } from "@/config/assets";
import api from "@/api/axiosConfig";
import cvService, { CV } from "@/api/cvService";
import { notification } from "antd";
import { formatRemainingTime } from "@/lib/utils";
import { formatDate, formatPriceRange } from "@/lib/currency";
import { rememberReturnTo } from "@/lib/returnTo";
import ReportDialog from "@/components/report/ReportDialog";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import SEO from "@/components/SEO";
import { useLanguage } from "@/contexts/LanguageContext";
import { JobDetailSections, JobOverviewRows, useJobLabels, type JobDetailExtraFields } from "./JobDetailExtras";
import freelancerService from "@/api/freelancerService";
import { cn } from "@/lib/utils";
import { getApiErrorMessage } from "@/lib/apiError";

// Backend trả tên hiển thị tiếng Việt, một số API trả tên enum
const CLOSED_STATUSES = ["Đóng", "Bị cấm", "Bản nháp", "CLOSED", "BANNED", "DRAFT"];

interface JobDetailResponse extends JobDetailExtraFields {
  id: number;
  title: string;
  companyName?: string;
  companyImage?: string;
  companyAddress?: string;
  clientId: number;
  firstName: string;
  lastName: string;
  location?: string;
  type: string;
  fromPrice: number;
  toPrice: number;
  hourWork: number;
  description: string;
  skillNames: string[];
  experience?: string;
  deadline?: string;
  totalApplicants?: number;
  totalViews: number;
  duration?: number;
  scope?: string;
  jobOpportunity?: boolean;
  status?: string;
  createdAt: string;
  createdTimeFormatted: string;
  endDate: string;
  remainingTimeInHours: number;
  remainingTimeFormatted: string;
}

interface JobFreelancerInfo {
  id: number;
  status: string;
  jobId: number;
  freelancerId: number;
  saved: boolean;
}

interface Job {
  id: number;
  title: string;
  companyName: string;
  companyImage?: string;
  companyAddress?: string;
  hourWork: number;
  fromPrice: number;
  toPrice: number;
  description: string;
  skillName: string[];
  categoryName: string;
  remainingTimeInHours?: number;
  applied?: boolean;
  seen?: boolean;
  remainingTimeFormatted?: string;
  createdTimeFormatted?: string;
}

interface UserInfo {
  role?: string;
  userId?: number;
  clientId?: number;
  freelancerId?: number;
}

const JobDetail = () => {
  const { t } = useLanguage();
  const { id } = useParams<{ id: string }>();
  const [job, setJob] = useState<JobDetailResponse | null>(null);
  const [isClient, setClient] = useState<number | null>(null);
  const [jobFreelancerInfo, setJobFreelancerInfo] = useState<JobFreelancerInfo | null>(null);
  const [cvs, setCVs] = useState<CV[]>([]);
  const [cvPreviews, setCvPreviews] = useState<{ [key: number]: string }>({});
  const [isApplyDialogOpen, setIsApplyDialogOpen] = useState(false);
  const [selectedCvId, setSelectedCvId] = useState<number | null>(null);
  // Câu trả lời câu hỏi sàng lọc: questionId -> nội dung
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [applying, setApplying] = useState(false);
  const [uploading, setUploading] = useState(false);
  const navigate = useNavigate();
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  // Đổi ngôn ngữ -> tải lại dữ liệu đã dịch
  const { language } = useLanguage();
  const directory = useEmployerDirectory();
  const labels = useJobLabels();
  const [allJobs, setAllJobs] = useState<Job[]>([]);
  const [loadFailed, setLoadFailed] = useState(false);
  const [profileIncomplete, setProfileIncomplete] = useState(false);

  useEffect(() => {
    window.scrollTo({
      top: 0,
      behavior: "instant",
    });
    setJob(null);
    setJobFreelancerInfo(null);
    setSelectedCvId(null);
    setAnswers({});
  }, [id]);

  useEffect(() => {
    const userInfoStr = localStorage.getItem("userInfo");
    if (userInfoStr) {
      try {
        const parsedUserInfo = JSON.parse(userInfoStr);
        setUserInfo(parsedUserInfo as UserInfo);
      } catch (error) {
        console.error("Error parsing user info:", error);
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .get("/v1/jobs?freelancerId=0")
      .then((res: { data?: Job[] }) => active && Array.isArray(res.data) && setAllJobs(res.data))
      .catch((error: unknown) => console.error("Error fetching related jobs:", error));
    return () => {
      active = false;
    };
  }, [language]);

  const freelancerId = JSON.parse(
    localStorage.getItem("userInfo") || "{}"
  ).freelancerId;

  const fetchJobDetail = useCallback(async () => {
    try {
      const response = await api.get(`/v1/jobs/detail-job/${id}`);
      setJob(response.data);
      setLoadFailed(!response.data);
    } catch (error) {
      console.error("Error fetching job details:", error);
      setLoadFailed(true);
    }
  }, [id]);

  useEffect(() => {
    fetchJobDetail();
  }, [fetchJobDetail, language]);

  useEffect(() => {
    const data = JSON.parse(localStorage.getItem("userInfo") || "{}");
    if (data.clientId) {
      setClient(data.clientId);
    } else {
      if (!data?.freelancerId) {
        // Khách / admin vẫn xem được tin (trang công khai, cần cho SEO); chỉ không ghi nhận lượt xem.
        // Ứng tuyển và lưu tin vẫn yêu cầu đăng nhập (handleApply / handleSaveJob).
        return;
      }

      const handleViewJob = async () => {
        try {
          const response = await api.post("/v1/jobs/view", {
            freelancerId: data?.freelancerId,
            jobId: Number(id),
          });

          setJobFreelancerInfo(response?.data || null);
          await fetchJobDetail();
        } catch (err) {
          console.error("Error viewing job:", err);
        }
      };

      handleViewJob();
    }
  }, [fetchJobDetail, id]);

  const fetchCVs = async () => {
    try {
      const response = await cvService.getCVsByFreelancerId(freelancerId);
      if (response.data) {
        setCVs(response.data);

        const previewsObj: { [key: number]: string } = {};
        for (const cv of response.data) {
          try {
            const previewUrl = await cvService.previewCV(cv.url);
            previewsObj[cv.id] = previewUrl;
          } catch (error) {
            console.error(`Error creating preview for CV ${cv.id}:`, error);
          }
        }
        setCvPreviews(previewsObj);
      }
    } catch (error) {
      console.error("Error loading CV list:", error);
      notification.error({
        message: t("common.error"),
        description: t("jobDetail.cvLoadError"),
      });
    }
  };

  const handleOpenApplyDialog = () => {
    // Khách xem tin công khai: muốn ứng tuyển thì đăng nhập trước
    if (!JSON.parse(localStorage.getItem("userInfo") || "{}")?.freelancerId) {
      rememberReturnTo();
      navigate("/login");
      return;
    }
    fetchCVs();
    freelancerService
      .getFreelancerById(Number(freelancerId))
      .then((res) => setProfileIncomplete(!res.data?.categoryName))
      .catch((error: unknown) => console.error("Error checking profile:", error));
    setIsApplyDialogOpen(true);
  };

  const handleUploadCV = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      notification.error({
        message: t("jobDetail.formatError"),
        description: t("jobDetail.pdfOnly"),
      });
      return;
    }

    try {
      setUploading(true);
      await cvService.uploadCV(file, freelancerId);
      notification.success({
        message: t("common.success"),
        description: t("jobDetail.cvUploaded"),
      });
      await fetchCVs();
    } catch (error) {
      console.error("Error uploading CV:", error);
      notification.error({
        message: t("jobDetail.uploadError"),
        description: t("jobDetail.cvUploadFailed"),
      });
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  };

  const questions = job?.screeningQuestions ?? [];
  const missingRequired = questions.filter((q) => q.required && !answers[q.id]?.trim());

  const handleApplyJob = async () => {
    if (!selectedCvId) {
      notification.error({
        message: t("common.notice"),
        description: t("jobDetail.selectCv"),
      });
      return;
    }
    if (missingRequired.length > 0) {
      notification.error({
        message: t("common.notice"),
        description: t("jobDetail.answerQuestion").replace("{question}", missingRequired[0].question),
      });
      return;
    }

    setApplying(true);
    try {
      const response = await api.post("/v1/jobs/apply", {
        jobId: Number(id),
        freelancerId: freelancerId,
        cvId: selectedCvId,
        answers: questions
          .filter((q) => answers[q.id]?.trim())
          .map((q) => ({ questionId: q.id, answer: answers[q.id].trim() })),
      });

      if (response.status !== 200) {
        notification.error({
          message: t("common.error"),
          description: response.data.message || t("jobDetail.invalidData"),
        });
        return;
      }

      notification.success({
        message: t("jobDetail.appliedTitle"),
        description: t("jobDetail.appliedDesc"),
      });

      setJobFreelancerInfo(response?.data || null);
      await fetchJobDetail();
      setIsApplyDialogOpen(false);
    } catch (error: unknown) {
      console.error("Error applying for job:", error);
      notification.error({
        message: t("jobDetail.applyError"),
        // Backend trả lý do cụ thể (vd. thiếu câu trả lời, CV không hợp lệ, việc đã đóng)
        description: getApiErrorMessage(error) || t("jobDetail.applyFailed"),
      });
    } finally {
      setApplying(false);
    }
  };

  const handleSaveJob = async () => {
    const data = JSON.parse(localStorage.getItem("userInfo") || "{}");

    if (!data?.freelancerId) {
      rememberReturnTo();
      navigate("/login");
      return;
    }
    try {
      const response = await api.post("/v1/jobs/save", {
        freelancerId: data?.freelancerId,
        jobId: Number(id),
      });
      notification.success({
        message: t("jobDetail.savedTitle"),
        description: t("jobDetail.savedDesc"),
      });
      setJobFreelancerInfo(response?.data || null);
    } catch (err: unknown) {
      notification.error({
        message: t("common.error"),
        description: getApiErrorMessage(err) || t("jobDetail.saveFailed"),
      });
    }
  };

  const handleUnSaveJob = async () => {
    try {
      const response = await api.post("/v1/jobs/unsave", {
        freelancerId: jobFreelancerInfo?.freelancerId,
        jobId: Number(id),
      });
      notification.info({
        message: t("jobDetail.unsavedTitle"),
        description: t("jobDetail.unsavedDesc"),
      });
      setJobFreelancerInfo(response?.data || null);
    } catch (err: unknown) {
      notification.error({
        message: t("common.error"),
        description: getApiErrorMessage(err) || t("jobDetail.unsaveFailed"),
      });
    }
  };

  if (!job) {
    return loadFailed ? (
      <div className="container py-16">
        <SEO title={`${t("jobDetail.notAvailable")} | WorkNest`} description={t("seo.jobs.desc")} noindex />
        <ErrorState
          headingLevel="h1"
          title={t("jobDetail.notAvailable")}
          description={t("jobDetail.notAvailableDesc")}
          onRetry={fetchJobDetail}
        />
        <Link to="/jobs" className="mt-5 inline-block text-sm font-semibold text-primary-text hover:underline">
          {t("home.categories.viewAll")}
        </Link>
      </div>
    ) : (
      <div aria-busy="true" className="min-h-[80vh] animate-pulse">
        <div className="border-b border-border bg-card">
          <div className="container space-y-4 py-8">
            <div className="h-4 w-48 max-w-full rounded bg-muted" />
            <div className="h-9 w-2/3 rounded bg-muted" />
            <div className="h-4 w-1/3 rounded bg-muted" />
            <div className="h-12 w-full rounded bg-muted" />
          </div>
        </div>
        <div className="container space-y-3 py-8">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-4 w-full max-w-[72ch] rounded bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  const isExpired = job.remainingTimeInHours <= 0;
  const isAppliedOrCompleted = ["Applied", "Approved", "Rejected", "Cancelled"].includes(
    jobFreelancerInfo?.status ?? ""
  );

  // Dữ liệu có cấu trúc JobPosting cho Google: chỉ dùng trường có thật trong tin (không tự thêm lương/địa điểm).
  const hiringOrg = job.companyName || [job.lastName, job.firstName].filter(Boolean).join(" ");
  const jobPostingLd = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: job.description || job.title,
    identifier: { "@type": "PropertyValue", name: "WorkNest", value: job.code || String(job.id) },
    ...(job.createdAt ? { datePosted: new Date(job.createdAt).toISOString().slice(0, 10) } : {}),
    ...(job.endDate ? { validThrough: new Date(job.endDate).toISOString() } : {}),
    employmentType: "CONTRACTOR",
    ...(hiringOrg ? { hiringOrganization: { "@type": "Organization", name: hiringOrg } } : {}),
    ...(job.workMode === "REMOTE" || !job.workMode
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "Vietnam" } }
      : job.location
        ? { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", streetAddress: job.location, addressCountry: "VN" } } }
        : {}),
  };

  const isClosed = CLOSED_STATUSES.includes(job.status ?? "");
  const cannotApply = isExpired || isClosed || isAppliedOrCompleted;
  // Chỉ khách và freelancer có nghiệp vụ ứng tuyển
  const canApply = isClient == null && (!userInfo?.role || userInfo.role === "FREELANCER");

  const applyText = isClosed
    ? t("jobDetail.closed")
    : isExpired
      ? t("jobDetail.expired")
      : jobFreelancerInfo?.status === "Applied"
        ? t("jobDetail.applied")
        : jobFreelancerInfo?.status === "Approved"
          ? t("jobDetail.approved")
          : jobFreelancerInfo?.status === "Rejected"
            ? t("jobDetail.rejected")
            : jobFreelancerInfo?.status === "Cancelled"
              ? t("jobDetail.withdrawn")
              : t("jobDetail.applyNow");

  const relatedJobs = allJobs
    .filter((item) => item.id !== job.id && (item.remainingTimeInHours ?? 1) > 0)
    .map((item) => ({
      item,
      score:
        (item.categoryName === job.type ? 2 : 0) +
        (item.skillName ?? []).filter((skill) => job.skillNames?.includes(skill)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ item }) => item);
  const employerJobs = allJobs.filter(
    (item) => item.companyName && item.companyName === job.companyName && (item.remainingTimeInHours ?? 1) > 0,
  );
  const employerOpenJobs = employerJobs.length;
  const otherEmployerJobs = employerJobs.filter((item) => item.id !== job.id).slice(0, 3);
  const demo = directory.sampleCompany(job.companyImage);
  const brand = directory.brand(demo?.brandId);

  const budget = formatPriceRange(job.fromPrice, job.toPrice, { compact: true });
  const timeLeft = formatRemainingTime(job.remainingTimeFormatted, language) || t("common.unknown");
  // Thông số việc kiểu Freeio project-single: mỗi ô một icon, chỉ hiện trường có dữ liệu
  const headFacts: [ComponentType<WnIconProps>, string, string | null | undefined][] = [
    [IconLocation, labels.location, job.location || job.companyAddress],
    [IconRemote, labels.workMode, job.workMode ? labels[job.workMode] : null],
    [IconLevel, labels.level, job.experienceLevel ? labels[job.experienceLevel] : null],
    job.endDate
      ? [IconCalendarDeadline, t("jobDetail.applyBy"), formatDate(job.endDate)]
      : [IconCalendarDeadline, t("jobDetail.timeLeft"), timeLeft],
    [IconDuration, t("jobDetail.duration"), job.hourWork > 0 ? t("jobDetail.hours").replace("{count}", String(job.hourWork)) : null],
    [IconApplicants, t("jobDetail.applicants"), t("jobDetail.applicantsCount").replace("{count}", String(job.totalApplicants || 0))],
  ];

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: job.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        notification.success({ message: t("jobDetail.linkCopied") });
      }
    } catch (error) {
      // Người dùng đóng hộp chia sẻ thì không phải lỗi
      if ((error as Error).name !== "AbortError") notification.error({ message: t("jobDetail.shareFailed") });
    }
  };

  return (
    <div className={cn("bg-background", canApply && "pb-24 lg:pb-0")}>
      <SEO
        noindex={Boolean(demo)}
        title={`${job.title} | WorkNest`}
        description={job.description || t("seo.jobs.desc")}
        ogType="article"
        // Không gửi tin mẫu cho Google như tin tuyển thật
        jsonLd={demo ? undefined : jobPostingLd}
      />

      <header className="bg-card pb-2">
        <div className="container flex flex-wrap items-center justify-between gap-3 pt-4">
          <nav aria-label={t("jobs.breadcrumb")} className="min-w-0 flex-1 text-[13px] text-muted-foreground">
            <ol className="flex min-w-0 max-w-full gap-2">
              <li className="shrink-0">
                <Link to="/" className="hover:text-primary-text">{t("jobDetail.breadcrumbHome")}</Link>
              </li>
              <li aria-hidden="true">/</li>
              <li className="shrink-0">
                <Link to="/jobs" className="hover:text-primary-text">{t("jobDetail.breadcrumbJobs")}</Link>
              </li>
              <li aria-hidden="true" className="hidden sm:block">/</li>
              <li aria-current="page" className="hidden min-w-0 truncate text-foreground sm:block">{job.title}</li>
            </ol>
          </nav>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" size="sm" onClick={handleShare} className="gap-2">
              <Share2 className="h-4 w-4" aria-hidden="true" />
              {t("jobDetail.share")}
            </Button>
            {canApply && (
              <Button
                variant="ghost"
                size="sm"
                disabled={isExpired || isClosed}
                aria-pressed={Boolean(jobFreelancerInfo?.saved)}
                onClick={jobFreelancerInfo?.saved ? handleUnSaveJob : handleSaveJob}
                className={cn(
                  "gap-2",
                  jobFreelancerInfo?.saved &&
                    "border border-primary/30 bg-primary-50 font-semibold text-primary-text hover:bg-primary-100",
                )}
              >
                <IconSaved
                  size={18}
                  fill={jobFreelancerInfo?.saved ? "currentColor" : "none"}
                  className={cn(
                    "h-[18px] w-[18px]",
                    jobFreelancerInfo?.saved && "fill-primary text-primary",
                  )}
                  aria-hidden="true"
                />
                {jobFreelancerInfo?.saved ? t("jobDetail.saved") : t("jobDetail.save")}
              </Button>
            )}
          </div>
        </div>
        <div className="container pt-3">
          {/* Dải đầu trang kiểu Freeio: nền xanh nhạt, ảnh minh họa theo lĩnh vực bên phải (không phải ảnh của bên thuê) */}
          <div className="relative overflow-hidden rounded-2xl bg-primary-50 dark:bg-primary/10">
            <Photo
              name={photoForCategory(job.type) ?? "jobs"}
              sizes="(min-width: 1024px) 40vw, 100vw"
              priority
              className="absolute inset-y-0 right-0 hidden w-[40%] opacity-80 lg:block"
            />
            <div className="relative flex flex-col gap-4 px-5 py-8 sm:flex-row sm:px-8 lg:max-w-[62%] lg:py-11">
              <CompanyLogo src={job.companyImage} name={hiringOrg} size="lg" className="h-16 w-16 shrink-0 rounded-xl border border-border/80 bg-card shadow-2xs" />
              <div className="min-w-0">
                <h1 className="text-title">{job.title}</h1>
                <Link to={`/companies/${job.clientId}`} className="mt-1.5 inline-block font-medium text-primary-text hover:underline">
                  {hiringOrg}
                </Link>
                <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-foreground/80">
                  {(job.location || job.companyAddress) && (
                    <span className="inline-flex items-center gap-1.5">
                      <IconLocation size={16} className="h-4 w-4" aria-hidden="true" />
                      {job.location || job.companyAddress}
                    </span>
                  )}
                  {job.createdTimeFormatted && (
                    <span className="inline-flex items-center gap-1.5">
                      <IconCalendarPosted size={16} className="h-4 w-4" aria-hidden="true" />
                      {t("jobs.postedAgo").replace("{time}", job.createdTimeFormatted)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <IconEye size={16} className="h-4 w-4" aria-hidden="true" />
                    {t("jobDetail.viewsCount").replace("{count}", String(job.totalViews ?? 0))}
                  </span>
                  {job.type && <span className="rounded-full bg-card px-2.5 py-0.5 text-[13px] font-medium text-primary-text">{job.type}</span>}
                  {job.jobOpportunity && <span className="rounded-full bg-card px-2.5 py-0.5 text-[13px] font-medium text-nest-text">{t("jobDetail.longTerm")}</span>}
                </p>
                {demo && <DemoNotice brand={brand?.name} className="mt-3" />}
              </div>
            </div>
          </div>

          {/* Bản giao việc: các thông số quyết định có đọc tiếp hay không */}
          <dl className="mt-6 grid grid-cols-2 gap-x-4 gap-y-5 py-2 sm:grid-cols-3 lg:max-w-[calc(100%-360px)]">
            {headFacts
              .filter(([, , value]) => value)
              .map(([Icon, label, value], index) => (
                <div key={label} style={{ "--i": index } as CSSProperties} className="stagger-item flex min-w-0 items-center gap-3">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-50 text-foreground dark:bg-primary/15">
                    <Icon size={24} className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <dt className="text-[15px] font-semibold leading-5">{label.replace(/:$/, "")}</dt>
                    <dd className="break-words text-sm tabular-nums text-muted-foreground">{value}</dd>
                  </span>
                </div>
              ))}
          </dl>
        </div>
      </header>

      <div className="container grid grid-cols-[minmax(0,1fr)] gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-10">
        <article className="min-w-0 space-y-5">
          {(isExpired || isClosed) && (
            <p role="status" className="rounded-md bg-warning-50 px-4 py-3 text-sm font-medium text-warning-700">
              {t("jobDetail.notHiring")}
            </p>
          )}

          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="mb-3 text-[22px] font-bold leading-8">{t("jobDetail.descriptionTitle")}</h2>
            <p className="max-w-[72ch] whitespace-pre-line break-words text-base leading-[26px] text-foreground/90">
              {job.description}
            </p>
          </section>

          {job.skillNames?.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-6">
              <h2 className="mb-3 text-[22px] font-bold leading-8">{t("jobDetail.skillsTitle")}</h2>
              <ul className="flex flex-wrap gap-2">
                {job.skillNames.map((skill) => (
                  <li key={skill}>
                    <Link
                      to={`/jobs?skill=${encodeURIComponent(skill)}`}
                      className="inline-flex min-h-9 items-center rounded-full border border-primary/20 bg-primary-50 px-3.5 text-sm font-medium text-primary-text transition-colors hover:border-primary/50 hover:bg-primary/10 dark:bg-primary/15"
                    >
                      {skill}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <JobDetailSections job={job} />

          {isClient == null && (
            <div className="pt-1">
              <ReportDialog itemId={String(id)} itemType="job" itemTitle={job.title}>
                <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-destructive">
                  <IconReport size={16} className="h-4 w-4" aria-hidden="true" />
                  {t("jobDetail.report")}
                </Button>
              </ReportDialog>
            </div>
          )}
        </article>

        <aside className="relative z-10 min-w-0 space-y-5 lg:sticky lg:top-24 lg:-mt-[262px] lg:self-start">
          <section className="rounded-2xl border border-border bg-card p-6 shadow-lg">
            <p className="font-display text-[28px] font-extrabold leading-9 tabular-nums text-foreground">{budget}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{t("jobCard.budgetLabel")}</p>
            {canApply && (
              <Button size="lg" onClick={handleOpenApplyDialog} disabled={cannotApply} className="mt-5 hidden w-full lg:inline-flex">
                {applyText}
              </Button>
            )}
            {!isExpired && (
              <p className="mt-3 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                <IconCalendarDeadline size={16} className="h-4 w-4" aria-hidden="true" />
                {t("jobDetail.timeLeft")}: <span className="font-medium tabular-nums text-foreground">{timeLeft}</span>
              </p>
            )}
          </section>

          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold">{t("jobDetail.overview")}</h2>
            <dl className="mt-2 text-sm">
              <JobOverviewRows job={job} />
              {!isExpired && <OverviewRow label={t("jobDetail.timeLeft")} value={timeLeft} />}
              {job.scope && <OverviewRow label={t("jobDetail.scope").replace(/:$/, "")} value={job.scope} />}
              {job.hourWork > 0 && (
                <OverviewRow
                  label={t("jobDetail.duration")}
                  value={t("jobDetail.hours").replace("{count}", String(job.hourWork))}
                />
              )}
              <OverviewRow
                label={t("jobDetail.views")}
                value={t("jobDetail.viewsCount").replace("{count}", String(job.totalViews ?? 0))}
              />
              <OverviewRow
                label={t("jobDetail.applicants")}
                value={t("jobDetail.applicantsCount").replace("{count}", String(job.totalApplicants || 0))}
              />
            </dl>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold">{t("jobDetail.aboutEmployer")}</h2>
            <Link to={`/companies/${job.clientId}`} className="group mt-4 flex items-center gap-3">
              <CompanyLogo src={job.companyImage} name={hiringOrg} className="h-14 w-14 rounded-xl border border-border bg-card" />
              <span className="min-w-0 text-sm">
                <span className="block truncate font-semibold group-hover:text-primary-text">{hiringOrg}</span>
                {job.companyAddress && <span className="block truncate text-muted-foreground">{job.companyAddress}</span>}
                {employerOpenJobs > 0 && (
                  <span className="block text-primary-text">
                    {t("home.board.openCount").replace("{n}", String(employerOpenJobs))}
                  </span>
                )}
              </span>
            </Link>
            <Link
              to={`/companies/${job.clientId}`}
              className="mt-4 flex min-h-10 items-center justify-center rounded-lg border border-border text-sm font-semibold text-primary-text transition-colors hover:border-primary hover:bg-primary-50"
            >
              {t("jobDetail.viewCompany")}
            </Link>
          </section>

          {otherEmployerJobs.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-6">
              <h2 className="text-lg font-semibold">{t("company.moreJobs")}</h2>
              <ul className="mt-2 text-sm">
                {otherEmployerJobs.map((item) => (
                  <li key={item.id} className="border-b border-border last:border-b-0">
                    <Link to={`/jobs/${item.id}`} className="block py-3 hover:text-primary-text">
                      <span className="line-clamp-2 font-medium">{item.title}</span>
                      <span className="mt-0.5 block font-semibold tabular-nums text-nest-text">
                        {formatPriceRange(item.fromPrice, item.toPrice, { compact: true })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>

      {relatedJobs.length > 0 && (
        <section className="border-t border-border bg-card py-10">
          <div className="container">
            <h2 className="mb-5 text-[22px] font-bold leading-8">{t("jobDetail.relatedTitle")}</h2>
            <div className="divide-y divide-border rounded-lg border border-border">
              {relatedJobs.map((item) => (
                <JobCard
                  key={item.id}
                  id={item.id}
                  title={item.title}
                  companyName={item.companyName}
                  companyLogo={item.companyImage}
                  location={item.companyAddress}
                  skills={item.skillName}
                  minBudget={item.fromPrice}
                  maxBudget={item.toPrice}
                  deadline={
                    item.remainingTimeFormatted
                      ? t("jobs.timeLeft").replace("{time}", formatRemainingTime(item.remainingTimeFormatted, language))
                      : undefined
                  }
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {canApply && (
        // pr-20 chừa chỗ cho nút trợ lý nổi
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-border bg-card py-3 pl-4 pr-20 lg:hidden">
          <Button size="lg" onClick={handleOpenApplyDialog} disabled={cannotApply} className="w-full">
            {applyText}
          </Button>
        </div>
      )}

      {/* Apply Dialog with CV selection & PDF preview */}
      <Dialog open={isApplyDialogOpen} onOpenChange={setIsApplyDialogOpen}>
        <DialogContent className="w-full max-w-4xl max-h-[88dvh] overflow-y-auto p-0 md:overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-12 h-full">
            {/* Left CV selector list (5 cols) */}
            <div className="col-span-1 md:col-span-5 p-6 border-b md:border-b-0 md:border-r border-border/60 flex flex-col justify-between md:max-h-[88dvh] md:overflow-y-auto">
              <div>
                <DialogHeader className="mb-4">
                  <DialogTitle className="text-base font-bold">{t("jobDetail.chooseCvTitle")}</DialogTitle>
                  <DialogDescription className="text-xs text-muted-foreground">
                    {t("jobDetail.chooseCvFor")} <strong className="text-foreground">{job.title}</strong>
                  </DialogDescription>
                </DialogHeader>

                {profileIncomplete && (
                  <p className="mb-3 rounded-md bg-warning-50 px-3 py-2 text-[13px] text-warning-700">
                    {t("jobDetail.profileIncomplete")}{" "}
                    <Link to="/settingsfreelancer" className="font-semibold underline">
                      {t("jobDetail.completeProfile")}
                    </Link>
                  </p>
                )}

                {cvs.length === 0 ? (
                  <div className="text-center py-8 space-y-3">
                    <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto text-foreground">
                      <IconCv size={24} className="w-6 h-6" />
                    </div>
                    <p className="text-xs text-muted-foreground">{t("jobDetail.noCv")}</p>
                  </div>
                ) : (
                  <fieldset className="space-y-2">
                    <legend className="sr-only">{t("jobDetail.chooseCvTitle")}</legend>
                    {cvs.map((cv) => (
                      <label
                        key={cv.id}
                        className={cn(
                          "flex min-h-[44px] cursor-pointer items-center gap-3 rounded-sm border p-3 text-sm",
                          selectedCvId === cv.id ? "border-primary bg-accent" : "border-border hover:bg-muted/50",
                        )}
                      >
                        <input
                          type="radio"
                          name="apply-cv"
                          checked={selectedCvId === cv.id}
                          onChange={() => setSelectedCvId(cv.id)}
                          className="h-4 w-4 shrink-0 accent-[hsl(var(--primary))]"
                        />
                        <span className="truncate font-medium">{cv.title || t("jobDetail.defaultCv")}</span>
                      </label>
                    ))}
                  </fieldset>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-border/60 space-y-2">
                <input
                  type="file"
                  id="cv-upload-input"
                  accept="application/pdf"
                  className="hidden"
                  onChange={handleUploadCV}
                  disabled={uploading}
                />
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full text-xs font-medium"
                  onClick={() => document.getElementById("cv-upload-input")?.click()}
                  disabled={uploading}
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 mr-2 animate-spin" />
                      <span>{t("jobDetail.uploading")}</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5 mr-2" />
                      <span>{t("jobDetail.uploadNewCv")}</span>
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* Right CV Preview & Submit Action (7 cols) */}
            <div className="col-span-1 md:col-span-7 p-6 flex flex-col justify-between bg-muted/20 md:max-h-[88dvh] md:overflow-y-auto">
              <div className={`${questions.length > 0 ? "h-[32vh]" : "h-[52vh]"} rounded-xl border border-border/70 overflow-hidden bg-background`}>
                {selectedCvId ? (
                  cvPreviews[selectedCvId] ? (
                    <iframe
                      src={cvPreviews[selectedCvId]}
                      width="100%"
                      height="100%"
                      className="border-none"
                      title="CV Preview"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full text-xs text-muted-foreground gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                      <span>{t("jobDetail.loadingPreview")}</span>
                    </div>
                  )
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-xs text-muted-foreground p-6 text-center">
                    <IconCv size={32} strokeWidth={1.5} className="h-8 w-8 text-muted-foreground/60 mb-2" />
                    <span>{t("jobDetail.pickCvToPreview")}</span>
                  </div>
                )}
              </div>

              {questions.length > 0 && (
                <div className="mt-4 space-y-3 rounded-xl border border-border/70 bg-background p-4">
                  <p className="text-sm font-semibold">{t("jobDetail.employerQuestions")}</p>
                  {questions.map((q, i) => (
                    <div key={q.id} className="space-y-1.5">
                      <label htmlFor={`answer-${q.id}`} className="block text-xs font-medium">
                        {i + 1}. {q.question}
                        {q.required && <span className="text-destructive"> *</span>}
                      </label>
                      <Textarea
                        id={`answer-${q.id}`}
                        className="min-h-[64px] text-sm"
                        maxLength={5000}
                        value={answers[q.id] ?? ""}
                        onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                        placeholder={q.required ? t("jobDetail.answerRequired") : t("jobDetail.answerOptional")}
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-4 mt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsApplyDialogOpen(false)}
                >
                  {t("jobDetail.cancel")}
                </Button>
                <Button
                  size="sm"
                  onClick={handleApplyJob}
                  disabled={!selectedCvId || missingRequired.length > 0 || applying}
                  className="font-semibold px-6"
                >
                  {applying ? t("jobDetail.sending") : t("jobDetail.confirmApply")}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

function OverviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border py-2.5">
      <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{label.replace(/:$/, "")}</dt>
      <dd className="min-w-0 break-words text-right font-medium tabular-nums">{value}</dd>
    </div>
  );
}

export default JobDetail;
