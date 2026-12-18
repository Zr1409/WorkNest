import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Minus, Plus, X } from "lucide-react";
import { IconBriefcase, IconProfile, IconSearch, IconSecurity } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/EmptyState";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

/** Trung tâm trợ giúp kiêm FAQ: tìm trước, duyệt theo vai trò sau. Nội dung tĩnh, khớp hành vi hiện tại. */
const Help = () => {
  const { t } = useLanguage();
  const [term, setTerm] = useState("");
  const [openKey, setOpenKey] = useState<string | null>(null);

  const groups = [
    {
      id: "freelancer",
      icon: IconProfile,
      title: t("help.forFreelancer"),
      items: [
        { key: "apply", q: t("help.apply.q"), a: t("help.apply.a"), to: "/jobs", link: t("jobs") },
        { key: "cv", q: t("help.cv.q"), a: t("help.cv.a"), to: "/settingsfreelancer?tab=cv", link: t("cv.heading") },
        { key: "track", q: t("help.track.q"), a: t("help.track.a"), to: "/applications", link: t("nav.appliedJobs") },
      ],
    },
    {
      id: "client",
      icon: IconBriefcase,
      title: t("help.forClient"),
      items: [
        { key: "post", q: t("help.post.q"), a: t("help.post.a"), to: "/client/post-job", link: t("nav.postJob") },
        { key: "choose", q: t("help.choose.q"), a: t("help.choose.a"), to: "/client/posted-jobs", link: t("nav.managePosts") },
        { key: "pay", q: t("help.pay.q"), a: t("help.pay.a"), to: "/client/orders", link: t("orders.title") },
      ],
    },
    {
      id: "account",
      icon: IconSecurity,
      title: t("help.forAccount"),
      items: [
        { key: "password", q: t("help.password.q"), a: t("help.password.a"), to: "/forgot-password", link: t("help.password.link") },
        { key: "contact", q: t("help.contact.q"), a: t("help.contact.a"), to: "/contact", link: t("contact") },
      ],
    },
  ];

  const popularQuestions = [
    groups[0].items[0],
    groups[1].items[0],
    groups[1].items[2],
    groups[2].items[0],
  ];

  const needle = term.normalize("NFC").toLowerCase().trim();
  const shown = groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => `${item.q} ${item.a}`.normalize("NFC").toLowerCase().includes(needle)),
    }))
    .filter((group) => group.items.length > 0);

  const jumpToQuestion = (key: string) => {
    setTerm("");
    setOpenKey(key);
    requestAnimationFrame(() => {
      document.getElementById(`faq-${key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  return (
    <div className="bg-background">
      <header className="border-b border-border bg-card">
        <nav aria-label={t("jobs.breadcrumb")} className="container pt-5 text-[13px] text-muted-foreground">
          <ol className="flex items-center gap-2">
            <li>
              <Link to="/" className="transition-colors hover:text-primary-text">
                {t("home")}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-foreground">
              {t("help.title")}
            </li>
          </ol>
        </nav>
        <div className="container max-w-3xl pb-12 pt-10 text-center lg:pb-14 lg:pt-14">
          <h1 className="font-display text-[30px] font-bold leading-[38px] tracking-tight text-foreground lg:text-[40px] lg:leading-[50px]">
            {t("help.heading")}
          </h1>
          <p className="mx-auto mt-3 max-w-[56ch] text-muted-foreground">{t("help.lead")}</p>
          <div className="relative mx-auto mt-7 max-w-xl">
            <IconSearch
              size={18}
              className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              aria-label={t("help.search")}
              placeholder={t("help.search")}
              className="h-14 w-full rounded-xl border border-input bg-card pl-11 pr-11 text-[15px] text-foreground shadow-card placeholder:text-muted-foreground focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
            />
            {term && (
              <button
                type="button"
                onClick={() => setTerm("")}
                aria-label={t("help.clearSearch")}
                className="absolute right-3 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary-50 hover:text-primary-text"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          {!needle && (
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <span className="text-xs font-medium text-muted-foreground">{t("help.popular")}</span>
              {popularQuestions.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => jumpToQuestion(item.key)}
                  className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/45 hover:bg-primary-50 hover:text-primary-text"
                >
                  {item.q}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <div className="container py-10 lg:py-14">
        {!needle && (
          <ul className="mb-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map(({ icon: Icon, ...group }, index) => (
              <li key={group.id} className="stagger-item" style={{ "--i": index } as React.CSSProperties}>
                <a
                  href={`#help-${group.id}`}
                  className="card-lift group flex h-full flex-col rounded-2xl border border-border bg-card p-6 shadow-card transition-colors hover:border-primary/45 hover:shadow-card-hover"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-text transition-colors group-hover:bg-primary group-hover:text-primary-foreground dark:bg-primary/15">
                    <Icon size={22} className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="mt-5 text-[13px] text-muted-foreground">
                    {t("help.count").replace("{n}", String(group.items.length))}
                  </span>
                  <span className="mt-1 text-lg font-bold text-foreground group-hover:text-primary-text">{group.title}</span>
                  <span className="mt-1 text-sm leading-6 text-muted-foreground">{group.items.map((item) => item.link).join(" · ")}</span>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary-text">
                    {t("guide.more")}
                    <ArrowRight className="h-4 w-4 transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}

        <div className="mx-auto max-w-3xl">
          {!needle && (
            <h2 className="mb-8 text-center font-display text-[26px] font-bold leading-9 tracking-tight text-foreground lg:text-[30px]">
              {t("help.faq")}
            </h2>
          )}
          {shown.length === 0 ? (
            <EmptyState
              icon={<IconSearch size={24} className="h-6 w-6" />}
              title={t("help.none")}
              action={
                <Button asChild>
                  <Link to="/contact">{t("contact")}</Link>
                </Button>
              }
            />
          ) : (
            shown.map((group) => (
              <section key={group.id} id={`help-${group.id}`} className="mb-10 scroll-mt-24">
                <h3 className="mb-4 text-lg font-bold text-foreground">{group.title}</h3>
                <div className="space-y-3">
                  {group.items.map((item) => {
                    const isOpen = Boolean(needle) || openKey === item.key;
                    const panelId = `faq-panel-${item.key}`;
                    return (
                      <div
                        key={item.key}
                        id={`faq-${item.key}`}
                        className={cn(
                          "rounded-xl border bg-card transition-colors",
                          isOpen
                            ? "border-primary/35 bg-primary-50/40 shadow-xs dark:bg-primary/10"
                            : "border-border hover:border-primary/30",
                        )}
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={panelId}
                          onClick={() => setOpenKey(isOpen && !needle ? null : item.key)}
                          className="flex min-h-14 w-full items-center justify-between gap-4 rounded-xl px-5 py-3.5 text-left font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
                        >
                          <span>{item.q}</span>
                          {isOpen ? (
                            <Minus className="h-5 w-5 shrink-0 text-primary-text" aria-hidden="true" />
                          ) : (
                            <Plus className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                          )}
                        </button>
                        {isOpen && (
                          <div id={panelId} className="px-5 pb-4">
                            <p className="max-w-[72ch] text-[15px] leading-6 text-muted-foreground">{item.a}</p>
                            <Link
                              to={item.to}
                              className="mt-3 inline-flex min-h-9 items-center text-sm font-semibold text-primary-text hover:underline"
                            >
                              {item.link} →
                            </Link>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}

          <aside className="mt-6 flex flex-col items-start gap-4 rounded-2xl bg-ink p-6 text-white shadow-card sm:flex-row sm:items-center sm:justify-between sm:p-8">
            <div>
              <p className="text-lg font-bold">{t("help.contact.q")}</p>
              <p className="mt-1 text-sm text-ink-soft">{t("contact.lead")}</p>
            </div>
            <Button asChild size="lg">
              <Link to="/contact">{t("contact")}</Link>
            </Button>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default Help;
