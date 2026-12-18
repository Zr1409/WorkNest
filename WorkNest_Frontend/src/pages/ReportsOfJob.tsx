import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useCallback } from "react";
import { useParams } from "react-router-dom";
import { Flag } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useLanguage } from "@/contexts/LanguageContext";
import { getRows, useBlock } from "@/hooks/useBlock";
import { formatDate } from "@/lib/currency";

interface Report {
  id: number;
  reasonFreelancer?: string;
  image?: string;
  description?: string;
  createdAt?: string;
  status?: string;
}

const isWebLink = (value?: string): value is string => !!value && /^https?:\/\//i.test(value);

/** Các báo cáo về một tin. Liên kết minh chứng do người dùng nhập nên chỉ mở http(s). */
const ReportsOfJob = () => {
  const { t } = useLanguage();
  const { id } = useParams();
  const [reports, retry] = useBlock(useCallback(() => getRows<Report>(`/v1/reported-jobs/by-job/${id}`), [id]));

  const statusLabel = (status?: string) =>
    status === "RESOLVED"
      ? t("jobReports.resolved")
      : status === "REPORTED" || status === "IN_PROGRESS"
        ? t("jobReports.open")
        : status;

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader title={t("jobReports.title")} lead={t("ws.lead.jobReports")} />
      <div className="mt-5">
        {reports.state === "loading" ? (
          <div aria-busy="true" className="h-64 animate-pulse rounded-lg bg-muted" />
        ) : reports.state === "error" ? (
          <ErrorState onRetry={retry} />
        ) : !reports.data?.length ? (
          <EmptyState icon={<Flag className="h-6 w-6" />} title={t("jobReports.empty")} />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {reports.data.map((report) => (
              <li key={report.id} className="flex flex-col gap-2 px-4 py-4 sm:flex-row sm:justify-between sm:gap-6 sm:px-5">
                <div className="min-w-0">
                  <h2 className="break-words text-base font-semibold tracking-normal">{report.reasonFreelancer}</h2>
                  {report.description && <p className="mt-1 whitespace-pre-line break-words text-sm">{report.description}</p>}
                  {isWebLink(report.image) && (
                    <a
                      href={report.image}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-block text-sm text-primary-text underline underline-offset-4"
                    >
                      {t("jobReports.evidence")}
                    </a>
                  )}
                </div>
                <div className="shrink-0 text-[13px] text-muted-foreground sm:text-right">
                  <p className="font-semibold text-foreground">{statusLabel(report.status)}</p>
                  <p>{formatDate(report.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default ReportsOfJob;
