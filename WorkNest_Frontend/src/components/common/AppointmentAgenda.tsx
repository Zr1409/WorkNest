import { WorkspaceHeader } from '@/components/common/WorkspaceHeader';
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarDays } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useLanguage } from "@/contexts/LanguageContext";
import { getCurrentLocale } from "@/lib/currency";
import { cn } from "@/lib/utils";

export interface AppointmentItem {
  id: number;
  name: string;
  mail: string;
  image?: string;
  topic?: string;
  description?: string;
  jobId?: number;
  jobTitle?: string;
  startTime: string;
  duration?: number;
  link?: string;
  isCompleted?: boolean;
}

type Tab = "upcoming" | "past" | "done";

function tabOf(item: AppointmentItem, now: number): Tab {
  if (item.isCompleted) return "done";
  // Còn trong giờ hẹn thì vẫn là "sắp tới" để còn bấm tham gia
  const end = new Date(item.startTime).getTime() + (item.duration ?? 60) * 60_000;
  return end >= now ? "upcoming" : "past";
}

/**
 * Lịch hẹn dùng chung cho freelancer và client. Vai trò nào có thêm thao tác thì truyền qua `actions`.
 * Link họp do người dùng nhập nên chỉ mở http(s).
 */
export function AppointmentAgenda({
  title,
  items,
  state,
  onRetry,
  actions,
  emptyAction,
}: {
  title: string;
  items: AppointmentItem[];
  state: "loading" | "ready" | "error";
  onRetry: () => void;
  actions?: (item: AppointmentItem) => React.ReactNode;
  emptyAction?: React.ReactNode;
}) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [term, setTerm] = useState("");

  const groups = useMemo(() => {
    const now = Date.now();
    const result: Record<Tab, AppointmentItem[]> = { upcoming: [], past: [], done: [] };
    items.forEach((item) => result[tabOf(item, now)].push(item));
    const time = (item: AppointmentItem) => new Date(item.startTime).getTime();
    result.upcoming.sort((a, b) => time(a) - time(b));
    result.past.sort((a, b) => time(b) - time(a));
    result.done.sort((a, b) => time(b) - time(a));
    return result;
  }, [items]);

  const needle = term.normalize("NFC").toLowerCase().trim();
  const list = groups[tab].filter((item) =>
    [item.name, item.mail, item.topic, item.jobTitle].some((value) =>
      (value || "").normalize("NFC").toLowerCase().includes(needle),
    ),
  );

  const { locale } = getCurrentLocale();
  const day = new Intl.DateTimeFormat(locale, { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" });
  const hour = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hour12: false });

  const tabs: [Tab, string][] = [
    ["upcoming", t("fAppt.upcoming")],
    ["past", t("agenda.past")],
    ["done", t("fAppt.done")],
  ];

  return (
    <div className="container py-8 lg:py-10">
      <WorkspaceHeader photo="about" title={title} lead={t("ws.lead.appointments")} />

      <div role="group" aria-label={t("common.status")} className="mt-5 flex flex-wrap gap-1 border-b border-border">
        {tabs.map(([key, label]) => (
          <button
            key={key}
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
            <span>{label}</span>
            <span className={cn("rounded-full px-2 py-0.5 text-xs", tab === key ? "bg-primary-50 text-primary-text dark:bg-primary/15" : "bg-muted text-muted-foreground")}>
              {groups[key].length}
            </span>
          </button>
        ))}
      </div>

      {items.length > 0 && (
        <input
          type="search"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label={t("fAppt.searchPh")}
          placeholder={t("fAppt.searchPh")}
          className="mt-4 h-11 w-full max-w-md rounded-lg border border-input bg-card px-3.5 text-[15px] transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
        />
      )}

      <div className="mt-5">
        {state === "loading" ? (
          <div aria-busy="true" className="space-y-3">
            {[0, 1, 2].map((row) => (
              <div key={row} className="skeleton h-28 rounded-2xl" />
            ))}
          </div>
        ) : state === "error" ? (
          <ErrorState onRetry={onRetry} />
        ) : list.length === 0 ? (
          <EmptyState photo="together"
            icon={<CalendarDays className="h-6 w-6" />}
            title={t("fAppt.emptyTitle")}
            description={term ? t("fAppt.noMatch") : undefined}
            action={items.length === 0 ? emptyAction : undefined}
          />
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            {list.map((item) => {
              const date = new Date(item.startTime);
              const valid = !Number.isNaN(date.getTime());
              const link = item.link && /^https?:\/\//i.test(item.link.trim()) ? item.link.trim() : undefined;
              return (
                <li key={item.id} className="grid gap-3 px-4 py-5 transition-colors hover:bg-muted/40 sm:px-5 md:grid-cols-[170px_minmax(0,1fr)_auto] md:gap-6">
                  <p className="text-sm tabular-nums">
                    <span className="block text-xl font-semibold">{valid ? hour.format(date) : "--:--"}</span>
                    {valid && <span className="block">{day.format(date)}</span>}
                    {item.duration ? (
                      <span className="block text-muted-foreground">
                        {t("appt.minutes").replace("{count}", String(item.duration))}
                      </span>
                    ) : null}
                  </p>

                  <div className="min-w-0">
                    <h2 className="break-words text-[17px] font-semibold leading-6 tracking-normal">
                      {item.topic || t("fAppt.defaultTopic")}
                    </h2>
                    {item.description && <p className="mt-1 break-words text-sm">{item.description}</p>}
                    <div className="mt-2 flex min-w-0 items-center gap-2.5 text-[13px]">
                      <CompanyLogo fit="cover" src={item.image} name={item.name} size="sm" className="rounded-full" />
                      <span className="min-w-0">
                        <span className="block font-medium">{item.name}</span>
                        <span className="block break-all text-muted-foreground">{item.mail}</span>
                      </span>
                    </div>
                    <p className="mt-2 flex flex-wrap gap-x-4 text-[13px] text-muted-foreground">
                      <span>{link ? t("appt.online") : t("appt.offline")}</span>
                      {item.jobId && item.jobTitle && (
                        <Link to={`/jobs/${item.jobId}`} className="text-primary-text hover:underline">
                          {item.jobTitle}
                        </Link>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-start gap-2 md:max-w-[190px] md:justify-end">
                    {link && tab === "upcoming" && (
                      <Button asChild size="sm">
                        <a href={link} target="_blank" rel="noopener noreferrer">
                          {t("fAppt.join")}
                        </a>
                      </Button>
                    )}
                    {actions?.(item)}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export default AppointmentAgenda;
