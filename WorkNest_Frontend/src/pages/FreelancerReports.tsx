import "./FreelancerReports.css";
import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useLanguage as useReportsLanguage } from "@/contexts/LanguageContext";
import { useState, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import FadeInWhenVisible from "@/components/animations/FadeInWhenVisible";
import {
  AlertTriangle,
  Calendar,
  CircleCheckBig,
  Clock,
  Building,
  FileText,
} from "lucide-react";
import api from "@/api/axiosConfig";
import { useNavigate } from "react-router-dom";
import LoadingEffect from "@/components/ui/LoadingEffect";
import { AnimatedCounter } from "@/components/common/AnimatedCounter";
import { formatDate } from "@/lib/currency";

interface ReportItem {
  id: number;
  jobTitle?: string;
  job?: {
    companyName?: string;
  };
  reasonFreelancer?: string;
  description?: string;
  createdAt: string;
  status: string;
}

function ReportsHeader() {
  const { t } = useReportsLanguage();
  return <WorkspaceHeader title={t("ws.reports")} lead={t("ws.lead.reports")} className="mb-6" />;
}

const FreelancerReports = () => {
  const { t } = useReportsLanguage();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      const userInfo = JSON.parse(localStorage.getItem("userInfo") || "{}");
      if (!userInfo.freelancerId) {
        navigate("/login");
        return;
      }
      const response = await api.get(
        `/v1/reported-jobs/by-freelancer/${userInfo.freelancerId}`
      );
      setReports(response.data || []);
      setError(null);
    } catch {
      setError(t("fReports.loadError"));
    } finally {
      setLoading(false);
    }
  }, [navigate, t]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "REPORTED":
      case "IN_PROGRESS":
        return (
          <Badge variant="warning" className="whitespace-nowrap">
            <Clock aria-hidden className="size-3.5" />
            {t("fReports.inProgress")}
          </Badge>
        );
      case "RESOLVED":
        return (
          <Badge variant="success" className="whitespace-nowrap">
            <CircleCheckBig aria-hidden className="size-3.5" />
            {t("fReports.resolved")}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-xs">
            {status}
          </Badge>
        );
    }
  };

  if (loading) {
    return <LoadingEffect />;
  }

  if (error) {
    return (
      <div className="py-16 text-center text-destructive text-sm font-medium">
        {error}
      </div>
    );
  }

  const resolvedCount = reports.filter((r) => r.status === "RESOLVED").length;
  const pendingCount = reports.filter((r) => r.status !== "RESOLVED").length;

  return (
    <div className="min-h-[70vh] bg-background py-8 lg:py-10">
      <div className="container">
        {/* Header */}
        <ReportsHeader />

        {/* Metrics Grid */}
        <FadeInWhenVisible delay={0.1}>
          <div className="grid grid-cols-1 gap-3 mb-6 sm:grid-cols-3 lg:gap-4">
            <Card className="min-w-0 p-4 border-border/70 bg-card rounded-xl shadow-subtle flex items-center gap-3 xl:p-5 xl:gap-4">
              <div className="w-12 h-12 rounded-full bg-warning/10 text-warning flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {t("fReports.total")}
                </p>
                <p className="text-2xl font-bold text-foreground mt-0.5"><AnimatedCounter value={reports.length} /></p>
              </div>
            </Card>

            <Card className="min-w-0 p-4 border-border/70 bg-card rounded-xl shadow-subtle flex items-center gap-3 xl:p-5 xl:gap-4">
              <div className="w-12 h-12 rounded-full bg-primary/10 text-primary-text flex items-center justify-center flex-shrink-0">
                <Clock className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {t("fReports.pending")}
                </p>
                <p className="text-2xl font-bold text-foreground mt-0.5"><AnimatedCounter value={pendingCount} /></p>
              </div>
            </Card>

            <Card className="min-w-0 p-4 border-border/70 bg-card rounded-xl shadow-subtle flex items-center gap-3 xl:p-5 xl:gap-4">
              <div className="w-12 h-12 rounded-full bg-success/10 text-success flex items-center justify-center flex-shrink-0">
                <CircleCheckBig className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">
                  {t("fReports.resolved")}
                </p>
                <p className="text-2xl font-bold text-foreground mt-0.5"><AnimatedCounter value={resolvedCount} /></p>
              </div>
            </Card>
          </div>
        </FadeInWhenVisible>

        {/* Reports Table */}
        <FadeInWhenVisible delay={0.2}>
          <div className="report-list">
            <div className="report-surface">
              <Table aria-label={t("ws.reports")} className="report-table">
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead scope="col" className="w-[23%]">{t("fReports.colJob")}</TableHead>
                    <TableHead scope="col" className="w-[22%]">{t("fReports.colReason")}</TableHead>
                    <TableHead scope="col">{t("fReports.colDetail")}</TableHead>
                    <TableHead scope="col" className="w-px">{t("fReports.colSent")}</TableHead>
                    <TableHead scope="col" className="w-px text-right">{t("fReports.colStatus")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reports.length > 0 ? (
                    reports.map((report) => (
                      <TableRow key={report.id} className="report-entry hover:bg-muted/30">
                        <TableCell className="report-job">
                          <div className="flex flex-col">
                            <span className="font-bold text-sm text-foreground">
                              {report.jobTitle || t("fReports.noTitle")}
                            </span>
                            <span className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Building aria-hidden className="size-3.5 shrink-0" />
                              {report.job?.companyName || t("fReports.noCompany")}
                            </span>
                          </div>
                        </TableCell>

                        <TableCell>
                          <span aria-hidden className="report-label">{t("fReports.colReason")}</span>
                          <p className="text-sm leading-relaxed">
                            {report.reasonFreelancer || t("fReports.noReason")}
                          </p>
                        </TableCell>

                        <TableCell>
                          <span aria-hidden className="report-label">{t("fReports.colDetail")}</span>
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {report.description || t("fReports.noDetail")}
                          </p>
                        </TableCell>

                        <TableCell className="report-date">
                          <span className="sr-only">{t("fReports.colSent")}</span>
                          <div className="flex items-center whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                            <Calendar className="w-3.5 h-3.5 mr-1.5 text-primary" />
                            {report.createdAt
                              ? formatDate(report.createdAt, t("fReports.noDate"))
                              : t("fReports.noDate")}
                          </div>
                        </TableCell>

                        <TableCell className="report-status text-right">
                          {getStatusBadge(report.status)}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-12">
                        <div className="max-w-xs mx-auto text-center space-y-2">
                          <FileText className="w-10 h-10 text-muted-foreground mx-auto stroke-1" />
                          <h4 className="text-sm font-bold text-foreground">{t("fReports.emptyTitle")}</h4>
                          <p className="text-xs text-muted-foreground">
                            {t("fReports.emptyDesc")}
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </FadeInWhenVisible>
      </div>
    </div>
  );
};

export default FreelancerReports;
