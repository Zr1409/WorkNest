import { notificationTarget } from "@/lib/notificationTarget";
import { WorkspaceHeader } from "@/components/common/WorkspaceHeader";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { IconNotification } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { Pagination } from "@/components/common/Pagination";
import { useLanguage } from "@/contexts/LanguageContext";
import { useNotifications, type NotificationItem as Notice } from "@/hooks/useNotifications";
import { formatDateTime, getCurrentLocale } from "@/lib/currency";
import { cn } from "@/lib/utils";

function noticeAge(date?: string, fallback?: string) {
  const timestamp = date ? Date.parse(date) : NaN;
  if (!Number.isFinite(timestamp)) return fallback || '–';
  const minutes = Math.floor((Date.now() - timestamp) / 60000);
  if (minutes < 0 || minutes >= 1440) return formatDateTime(date);
  const relative = new Intl.RelativeTimeFormat(getCurrentLocale().locale, { numeric: 'auto' });
  return minutes < 60 ? relative.format(-minutes, 'minute') : relative.format(-Math.floor(minutes / 60), 'hour');
}

const PAGE_SIZE = 15;

const Notifications = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { notices, retry, markAsRead, markAllAsRead, busy } = useNotifications();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);

  const open = (notice: Notice) => {
    if (!notice.read) void markAsRead(notice.id);
    // Chỉ điều hướng trong trang: url do dữ liệu quyết định
    const target = notificationTarget(notice.url);
    if (target) navigate(target);
  };

  const rows = notices.data ?? [];
  const unread = rows.filter((notice) => !notice.read);
  const shown = unreadOnly ? unread : rows;
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, pages);

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader
        title={t("nav.notifications")}
        lead={t("ws.lead.notifications")}
        actions={
          unread.length > 0 && (
            <Button variant="outline" disabled={busy} onClick={markAllAsRead}>
              {t("nav.markAllRead")}
            </Button>
          )
        }
      />

      <div className="mt-5 flex flex-wrap gap-1 border-b border-border">
        {[false, true].map((value) => {
          const count = value ? unread.length : rows.length;
          return (
            <button
              key={String(value)}
              type="button"
              aria-pressed={unreadOnly === value}
              onClick={() => {
                setUnreadOnly(value);
                setPage(1);
              }}
              className={cn(
                "-mb-px inline-flex min-h-[44px] items-center gap-2 border-b-2 px-3.5 text-sm font-semibold tabular-nums transition-colors",
                unreadOnly === value ? "border-primary text-primary-text" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <span>{value ? t("nav.unread") : t("nav.all")}</span>
              <span className={cn("rounded-full px-2 py-0.5 text-xs", unreadOnly === value ? "bg-primary-50 text-primary-text dark:bg-primary/15" : "bg-muted text-muted-foreground")}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        {notices.state === "loading" ? (
          <div aria-busy="true" className="space-y-3">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="skeleton h-16 rounded-2xl" />
            ))}
          </div>
        ) : notices.state === "error" ? (
          <ErrorState onRetry={retry} />
        ) : shown.length === 0 ? (
          <EmptyState photo="support" icon={<IconNotification size={24} className="h-6 w-6" />} title={t("nav.noNotifications")} />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            {shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((notice) => {
              const unreadItem = !notice.read;
              return (
                <li key={notice.id}>
                  <button
                    type="button"
                    onClick={() => open(notice)}
                    className={cn("flex w-full items-center gap-3 px-4 [overflow-wrap:anywhere] py-4 text-left transition-colors hover:bg-muted/50 sm:px-6", unreadItem && "bg-primary/5")}
                  >
                    {/* Biểu tượng tròn ở giữa, giống các ô thông tin khác của bảng làm việc */}
                    <span
                      aria-hidden="true"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-text dark:bg-primary/15"
                    >
                      <IconNotification size={20} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={cn("block break-words text-[15px] leading-6", unreadItem ? "font-semibold" : "text-foreground/90")}>
                        {notice.title || notice.message}
                      </span>
                      <span className="mt-0.5 block text-[13px] tabular-nums text-muted-foreground">
                        <time dateTime={notice.createdAt} title={formatDateTime(notice.createdAt)}>{noticeAge(notice.createdAt, notice.time)}</time>
                      </span>
                    </span>
                    {unreadItem && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-primary" aria-label={t("nav.unread")} />}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <Pagination className="mt-5" currentPage={current} totalPages={pages} onPageChange={setPage} />
      </div>
    </div>
  );
}

export default Notifications;
