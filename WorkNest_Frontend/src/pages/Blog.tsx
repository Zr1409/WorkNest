import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, CircleHelp, CreditCard, Mail } from "lucide-react";
import { IconSearch } from "@/components/icons";
import { GuideCard } from "@/components/common/GuideCard";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { useGuides } from "@/hooks/useGuides";
import { AUDIENCE_LABEL, type Guide, type GuideAudience } from "@/config/guides";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

const FILTERS: Array<GuideAudience | ""> = ["", "freelancer", "client"];

/** Bài cho "cả hai bên" hiện ở cả bộ lọc Freelancer lẫn Bên thuê. */
const fitsAudience = (guide: Guide, audience: string) => !audience || guide.audience === audience || guide.audience === "all";

const Blog = () => {
  const { t } = useLanguage();
  const { guides, status, retry } = useGuides();
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const rawAudience = params.get("for") ?? "";
  const audience = FILTERS.includes(rawAudience as GuideAudience) ? rawAudience : "";

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const needle = query.trim().toLocaleLowerCase();
  const matchesText = (guide: Guide) =>
    !needle ||
    [guide.title, guide.lead, ...guide.headings].some((text) => text.toLocaleLowerCase().includes(needle));
  const list = guides.filter((guide) => fitsAudience(guide, audience) && matchesText(guide));

  const links = [
    { to: "/help", label: t("help.title"), icon: CircleHelp },
    { to: "/pricing", label: t("pricing"), icon: CreditCard },
    { to: "/contact", label: t("contact"), icon: Mail },
  ];

  return (
    <div className="bg-background">
      <header className="bg-card">
        <nav aria-label={t("jobs.breadcrumb")} className="container pt-4 text-[13px] text-muted-foreground">
          <ol className="flex gap-2">
            <li>
              <Link to="/" className="hover:text-primary-text">
                {t("home")}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-foreground">
              {t("guide.nav")}
            </li>
          </ol>
        </nav>
        <div className="container pb-2 pt-8 lg:pt-12">
          <h1 className="font-display text-[30px] font-bold leading-[38px] tracking-tight lg:text-[40px] lg:leading-[50px]">
            {t("landing.guides")}
          </h1>
          <p className="mt-2 max-w-[60ch] text-muted-foreground">{t("landing.guidesLead")}</p>
        </div>
        <div className="container flex flex-col gap-3 border-b border-border pt-4 md:flex-row md:items-end md:justify-between">
          <div role="tablist" aria-label={t("blog.audience")} className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {FILTERS.map((value) => {
              const count = guides.filter((guide) => fitsAudience(guide, value)).length;
              const active = audience === value;
              return (
                <button
                  key={value || "all"}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setParam("for", value)}
                  className={cn(
                    "-mb-px inline-flex min-h-12 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-medium transition-colors",
                    active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {value ? t(AUDIENCE_LABEL[value]) : t("common.all")}
                  <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted-foreground">{count}</span>
                </button>
              );
            })}
          </div>
          <label className="relative mb-3 block w-full md:max-w-xs">
            <span className="sr-only">{t("blog.search")}</span>
            <IconSearch size={16} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(event) => setParam("q", event.target.value)}
              placeholder={t("blog.search")}
              className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm transition-colors focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            />
          </label>
        </div>
      </header>

      <section className="container py-10 lg:py-14">
        <p className="mb-5 text-sm text-muted-foreground" aria-live="polite">
          {status === "loading" ? t("common.loading") : status === "ready" && t("blog.count").replace("{n}", String(list.length))}
        </p>
        {status === "loading" ? null : status !== "ready" ? (
          <ErrorState onRetry={retry} />
        ) : !list.length ? (
          <EmptyState icon={<IconSearch size={24} className="h-6 w-6" />} title={t(guides.length ? "blog.noResults" : "blog.noArticles")} />
        ) : !audience && !needle && list.length > 1 ? (
          <div className="space-y-8">
            <div className="reveal">
              <GuideCard guide={list[0]} wide />
            </div>
            <div className={cn("grid gap-6 sm:grid-cols-2", list.length > 3 && "lg:grid-cols-3")}>
              {list.slice(1).map((guide) => (
                <div key={guide.slug} className="reveal">
                  <GuideCard guide={guide} />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((guide) => (
              <div key={guide.slug} className="reveal">
                <GuideCard guide={guide} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="blog-more-help" className="container pb-14 lg:pb-20">
        <div className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-card sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <h2 id="blog-more-help" className="text-lg font-bold text-foreground">
            {t("blog.moreHelp")}
          </h2>
          <ul className="flex flex-wrap gap-3">
            {links.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-border px-4 text-sm font-medium text-foreground transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {label}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};

export default Blog;
