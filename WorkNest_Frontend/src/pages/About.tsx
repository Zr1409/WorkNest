import { useCallback } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import { IconCv, IconSecurity, IconWallet } from "@/components/icons";
import api from "@/api/axiosConfig";
import { AnimatedCounter } from "@/components/common/AnimatedCounter";
import { useBlock } from "@/hooks/useBlock";
import { fetchFreelancers } from "@/services/freelancerFetch";
import { Button } from "@/components/ui/button";
import { Photo } from "@/components/common/Photo";
import type { PhotoName } from "@/config/assets";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface OpenJob {
  remainingTimeInHours?: number | null;
  client?: { id?: number } | null;
}

const rows = (body: unknown): unknown[] => {
  const data = Array.isArray(body) ? body : (body as { data?: unknown } | null)?.data;
  return Array.isArray(data) ? data : [];
};

/**
 * Số liệu nền tảng đọc từ API công khai (cùng cách đếm với trang chủ và danh bạ).
 * Mỗi nguồn lỗi thì chỉ bỏ số đó; số 0 không hiện để không giống dữ liệu thật bị thiếu.
 */
async function loadNumbers() {
  const [jobs, people, categories] = await Promise.allSettled([
    api.get("/v1/jobs?freelancerId=0").then(rows),
    fetchFreelancers().then(rows),
    api.get("/v1/categories").then(rows),
  ]);
  const open =
    jobs.status === "fulfilled"
      ? (jobs.value as OpenJob[]).filter((job) => job.remainingTimeInHours == null || job.remainingTimeInHours > 0)
      : null;
  return {
    jobs: open?.length ?? 0,
    companies: open ? new Set(open.map((job) => job.client?.id).filter(Boolean)).size : 0,
    people:
      people.status === "fulfilled"
        ? (people.value as { status?: string }[]).filter((item) => item.status === "Hoạt động").length
        : 0,
    fields: categories.status === "fulfilled" ? categories.value.length : 0,
  };
}

/** Dải ảnh so le kiểu Freeio about: ảnh minh họa trong bộ ảnh của dự án, không phải ảnh người dùng thật. */
const GALLERY: Array<{ name: PhotoName; className: string }> = [
  { name: "candidate", className: "h-48 sm:h-60 lg:h-64" },
  { name: "hero", className: "h-60 sm:h-72 lg:h-[340px]" },
  { name: "freelancers", className: "hidden h-64 md:block lg:h-72" },
  { name: "about", className: "hidden h-56 md:block lg:h-64" },
];

/** Giới thiệu: chỉ mô tả việc sản phẩm làm được. Không có nhân sự hay danh hiệu chưa xác minh; số liệu đọc từ API. */
const About = () => {
  const { t } = useLanguage();
  const { isLoggedIn } = useAuth();
  const [numbers] = useBlock(useCallback(loadNumbers, []));
  const figures = [
    { label: t("landing.statJobs"), value: numbers.data?.jobs ?? 0 },
    { label: t("landing.statCompanies"), value: numbers.data?.companies ?? 0 },
    { label: t("landing.statPeople"), value: numbers.data?.people ?? 0 },
    { label: t("landing.statFields"), value: numbers.data?.fields ?? 0 },
  ];
  const shownFigures = numbers.state === "loading" ? figures : figures.filter((item) => item.value > 0);

  const steps = [t("about.step.post"), t("about.step.apply"), t("about.step.project"), t("about.step.review")];
  const facts = [
    { icon: IconWallet, title: t("about.money"), body: t("about.moneyBody") },
    { icon: IconCv, title: t("about.cv"), body: t("about.cvBody") },
    { icon: IconSecurity, title: t("about.choice"), body: t("about.choiceBody") },
  ];
  const pillars = [
    {
      label: t("about.p.mission"),
      title: t("about.p.missionTitle"),
      body: t("about.p.missionBody"),
    },
    {
      label: t("about.p.vision"),
      title: t("about.p.visionTitle"),
      body: t("about.p.visionBody"),
    },
    {
      label: t("about.p.values"),
      title: t("about.p.valuesTitle"),
      body: t("about.p.valuesBody"),
    },
  ];

  return (
    <div className="bg-background">
      <div className="border-b border-border bg-card">
        <nav aria-label={t("jobs.breadcrumb")} className="container pt-5 text-[13px] text-muted-foreground">
          <ol className="flex items-center gap-2">
            <li>
              <Link to="/" className="transition-colors hover:text-primary-text">
                {t("home")}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="font-medium text-foreground">
              {t("footer.aboutWorkNest")}
            </li>
          </ol>
        </nav>

        <div className="container grid grid-cols-2 items-end gap-3 pt-8 sm:gap-5 md:grid-cols-4">
          {GALLERY.map(({ name, className }, index) => (
            <Photo
              key={name}
              name={name}
              priority={index < 2}
              sizes="(min-width: 768px) 25vw, 50vw"
              className={cn("hero-enter w-full overflow-hidden rounded-2xl border border-border/60 shadow-card", className)}
            />
          ))}
        </div>

        <section className="container grid gap-8 py-14 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <div>
            <span className="inline-flex items-center rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-text">
              {t("about.p.tagline")}
            </span>
            <h1 className="mt-4 font-display text-[30px] font-bold leading-[38px] tracking-tight text-foreground lg:text-[40px] lg:leading-[50px]">
              {t("about.heading")}
            </h1>
            <p className="mt-4 max-w-[54ch] text-[16px] leading-7 text-muted-foreground">{t("about.lead")}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" className="gap-2">
                <Link to={isLoggedIn ? "/jobs" : "/register"}>
                  {t(isLoggedIn ? "home.cta.findJobs" : "register")}
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/pricing">{t("pricing")}</Link>
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-background p-6 shadow-card sm:p-7">
            <h2 className="text-[18px] font-bold text-foreground">{t("about.path")}</h2>
            <ol className="mt-5 space-y-4">
              {steps.map((text, index) => (
                <li key={text} className="flex items-start gap-3.5 text-[15px] leading-6 text-foreground/90">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold tabular-nums text-primary-foreground">
                    {index + 1}
                  </span>
                  <span className="pt-0.5">{text}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>

      {/* Sứ mệnh · Tầm nhìn · Giá trị cốt lõi */}
      <section className="container py-14 lg:py-16">
        <div className="grid gap-5 md:grid-cols-3">
          {pillars.map((pillar) => (
            <div
              key={pillar.label}
              className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-card transition-colors hover:border-primary/40"
            >
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-text">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {pillar.label}
              </span>
              <h2 className="mt-4 text-lg font-bold text-foreground">{pillar.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{pillar.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Khối tách đôi kiểu Freeio: bên trái nền xanh rất nhạt với 3 trụ cột tính năng, bên phải ảnh */}
      <section className="grid border-y border-border lg:grid-cols-2">
        <div className="bg-primary-50 px-4 py-14 dark:bg-primary/10 sm:px-8 lg:py-20 lg:pl-[max(1rem,calc(100%-640px+1rem))] lg:pr-16">
          <h2 className="max-w-[20ch] font-display text-[28px] font-bold leading-9 tracking-tight text-foreground lg:text-[34px] lg:leading-[42px]">
            {t("about.expect")}
          </h2>
          <ul className="mt-8 space-y-7">
            {facts.map(({ icon: Icon, title, body }, index) => (
              <li key={title} className="reveal flex gap-4" style={{ "--i": index } as CSSProperties}>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-primary-text shadow-xs">
                  <Icon size={22} className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[17px] font-semibold text-foreground">{title}</span>
                  <span className="mt-1 block max-w-[52ch] text-[15px] leading-6 text-muted-foreground">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <Photo name="together" sizes="(min-width: 1024px) 50vw, 100vw" className="hidden min-h-[420px] lg:block" />
      </section>

      {numbers.state !== "error" && shownFigures.length > 0 && (
        <section aria-labelledby="about-numbers" className="border-b border-border bg-card py-14 lg:py-16">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <h2 id="about-numbers" className="font-display text-[26px] font-bold leading-9 tracking-tight text-foreground">
                {t("about.numbers")}
              </h2>
              <p className="mt-2 text-muted-foreground">{t("about.numbersLead")}</p>
            </div>
            <dl className="mt-10 grid grid-cols-2 gap-5 text-center lg:grid-cols-4">
              {shownFigures.map(({ label, value }) => (
                <div key={label} className="flex flex-col-reverse rounded-2xl border border-border bg-background p-6 shadow-xs">
                  <dt className="mt-2 text-[14px] font-medium text-muted-foreground">{label}</dt>
                  <dd className="font-display text-[36px] font-bold leading-none tracking-tight tabular-nums text-primary-text lg:text-[44px]">
                    <AnimatedCounter value={numbers.state === "ready" ? value : null} loading={numbers.state === "loading"} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      <section className="container py-14 lg:py-20">
        <div className="flex flex-col items-start gap-6 rounded-2xl bg-ink p-8 text-white shadow-card md:flex-row md:items-center md:justify-between lg:p-12">
          <div className="max-w-[44ch]">
            <p className="font-display text-2xl font-bold leading-8 lg:text-[28px] lg:leading-9">{t("about.lead")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg">
              <Link to="/jobs">{t("jobs")}</Link>
            </Button>
            {isLoggedIn ? (
              <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white">
                <Link to="/services">{t("services.title")}</Link>
              </Button>
            ) : (
              <Button asChild size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white">
                <Link to="/register">{t("register")}</Link>
              </Button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default About;
