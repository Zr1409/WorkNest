import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Download, Star, Users } from "lucide-react";
import { notification } from "antd";
import api from "@/api/axiosConfig";
import cvService from "@/api/cvService";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useLanguage } from "@/contexts/LanguageContext";
import { getRows, useBlock } from "@/hooks/useBlock";
import { formatDateTime } from "@/lib/currency";
import { cn } from "@/lib/utils";
import { CreateProjectDialog } from "@/pages/client/CreateProjectDialog";
import type { JobPaymentPlan } from "@/lib/paymentPlan";
import type { WorkProjectStatus } from "@/api/workProjectService";
import { loadMyProjects } from "@/lib/myProjects";

/** id đơn ứng tuyển → dự án đã tạo từ đơn đó (id + trạng thái). */
async function loadProjectByApplication(): Promise<Map<number, { id: number; status: WorkProjectStatus }>> {
  const map = new Map<number, { id: number; status: WorkProjectStatus }>();
  (await loadMyProjects()).forEach(
    (item) => item.freelancerJobId != null && map.set(item.freelancerJobId, { id: item.id, status: item.status }),
  );
  return map;
}

interface Applicant {
  /** id đơn ứng tuyển (freelancer_job). */
  id: number;
  freelancerId: number;
  jobId: number;
  jobTitle?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  image?: string;
  position?: string;
  appliedDate?: string;
  status: string;
  appointmentId?: number;
  cvURL?: string;
  clientReviewRating?: number | null;
  clientReviewNote?: string | null;
  screeningAnswers?: { questionId: number; question: string; answer: string }[];
}

const STATUSES = ["Applied", "Approved", "Rejected"] as const;
type Status = (typeof STATUSES)[number];

const nameOf = (person: Applicant) => [person.lastName, person.firstName].filter(Boolean).join(" ");

const Applicants = () => {
  const { t } = useLanguage();
  const { id } = useParams();
  const jobId = Number(id);

  const [people, reload] = useBlock(useCallback(() => getRows<Applicant>(`/v1/jobs/applicants/${jobId}`), [jobId]));
  const [job, reloadJob] = useBlock(
    useCallback(async () => {
      const res = (await api.get(`/v1/jobs/detail-job/${jobId}`)) as { data?: JobPaymentPlan & { id: number; title?: string; status?: string } };
      if (res.data?.id !== jobId) throw new Error("Job detail unavailable");
      return res.data;
    }, [jobId]),
  );

  const [tab, setTab] = useState<Status | "">("");
  const [term, setTerm] = useState("");
  const [decision, setDecision] = useState<{ person: Applicant; kind: "approve" | "reject" } | null>(null);
  const [viewing, setViewing] = useState<Applicant | null>(null);
  const [reviewing, setReviewing] = useState<Applicant | null>(null);
  const [projectFor, setProjectFor] = useState<Applicant | null>(null);
  // Đơn đã có dự án thì hiện "Xem dự án" thay vì "Tạo dự án" (backend cũng chặn tạo trùng)
  const [projects] = useBlock(useCallback(loadProjectByApplication, []));

  const closed = job.data?.status === "Đóng" || job.data?.status === "CLOSED";
  const all = people.data ?? [];
  const title = job.data?.title || all[0]?.jobTitle;

  const label: Record<Status, string> = {
    Applied: t("applicants.st.applied"),
    Approved: t("applicants.st.approved"),
    Rejected: t("applicants.st.rejected"),
  };
  const statusText = (status: string) =>
    label[status as Status] ?? (status === "Cancelled" ? t("proj.status.CANCELLED") : status);

  const needle = term.normalize("NFC").toLowerCase().trim();
  const list = all.filter(
    (person) =>
      (!tab || person.status === tab) &&
      [nameOf(person), `${person.firstName} ${person.lastName}`, person.email, person.position].some((value) =>
        (value || "").normalize("NFC").toLowerCase().includes(needle),
      ),
  );

  const decide = async () => {
    if (!decision) return;
    const { person, kind } = decision;
    try {
      await api.post(`/v1/jobs/${kind}`, { jobId: person.jobId, freelancerId: person.freelancerId });
    } catch (error) {
      console.error(`Error on ${kind}:`, error);
      notification.error({ message: kind === "approve" ? t("applicants.approveFailed") : t("applicants.rejectFailed") });
      return;
    }
    if (kind === "approve") {
      try {
        // Nghiệp vụ sẵn có: chấp nhận một người thì đóng tin. Hộp xác nhận đã nói rõ điều này.
        await api.get(`/v1/jobs/close-job/${person.jobId}`);
      } catch (error) {
        console.error("Error closing job after approval:", error);
        notification.error({ message: t("postedJobs.closeFailed") });
      }
      reloadJob();
    }
    notification.success({ message: kind === "approve" ? t("applicants.approveOk") : t("applicants.rejectOk") });
    reload();
  };

  const exportList = async () => {
    const XLSX = await import("xlsx"); // chỉ tải khi bấm xuất
    const sheet = XLSX.utils.json_to_sheet(
      list.map((person) => ({
        [t("applicants.colName")]: nameOf(person),
        Email: person.email ?? "",
        [t("applicants.colPosition")]: person.position ?? "",
        [t("applicants.colJob")]: person.jobTitle ?? "",
        [t("applicants.colApplied")]: formatDateTime(person.appliedDate),
        [t("common.status")]: label[person.status as Status] ?? person.status,
        [t("applicants.colRating")]: person.clientReviewRating || "",
        [t("applicants.colNote")]: person.clientReviewNote ?? "",
      })),
    );
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, "Applicants");
    XLSX.writeFile(book, `Applicants_${jobId}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader photo="freelancers"
        back={{ to: "/client/posted-jobs", label: t("postedJobs.title") }}
        title={t("applicants.title")}
        lead={
          title && (
            <>
              <Link to={`/jobs/${jobId}`} className="text-primary-text underline underline-offset-4">
                {title}
              </Link>
              {closed && <span className="ml-3">{t("jobDetail.closed")}</span>}
            </>
          )
        }
      />

      <div role="group" aria-label={t("common.status")} className="mt-5 flex flex-wrap gap-1 border-b border-border">
        {(["", ...STATUSES] as const).map((key) => {
          const count = key ? all.filter((person) => person.status === key).length : all.length;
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

      {all.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2.5">
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            aria-label={t("applicants.searchPlaceholder")}
            placeholder={t("applicants.searchPlaceholder")}
            className="h-11 min-w-0 flex-[1_1_240px] rounded-lg border border-input bg-card px-3.5 text-[15px] transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
          />
          <Button variant="outline" className="h-11 gap-2" onClick={exportList} disabled={list.length === 0}>
            <Download className="h-4 w-4" aria-hidden="true" />
            {t("common.exportExcel")}
          </Button>
        </div>
      )}

      <div className="mt-5">
        {people.state === "loading" ? (
          <div aria-busy="true" className="space-y-3">
            {[0, 1, 2].map((row) => (
              <div key={row} className="skeleton h-28 rounded-2xl" />
            ))}
          </div>
        ) : people.state === "error" ? (
          <ErrorState onRetry={reload} />
        ) : list.length === 0 ? (
          <EmptyState photo="freelancers" icon={<Users className="h-6 w-6" />} title={t("review.emptyApplicants")} />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            {list.map((person) => {
              const answers = person.screeningAnswers ?? [];
              const pending = person.status === "Applied" && !closed;
              return (
                <li key={person.id} className="px-4 py-5 transition-colors hover:bg-muted/40 sm:px-5">
                  <div className="flex gap-4">
                    <CompanyLogo fit="cover" src={person.image} name={nameOf(person)} size="lg" className="rounded-full" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:justify-between sm:gap-6">
                      <div className="min-w-0">
                        <h2 className="break-words text-[17px] font-semibold leading-6 tracking-normal">
                          <Link to={`/freelancers/${person.freelancerId}`} className="hover:text-primary-text">
                            {nameOf(person)}
                          </Link>
                        </h2>
                        {person.position && <p className="text-sm text-foreground/80">{person.position}</p>}
                        {person.email && <p className="break-all text-[13px] text-muted-foreground">{person.email}</p>}
                      </div>
                      <p className="shrink-0 text-[13px] sm:text-right">
                        <span
                          className={cn(
                            "block text-sm font-medium",
                            person.status === "Approved" && "text-success",
                            person.status === "Rejected" && "text-destructive",
                          )}
                        >
                          {statusText(person.status)}
                        </span>
                        {person.appliedDate && (
                          <span className="block text-muted-foreground">{formatDateTime(person.appliedDate)}</span>
                        )}
                        {Boolean(person.clientReviewRating) && (
                          <span className="block tabular-nums text-muted-foreground">
                            {t("companies.rating").replace("{n}", String(person.clientReviewRating))}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {answers.length > 0 && (
                    <details className="mt-3 text-sm">
                      <summary className="cursor-pointer py-1 text-primary-text">
                        {t("review.answers").replace("{n}", String(answers.length))}
                      </summary>
                      <dl className="mt-1 max-w-[72ch] space-y-3">
                        {answers.map((item) => (
                          <div key={item.questionId}>
                            <dt className="font-medium">{item.question}</dt>
                            <dd className="whitespace-pre-line break-words text-foreground/80">{item.answer}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  )}
                  {person.clientReviewNote && (
                    <p className="mt-2 max-w-[72ch] break-words text-[13px] text-muted-foreground">{person.clientReviewNote}</p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {person.cvURL && (
                      <Button variant="outline" size="sm" onClick={() => setViewing(person)}>
                        {t("applicants.viewCv")}
                      </Button>
                    )}
                    {pending && (
                      <>
                        <Button size="sm" onClick={() => setDecision({ person, kind: "approve" })}>
                          {t("applicants.approve")}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => setDecision({ person, kind: "reject" })}
                        >
                          {t("applicants.reject")}
                        </Button>
                      </>
                    )}
                    {/* Lịch hẹn chỉ để phỏng vấn trước khi quyết định; đã chấp nhận thì bước tiếp theo là Tạo dự án */}
                    {person.appointmentId === -1 && pending && (
                      <Button asChild variant="outline" size="sm">
                        <Link to={`/appointment/${person.id}`}>{t("applicants.schedule")}</Link>
                      </Button>
                    )}
                    {person.status === "Approved" && (
                      <>
                        {projects.data?.has(person.id) ? (
                          <Button asChild size="sm">
                            <Link to={`/projects/${projects.data.get(person.id)?.id}`}>{t("applicants.viewProject")}</Link>
                          </Button>
                        ) : (
                          <Button size="sm" disabled={projects.state === "loading"} onClick={() => { setProjectFor(person); reloadJob(); }}>
                            {t("applicants.createProject")}
                          </Button>
                        )}
                        {/* Chỉ đánh giá khi dự án từ đơn này đã hoàn thành (nghiệm thu) */}
                        {!person.clientReviewRating && projects.data?.get(person.id)?.status === "COMPLETED" && (
                          <Button variant="outline" size="sm" onClick={() => setReviewing(person)}>
                            {t("applicants.rate")}
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(decision)}
        onOpenChange={(open) => !open && setDecision(null)}
        title={decision?.kind === "approve" ? t("review.confirmApprove") : t("review.confirmReject")}
        description={decision ? nameOf(decision.person) : undefined}
        confirmLabel={decision?.kind === "approve" ? t("applicants.approve") : t("applicants.reject")}
        variant={decision?.kind === "approve" ? "default" : "destructive"}
        onConfirm={decide}
      />

      {viewing && <CvDialog person={viewing} onClose={() => setViewing(null)} />}
      {reviewing && (
        <ReviewDialog
          person={reviewing}
          onClose={() => setReviewing(null)}
          onSent={() => {
            setReviewing(null);
            reload();
          }}
        />
      )}

      <CreateProjectDialog
        open={Boolean(projectFor)}
        onOpenChange={(open) => !open && setProjectFor(null)}
        freelancerJobId={projectFor?.id ?? null}
        defaultTitle={projectFor?.jobTitle || title}
        jobId={jobId}
        job={job}
        reloadJob={reloadJob}
      />
    </div>
  );
};

function CvDialog({ person, onClose }: { person: Applicant; onClose: () => void }) {
  const { t } = useLanguage();
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = "";
    cvService
      .previewCV(person.cvURL as string)
      .then((result) => {
        if (!active) {
          URL.revokeObjectURL(result);
          return;
        }
        objectUrl = result;
        setUrl(result);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [person.cvURL]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex h-[88dvh] w-full max-w-5xl flex-col">
        <DialogHeader>
          <DialogTitle>{nameOf(person)}</DialogTitle>
          <DialogDescription>{t("applicants.viewCv")}</DialogDescription>
        </DialogHeader>
        {failed ? (
          <ErrorState title={t("applicants.cvCannotLoad")} />
        ) : url ? (
          <iframe src={url} title={t("applicants.viewCv")} className="min-h-0 w-full flex-1 rounded-sm border-0" />
        ) : (
          <div aria-busy="true" className="min-h-0 flex-1 animate-pulse rounded-sm bg-muted" />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReviewDialog({ person, onClose, onSent }: { person: Applicant; onClose: () => void; onSent: () => void }) {
  const { t } = useLanguage();
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const submit = async () => {
    setSending(true);
    try {
      await api.post(`/v1/jobs/${person.id}/freelance/review`, { rating, note });
      notification.success({ message: t("applicants.reviewSent") });
      onSent();
    } catch (error) {
      console.error("Error submitting review:", error);
      notification.error({ message: t("applicants.reviewFailed") });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t("applicants.rateTitle")} {nameOf(person)}
          </DialogTitle>
          <DialogDescription>{person.jobTitle}</DialogDescription>
        </DialogHeader>
        <fieldset>
          <legend className="mb-2 text-sm font-medium">{t("applicants.ratingLabel")}</legend>
          <div className="flex">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                aria-label={`${star}/5`}
                aria-pressed={rating === star}
                onClick={() => setRating(star)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-sm hover:bg-muted"
              >
                <Star
                  aria-hidden="true"
                  className={cn("h-7 w-7", star <= rating ? "fill-amber-brand text-amber-brand" : "text-muted-foreground/50")}
                />
              </button>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-medium">
          {t("applicants.noteLabel")}
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("applicants.notePlaceholder")}
            className="mt-2"
          />
        </label>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={!rating || sending}>
            {t("applicants.submitReview")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default Applicants;
