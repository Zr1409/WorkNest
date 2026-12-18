import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Download, Eye, FileText, Trash2, Upload } from "lucide-react";
import { notification } from "antd";
import cvService, { type CV } from "@/api/cvService";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useLanguage } from "@/contexts/LanguageContext";

const MAX_MB = 5;

function readFreelancerId(): number | undefined {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}")?.freelancerId;
  } catch {
    return undefined;
  }
}

/** Quản lý CV có sẵn tải lên từ thiết bị. Không có tạo, sửa hay xuất CV. */
const CVManager = () => {
  const { t } = useLanguage();
  const [freelancerId] = useState(readFreelancerId);
  const [cvs, setCvs] = useState<CV[]>([]);
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState<CV | null>(null);
  const [preview, setPreview] = useState<{ cv: CV; url?: string; failed?: boolean } | null>(null);

  useEffect(() => {
    if (!freelancerId) return;
    let active = true;
    setLoad("loading");
    cvService
      .getCVsByFreelancerId(freelancerId)
      .then((res) => {
        if (!active) return;
        setCvs(res.data ?? []);
        setLoad("ready");
      })
      .catch((error: unknown) => {
        console.error("Error loading CV list:", error);
        if (active) setLoad("error");
      });
    return () => {
      active = false;
    };
  }, [freelancerId, reloadKey]);

  const previewId = preview?.cv.id;
  const previewSource = preview?.cv.url;
  // Chỉ tải tệp khi người dùng bấm xem, thay vì tải mọi CV ngay khi mở trang
  useEffect(() => {
    if (previewId === undefined || !previewSource) return;
    let active = true;
    let objectUrl = "";
    cvService
      .previewCV(previewSource)
      .then((url) => {
        objectUrl = url;
        if (active) setPreview((current) => (current?.cv.id === previewId ? { ...current, url } : current));
        else URL.revokeObjectURL(url);
      })
      .catch(() => active && setPreview((current) => current && { ...current, failed: true }));
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [previewId, previewSource]);

  const upload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file || !freelancerId) return;

    const problem =
      file.type !== "application/pdf" || !/\.pdf$/i.test(file.name)
        ? t("cv.pdfOnly")
        : file.size > MAX_MB * 1024 * 1024
          ? t("cv.tooLarge").replace("{n}", String(MAX_MB))
          : "";
    if (problem) {
      notification.error({ message: problem });
      input.value = "";
      return;
    }

    setUploading(true);
    try {
      await cvService.uploadCV(file, freelancerId);
      notification.success({ message: t("cv.uploaded") });
      setReloadKey((key) => key + 1);
    } catch (error) {
      console.error("Error uploading CV:", error);
      notification.error({ message: t("cv.uploadError") });
    } finally {
      setUploading(false);
      input.value = "";
    }
  };

  const download = async (cv: CV) => {
    try {
      const url = URL.createObjectURL(await cvService.downloadCV(cv.url));
      const link = document.createElement("a");
      link.href = url;
      link.download = /\.pdf$/i.test(cv.title || "") ? cv.title : `${cv.title || "CV"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error downloading CV:", error);
      notification.error({ message: t("cv.downloadError") });
    }
  };

  const remove = async () => {
    if (!removing) return;
    try {
      await cvService.deleteCV(removing.id);
      setCvs((list) => list.filter((cv) => cv.id !== removing.id));
      notification.success({ message: t("cv.deleted") });
    } catch (error) {
      console.error("Error deleting CV:", error);
      notification.error({ message: t("cv.deleteError") });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-[22px] font-bold leading-8">{t("cv.heading")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("cv.rules").replace("{n}", String(MAX_MB))}</p>
        </div>
        <label className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-xs transition-colors focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring hover:bg-primary-600">
          <Upload className="h-4 w-4" aria-hidden="true" />
          {uploading ? t("cv.processing") : t("cv.choose")}
          <input type="file" accept="application/pdf,.pdf" onChange={upload} disabled={uploading} className="sr-only" />
        </label>
      </div>

      {load === "loading" ? (
        <div aria-busy="true" className="space-y-3">
          {[0, 1].map((row) => (
            <div key={row} className="skeleton h-20 rounded-2xl" />
          ))}
        </div>
      ) : load === "error" ? (
        <ErrorState title={t("cv.loadError")} onRetry={() => setReloadKey((key) => key + 1)} />
      ) : cvs.length === 0 ? (
        <EmptyState photo="writing" icon={<FileText className="h-6 w-6" />} title={t("cv.emptyTitle")} description={t("cv.emptyDesc")} />
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
          {cvs.map((cv) => {
            const used = cv.jobs ?? [];
            return (
              <li key={cv.id} className="flex flex-col gap-3 p-4 transition-colors hover:bg-muted/40 md:flex-row md:justify-between md:gap-6 sm:p-5">
                <div className="min-w-0">
                  <h3 className="break-words text-base font-semibold tracking-normal">{cv.title || t("cv.defaultTitle")}</h3>
                  {used.length > 0 && (
                    <details className="mt-1 text-[13px] text-muted-foreground">
                      <summary className="cursor-pointer py-1">
                        {t("cv.usedIn").replace("{count}", String(used.length))}
                      </summary>
                      <ul className="mt-1 space-y-1">
                        {used.map((job) => (
                          <li key={job.jobId}>
                            <Link to={`/jobs/${job.jobId}`} className="hover:text-primary-text hover:underline">
                              {job.jobTitle}
                            </Link>
                          </li>
                        ))}
                      </ul>
                      <p className="mt-2">{t("cv.linkedDesc")}</p>
                    </details>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap items-start gap-2">
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setPreview({ cv })}>
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    {t("cv.openPreview")}
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => download(cv)}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    {t("cv.download")}
                  </Button>
                  {used.length === 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1.5 text-muted-foreground hover:text-destructive"
                      onClick={() => setRemoving(cv)}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {t("cv.delete")}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(removing)}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t("cv.confirmDelete")}
        description={removing?.title}
        confirmLabel={t("cv.delete")}
        variant="destructive"
        onConfirm={remove}
      />

      <Dialog open={Boolean(preview)} onOpenChange={(open) => !open && setPreview(null)}>
        <DialogContent className="flex h-[88dvh] w-full max-w-4xl flex-col">
          <DialogHeader>
            <DialogTitle className="break-words pr-8">{preview?.cv.title || t("cv.previewTitle")}</DialogTitle>
            <DialogDescription className="sr-only">{t("cv.previewTitle")}</DialogDescription>
          </DialogHeader>
          {preview?.failed ? (
            <ErrorState title={t("cv.downloadError")} />
          ) : preview?.url ? (
            <iframe src={preview.url} title={t("cv.previewTitle")} className="min-h-0 w-full flex-1 rounded-sm border-0" />
          ) : (
            <div aria-busy="true" className="min-h-0 flex-1 animate-pulse rounded-sm bg-muted" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CVManager;
