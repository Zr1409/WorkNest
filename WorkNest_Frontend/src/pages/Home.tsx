import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useInView } from "framer-motion";
import {
  Briefcase,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Check,
} from "lucide-react";
import type { ComponentType, CSSProperties } from "react";
import {
  IconApplicants,
  IconBriefcase,
  IconCategory,
  IconCompany,
  IconLocation,
  IconSearch,
  type WnIconProps,
} from "@/components/icons";
import api from "@/api/axiosConfig";
import SEO, { SITE_URL } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BRAND_NAME } from "@/components/common/Logo";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { EmployerCard } from "@/components/common/EmployerCard";
import { DemoNotice } from "@/components/common/DemoNotice";
import { FeedPost } from "@/components/community/FeedPost";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { GuideCard } from "@/components/common/GuideCard";
import { JobCard } from "@/components/common/JobCard";
import { SectionHeading } from "@/components/common/SectionHeading";
import { Carousel } from "@/components/common/Carousel";
import { RatingStars } from "@/components/common/RatingStars";
import { Photo } from "@/components/common/Photo";
import { AnimatedCounter } from "@/components/common/AnimatedCounter";
import { photoForCategory } from "@/config/assets";
import { FIELD_ICONS } from "@/config/categoryIcons";
import type { PhotoName } from "@/config/assets";
import { useGuides } from "@/hooks/useGuides";
import type { ActiveClient } from "@/api/clientsService";
import { useEmployerDirectory } from "@/hooks/useEmployerDirectory";
import { postFromJob } from "@/lib/feed";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage } from "@/contexts/LanguageContext";
import { useDirectories } from "@/hooks/useDirectories";
import { useHeroMotion } from "@/hooks/useHeroMotion";
import { useHomeBanners } from "@/hooks/useHomeBanners";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import { formatPrice, formatPriceRange } from "@/lib/currency";
import { provinceOf } from "@/lib/jobSearch";
import { fetchFreelancers } from "@/services/freelancerFetch";
import { cn, formatRemainingTime } from "@/lib/utils";

interface Job {
  id: number;
  title: string;
  description?: string;
  companyName?: string;
  companyImage?: string;
  companyAddress?: string;
  categoryName?: string;
  fromPrice: number;
  toPrice: number;
  skillName?: string[];
  createdAt: string;
  createdTimeFormatted?: string;
  remainingTimeFormatted?: string;
  remainingTimeInHours?: number;
  client?: { id: number };
}

interface Category {
  id: number;
  categoryTitle: string;
}

/** Hai API trả cùng các trường này: gợi ý cho bên thuê và danh bạ công khai. */
interface Person {
  id: number;
  name: string;
  avatar?: string;
  title?: string;
  categoryName?: string;
  skills?: string[];
  hourlyRate?: number;
  rating?: number;
  status?: string;
}

interface Field {
  name: string;
  total: number;
  kind?: PhotoName;
}

type Intent = "work" | "hire";

type Load = "loading" | "ready" | "error";

function readUser(): { freelancerId?: number; clientId?: number } {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}") ?? {};
  } catch {
    return {};
  }
}

const isOpen = (job: Job) => job.remainingTimeInHours == null || job.remainingTimeInHours > 0;

const Home = () => {
  const { language, t } = useLanguage();
  const { isLoggedIn } = useAuth();
  const { slides, logos, skip } = useHomeBanners();
  const { guides } = useGuides(3);
  const { saved, toggle, canSave } = useSavedJobs();
  const { sampleCompany } = useEmployerDirectory();
  const show = useDirectories();
  const isClient = show.role === "CLIENT";
  const [user] = useState(readUser);

  const [load, setLoad] = useState<Load>("loading");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [featured, setFeatured] = useState<Job[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [originalCategories, setOriginalCategories] = useState<Category[]>([]);
  const [clients, setClients] = useState<ActiveClient[]>([]);
  const [recommended, setRecommended] = useState<Job[]>([]);
  const [suitable, setSuitable] = useState<Person[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [latestCategory, setLatestCategory] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const list = (path: string, headers?: Record<string, string>) =>
      api.get(path, { headers }).then((res: { data?: unknown }) => (Array.isArray(res.data) ? res.data : []));

    const loadHome = async () => {
      setLoad("loading");
      setLatestCategory("");
      // Chỉ danh sách việc là bắt buộc. Các khối phụ lỗi thì ẩn, không kéo sập cả trang.
      const [all, top, cats, original, clientList, rec, suited, directory] = await Promise.allSettled([
        list("/v1/jobs?freelancerId=0"),
        list("/v1/jobs/top-6"),
        list("/v1/categories"),
        // API dịch tên lĩnh vực, nên cần bản tiếng Việt để chọn đúng ảnh theo id.
        list("/v1/categories", { "X-Lang": "vi" }),
        list("/v1/clients/active"),
        user.freelancerId ? list(`/v1/jobs/recommended/${user.freelancerId}`) : Promise.resolve([]),
        user.clientId ? list(`/v1/freelancers/clients/${user.clientId}/job-category-freelancers`) : Promise.resolve([]),
        fetchFreelancers(),
      ]);
      if (!active) return;
      if (all.status === "rejected") {
        setLoad("error");
        return;
      }
      setJobs(all.value.filter(isOpen));
      if (top.status === "fulfilled") setFeatured(top.value.filter(isOpen));
      if (cats.status === "fulfilled") setCategories(cats.value);
      if (original.status === "fulfilled") setOriginalCategories(original.value);
      if (clientList.status === "fulfilled") setClients(clientList.value);
      if (rec.status === "fulfilled") setRecommended(rec.value.filter(isOpen));
      if (suited.status === "fulfilled") setSuitable(suited.value);
      if (directory.status === "fulfilled" && Array.isArray(directory.value.data)) {
        // Cùng điều kiện với trang /freelancers để con số khớp khi bấm vào.
        setPeople((directory.value.data as Person[]).filter((person) => person.status === "Hoạt động"));
      }
      setLoad("ready");
    };

    loadHome();
    return () => {
      active = false;
    };
  }, [language, reloadKey, user]);

  const newest = useMemo(
    () => [...jobs].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [jobs],
  );
  const featuredList = useMemo(() => (featured.length ? featured : newest).slice(0, 6), [featured, newest]);

  // Đếm từ chính các việc đang mở, để số hiển thị khớp với kết quả khi bấm vào.
  const fields = useMemo<Field[]>(() => {
    const count = new Map<string, number>();
    jobs.forEach((j) => j.categoryName && count.set(j.categoryName, (count.get(j.categoryName) ?? 0) + 1));
    const kinds = new Map<string, PhotoName | undefined>();
    categories.forEach((category) => {
      const original = originalCategories.find((item) => item.id === category.id);
      kinds.set(category.categoryTitle, photoForCategory(original?.categoryTitle));
    });
    const names = new Set([...categories.map((c) => c.categoryTitle), ...count.keys()]);
    return [...names]
      .map((name) => ({ name, total: count.get(name) ?? 0, kind: kinds.get(name) }))
      .sort((a, b) => b.total - a.total);
  }, [categories, jobs, originalCategories]);

  const skills = useMemo(() => {
    const count = new Map<string, number>();
    jobs.forEach((job) => job.skillName?.forEach((name) => count.set(name, (count.get(name) ?? 0) + 1)));
    return [...count].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name]) => name);
  }, [jobs]);

  const latest = useMemo(() => {
    const featuredIds = new Set(featuredList.map((j) => j.id));
    return newest
      .filter((j) => (latestCategory ? j.categoryName === latestCategory : !featuredIds.has(j.id)))
      .slice(0, 5);
  }, [featuredList, latestCategory, newest]);

  const hiring = useMemo(
    () =>
      clients
        .filter((c) => c.companies?.length)
        .map((c) => ({
          client: c,
          open: jobs.filter((j) => j.client?.id === c.clientId).length,
        }))
        .filter((c) => c.open > 0)
        .sort((a, b) => b.open - a.open),
    [clients, jobs],
  );

  const shownPeople = useMemo(() => {
    const source = suitable.length ? suitable : [...people].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return source.slice(0, 8);
  }, [people, suitable]);

  // Đầu trang không lặp lại những người ở khối Freelancer bên dưới
  const boardPeople = useMemo(() => {
    const below = new Set(shownPeople.map((person) => person.id));
    return [...people].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0)).filter((person) => !below.has(person.id)).slice(0, 4);
  }, [people, shownPeople]);

  // Bốn công ty khác nhau. Tên thương hiệu thật trong dữ liệu mẫu không lên đầu trang, kẻo bị hiểu là đối tác
  const boardJobs = useMemo(() => {
    const seen = new Set<string>();
    return newest
      .filter((job) => {
        const name = job.companyName ?? String(job.id);
        if (seen.has(name) || sampleCompany(job.companyImage)?.brandId) return false;
        seen.add(name);
        return true;
      })
      .slice(0, 4);
  }, [newest, sampleCompany]);

  const places = useMemo(
    () => [...new Set(jobs.map((j) => provinceOf(j.companyAddress)).filter(Boolean) as string[])].sort(),
    [jobs],
  );

  const retry = useCallback(() => setReloadKey((k) => k + 1), []);

  const card = (job: Job, variant: "row" | "card") => (
    <JobCard
      key={job.id}
      variant={variant}
      id={job.id}
      title={job.title}
      companyName={job.companyName}
      companyLogo={job.companyImage}
      location={job.companyAddress}
      postedAt={job.createdTimeFormatted}
      deadline={
        job.remainingTimeFormatted
          ? t("jobs.timeLeft").replace("{time}", formatRemainingTime(job.remainingTimeFormatted, language))
          : undefined
      }
      skills={job.skillName}
      minBudget={job.fromPrice}
      maxBudget={job.toPrice}
      isSaved={saved.has(job.id)}
      onToggleSave={canSave ? toggle : undefined}
    />
  );

  const jobList = (list: Job[], variant: "row" | "card") => {
    if (load === "loading") return <JobsSkeleton variant={variant} />;
    if (load === "error") return <ErrorState onRetry={retry} />;
    if (!list.length) return <EmptyState title={t("home.featured.emptyTitle")} description={t("home.featured.emptyDesc")} />;
    return variant === "card" ? (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 xl:grid-cols-3">{list.map((job) => card(job, variant))}</div>
    ) : (
      <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {list.map((job) => card(job, variant))}
      </div>
    );
  };

  const description = t("meta.homeDescription").replace("{brand}", BRAND_NAME);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    url: `${SITE_URL}/`,
    name: BRAND_NAME,
    description,
    potentialAction: {
      "@type": "SearchAction",
      target: `${SITE_URL}/jobs?keyword={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <div className="bg-background">
      <SEO
        title={`${BRAND_NAME} - ${t("meta.homeTitle")}`}
        description={description}
        keywords={t("meta.homeKeywords")}
        canonicalUrl="/"
        jsonLd={jsonLd}
      />

      <Hero
        slides={slides}
        skip={skip}
        places={places}
        skills={skills}
        loading={load === "loading"}
        jobs={boardJobs}
        people={boardPeople}
        canWork={!isClient}
        canHire={show.freelancers}
      />

      {load !== "error" && (
        <Figures
          loading={load === "loading"}
          items={[
            { value: jobs.length, label: t("landing.statJobs"), to: "/jobs", icon: IconBriefcase },
            ...(show.employers ? [{ value: hiring.length, label: t("landing.statCompanies"), to: "/companies", icon: IconCompany }] : []),
            ...(show.freelancers ? [{ value: people.length, label: t("landing.statPeople"), to: "/freelancers", icon: IconApplicants }] : []),
            { value: fields.length, label: t("landing.statFields"), to: "/jobs", icon: IconCategory },
          ]}
        />
      )}

      {isClient && shownPeople.length > 0 && <People people={shownPeople} matched={suitable.length > 0} />}

      {load !== "error" && (load === "loading" || fields.length > 0) && (
        <Fields fields={fields} loading={load === "loading"} forClient={isClient} />
      )}

      <section id="top-jobs" className="border-y border-border bg-card py-14 lg:py-20">
        <div className="container space-y-7">
          <SectionHeading
            overline={t("eyebrow.featured")}
            title={t("home.board.featured")}
            description={t("landing.featuredLead")}
            actionHref="/jobs"
            actionLabel={t("home.categories.viewAll")}
          />
          {featuredList.some((job) => sampleCompany(job.companyImage)) && <DemoNotice />}
          {jobList(featuredList, "card")}
        </div>
      </section>

      {Boolean(user.freelancerId) && recommended.length > 0 && (
        <section id="recommended-jobs" className="container space-y-6 pt-14 lg:pt-20">
          <SectionHeading overline={t("eyebrow.recommended")} title={t("home.recommended.title")} description={t("home.recommended.desc")} />
          {jobList(recommended.slice(0, 4), "row")}
        </section>
      )}

      <div className="container py-14 lg:py-20">
        <section id="latest-jobs" className="min-w-0 space-y-4">
          <SectionHeading overline={t("eyebrow.latest")} title={t("home.board.latest")} actionHref="/jobs" actionLabel={t("home.categories.viewAll")} />
          <div className="flex overflow-x-auto border-b border-border [scrollbar-width:none]" role="group" aria-label={t("home.board.byField")}>
            {["", ...fields.filter((f) => f.total > 0).slice(0, 4).map((f) => f.name)].map((name) => (
              <button
                key={name || "all"}
                type="button"
                aria-pressed={latestCategory === name}
                onClick={() => setLatestCategory(name)}
                className={cn(
                  "min-h-[44px] shrink-0 border-b-2 px-3 text-sm font-medium transition-colors",
                  latestCategory === name
                    ? "border-primary text-primary-text"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {name || t("common.all")}
              </button>
            ))}
          </div>
          {jobList(latest, "row")}
        </section>

      </div>

      {show.employers && <Employers hiring={hiring} />}

      {!isClient && show.freelancers && shownPeople.length > 0 && <People people={shownPeople} matched={suitable.length > 0} />}

      {show.employers && newest.length > 0 && <CommunityPreview jobs={newest} />}
      <TwoSides showWork={!isClient} showHire={show.freelancers} />
      <Steps />

      {guides.length > 0 && (
        <section id="guides" className="container space-y-7 py-14 lg:py-20">
          <SectionHeading overline={t("eyebrow.guides")} title={t("landing.guides")} description={t("landing.guidesLead")} actionHref="/blog" />
          <div className="grid gap-5 md:grid-cols-3">
            {guides.map((guide) => (
              <div key={guide.slug} className="reveal">
                <GuideCard guide={guide} />
              </div>
            ))}
          </div>
        </section>
      )}

      <ClosingCta isLoggedIn={isLoggedIn} isClient={isClient} logos={logos} skip={skip} />
    </div>
  );
};

type HomeMedia = ReturnType<typeof useHomeBanners>;

interface HeroProps extends Pick<HomeMedia, "slides" | "skip"> {
  places: string[];
  skills: string[];
  loading: boolean;
  jobs: Job[];
  people: Person[];
  canWork: boolean;
  canHire: boolean;
}

const SLIDE_MS = 5000;
const bannerMotion = {
  enter: (direction: number) => ({ x: direction > 0 ? "100%" : "-100%" }),
  center: { x: "0%" },
  exit: (direction: number) => ({ x: direction > 0 ? "-100%" : "100%" }),
};

function Hero({ slides, skip, places, skills, loading, jobs, people, canWork, canHire }: HeroProps) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [intent, setIntent] = useState<Intent>(canWork ? "work" : "hire");
  const [keyword, setKeyword] = useState("");
  const [place, setPlace] = useState("");
  const work = intent === "work";
  const both = canWork && canHire;
  const [selected, setSelected] = useState("");
  const [direction, setDirection] = useState(1);
  const slide = Math.max(0, slides.findIndex(image => image.src === selected));
  const current = slides[slide];
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [auto, setAuto] = useState(() => !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const paused = hovered || focused || !auto || slides.length < 2;
  const heroRef = useRef<HTMLDivElement>(null);
  useHeroMotion(heroRef);

  const step = (delta: number) => {
    if (slides.length < 2) return;
    setDirection(Math.sign(delta));
    setSelected(slides[(slide + delta + slides.length) % slides.length].src);
  };

  // Logo tải xong hoặc API trả lại cùng danh sách không làm đặt lại bộ đếm.
  const nextSrc = (slides[slide + 1] ?? slides[0])?.src;
  useEffect(() => {
    if (paused || !nextSrc) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      setDirection(1);
      setSelected(nextSrc);
    }, SLIDE_MS);
    return () => window.clearInterval(timer);
  }, [paused, nextSrc]);

  const go = (word: string) => {
    const query = new URLSearchParams();
    if (word.trim()) query.set("keyword", word.trim());
    // Trang freelancer lọc tỉnh bằng khóa province, trang việc bằng location.
    if (place) query.set(work ? "location" : "province", place);
    const search = query.toString();
    navigate(`${work ? "/jobs" : "/freelancers"}${search ? `?${search}` : ""}`);
  };

  return (
    <section className="pb-10 lg:pb-14">
      <div>
        {/* Hero tràn hết chiều ngang (cảm hứng freshnet.in): ảnh thật, lớp phủ navy đặc, chữ lớn hiện theo dòng */}
        <div
          ref={heroRef}
          className="relative isolate overflow-hidden bg-ink"
          onFocusCapture={event => setFocused(!!event.target.closest("form"))}
          onBlurCapture={() => setFocused(false)}
        >
          {/* Ảnh nền đổi lần lượt lồng ở dưới; lớp phủ navy đặc để chữ trắng đủ tương phản (không gradient) */}
          <div
            aria-hidden="true"
            className="hero-photo-settle parallax-layer absolute -inset-6 -z-10"
            style={{ "--depth": -10 } as CSSProperties}
          >
            {current && (
              <AnimatePresence initial={false} custom={direction}>
                <motion.div
                  key={current.src}
                  className="absolute inset-0"
                  custom={direction}
                  variants={bannerMotion}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  transition={{ duration: 0.65, ease: "easeInOut" }}
                >
                  <img
                    src={current.src}
                    srcSet={current.srcSet}
                    sizes="100vw"
                    alt=""
                    className="h-full w-full object-cover"
                    style={{ objectPosition: current.position }}
                    onError={() => skip(current.src)}
                  />
                </motion.div>
              </AnimatePresence>
            )}
            <div className="absolute inset-0 bg-ink/65" />
          </div>

          <div className="container relative grid grid-cols-[minmax(0,1fr)] gap-10 pb-24 pt-14 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end lg:gap-12 lg:pb-28 lg:pt-24">
            <div className="min-w-0 self-center text-white">
              <span className="text-reveal eyebrow eyebrow-on-dark" style={{ "--i": 0 } as CSSProperties}>
                {t(canWork ? "landing.findWork" : "landing.findPeople")}
              </span>
              <h1
                className="text-reveal mt-5 max-w-[17ch] text-balance font-display text-[clamp(1.875rem,9vw,2.375rem)] font-bold leading-[1.08] tracking-[-.035em] text-white [overflow-wrap:anywhere] sm:text-[52px] xl:text-[64px] xl:leading-[1.04]"
                style={{ "--i": 1 } as CSSProperties}
              >
                {t("landing.title")}
              </h1>
              <p
                className="text-reveal mt-6 max-w-[52ch] text-base leading-7 text-white/85 sm:text-lg sm:leading-8"
                style={{ "--i": 2 } as CSSProperties}
              >
                {t(canWork ? "landing.lead" : "landing.leadHire")}
              </p>

              {both && (
                <div
                  className="mt-8 inline-flex gap-1 rounded-full bg-white/15 p-1"
                  role="group"
                  aria-label={t("home.sentence.intentLabel")}
                >
                  {(["work", "hire"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={intent === value}
                      onClick={() => setIntent(value)}
                      className={cn(
                        "min-h-10 rounded-full px-5 text-sm font-semibold transition-colors duration-base",
                        intent === value ? "bg-card text-primary-text shadow-sm" : "text-white/80 hover:text-white",
                      )}
                    >
                      {t(value === "work" ? "landing.findWork" : "landing.findPeople")}
                    </button>
                  ))}
                </div>
              )}

              <form
                role="search"
                onSubmit={(event) => {
                  event.preventDefault();
                  go(keyword);
                }}
                className={cn(
                  "flex flex-col gap-2 rounded-2xl border border-border bg-card p-2 text-foreground shadow-lg md:flex-row md:rounded-full md:pl-3",
                  both ? "mt-4" : "mt-8",
                )}
              >
                <label className="flex min-w-0 items-center gap-2 rounded-full px-3 focus-within:ring-2 focus-within:ring-primary md:flex-[1.5]">
                  <IconSearch size={20} className="h-5 w-5 shrink-0 text-foreground/75" aria-hidden="true" />
                  <span className="sr-only">{t(work ? "landing.keyword" : "landing.keywordPeople")}</span>
                  <input
                    type="search"
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    placeholder={t(work ? "landing.keyword" : "landing.keywordPeople")}
                    className="h-12 w-full min-w-0 bg-transparent text-[15px] placeholder:text-muted-foreground focus-visible:outline-none"
                  />
                </label>
                <label className="flex min-w-0 items-center gap-2 border-t border-border px-3 focus-within:ring-2 focus-within:ring-primary md:flex-1 md:border-l md:border-t-0">
                  <IconLocation size={20} className="h-5 w-5 shrink-0 text-foreground/75" aria-hidden="true" />
                  <span className="sr-only">{t("home.sentence.placeLabel")}</span>
                  <select
                    value={place}
                    onChange={(event) => setPlace(event.target.value)}
                    className="h-12 w-full min-w-0 cursor-pointer truncate bg-card text-[15px] focus-visible:outline-none"
                  >
                    <option value="">{t("landing.anywhere")}</option>
                    {places.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <Button type="submit" size="lg" className="rounded-xl md:rounded-full md:px-8">
                  <IconSearch size={18} accent={false} className="h-[18px] w-[18px]" aria-hidden="true" />
                  {t("Search")}
                </Button>
              </form>

              <div className="mt-5 flex min-h-[44px] flex-wrap items-center gap-2 text-sm">
                {skills.length > 0 && (
                  <>
                    <span className="mr-1 text-white/75">{t("landing.popular")}</span>
                    {skills.map((name) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => go(name)}
                        className="min-h-11 rounded-full border border-white/40 bg-white/10 px-3.5 text-[13px] font-medium text-white transition-colors hover:border-white hover:bg-white hover:text-primary-text"
                      >
                        {name}
                      </button>
                    ))}
                  </>
                )}
              </div>
            </div>

            <div className="relative hidden min-w-0 lg:block">
              <div className="parallax-layer" style={{ "--depth": 10 } as CSSProperties}>
                <div className="layer-reveal">
                  <LiveBoard work={work} loading={loading} jobs={jobs} people={people} />
                </div>
              </div>
            </div>
          </div>

          {slides.length > 1 && (
            <div
              className="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center rounded-full bg-ink/60 px-1 text-white"
              onPointerEnter={event => event.pointerType === "mouse" && setHovered(true)}
              onPointerLeave={() => setHovered(false)}
            >
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label={t("carousel.prev")}
                className="flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              {slides.length > 4 ? (
                <span className="min-w-14 text-center text-sm tabular-nums">{slide + 1} / {slides.length}</span>
              ) : slides.map((image, index) => (
                <button
                  key={image.src}
                  type="button"
                  onClick={() => step(index - slide)}
                  aria-label={[`${index + 1} / ${slides.length}`, image.title].filter(Boolean).join(" · ")}
                  aria-current={index === slide}
                  className="grid size-11 place-items-center rounded-full hover:bg-white/15"
                >
                  <span className={cn("h-2 rounded-full", index === slide ? "w-6 bg-white" : "w-2 bg-white/65")} />
                </button>
              ))}
              <button
                type="button"
                onClick={() => step(1)}
                aria-label={t("carousel.next")}
                className="flex h-11 w-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/15"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={t(auto ? "carousel.pause" : "carousel.play")}
                onClick={() => {
                  if (!auto) setHovered(false);
                  setAuto(value => !value);
                }}
                className="grid size-11 place-items-center rounded-full hover:bg-white/15"
              >
                {auto ? <Pause size={18} aria-hidden /> : <Play size={18} aria-hidden />}
              </button>
            </div>
          )}
        </div>

        {/* Dưới 1024 px: bảng việc mới nằm dưới banner */}
        <div className="container mt-6 lg:hidden">
          <LiveBoard work={work} loading={loading} jobs={jobs} people={people} />
        </div>
      </div>
    </section>
  );
}

interface LiveBoardProps {
  work: boolean;
  loading: boolean;
  jobs: Job[];
  people: Person[];
}

/** Bên phải ô tìm kiếm: bốn mục thật trong database, đổi theo việc người xem đang tìm. */
function LiveBoard({ work, loading, jobs, people }: LiveBoardProps) {
  const { t } = useLanguage();
  if (!loading && !(work ? jobs.length : people.length)) return null;
  const row = "group flex min-h-[76px] items-center gap-3 px-4 py-3 transition-colors hover:bg-accent/50 sm:px-5";

  return (
    <section aria-labelledby="live-board" className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-float">
      <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border/80 bg-surface-sunken/50 px-5">
        <h2 id="live-board" className="text-h4">
          {t(work ? "home.board.latest" : "landing.people")}
        </h2>
        <Link to={work ? "/jobs" : "/freelancers"} className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-primary-text hover:underline">
          {t("common.viewAll")}
        </Link>
      </div>
      <ul className="divide-y divide-border">
        {loading
          ? Array.from({ length: 4 }, (_, index) => (
            <li key={index} className="flex min-h-[76px] items-center gap-3 px-5 py-3">
              <Skeleton className="h-11 w-11 shrink-0" />
              <Skeleton className="h-4 w-2/3" />
            </li>
          ))
          : work
            ? jobs.map((job) => (
              <li key={job.id}>
                <Link to={`/jobs/${job.id}`} className={row}>
                  <CompanyLogo src={job.companyImage} name={job.companyName} className="h-11 w-11 bg-card" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold group-hover:text-primary-text" title={job.title}>
                      {job.title}
                    </span>
                    <span className="block truncate text-caption text-muted-foreground">{job.companyName}</span>
                    <span className="block text-caption font-semibold tabular-nums text-nest-text">
                      {formatPriceRange(job.fromPrice, job.toPrice, { compact: true })}
                    </span>
                  </span>
                </Link>
              </li>
            ))
            : people.map((person) => (
              <li key={person.id}>
                <Link to={`/freelancers/${person.id}`} className={row}>
                  <CompanyLogo src={person.avatar} name={person.name} fit="cover" className="h-11 w-11 rounded-full" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold group-hover:text-primary-text">{person.name}</span>
                    <span className="block truncate text-caption text-muted-foreground">{person.title || person.categoryName}</span>
                    <span className="block text-caption font-semibold tabular-nums text-nest-text">
                      {person.hourlyRate
                        ? `${formatPrice(person.hourlyRate, { compact: true })}${t("common.perHour")}`
                        : t("common.negotiable")}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
      </ul>
    </section>
  );
}

function Figures({
  items,
  loading,
}: {
  items: { value: number; label: string; to: string; icon: ComponentType<WnIconProps> }[];
  loading: boolean;
}) {
  const { t } = useLanguage();
  // Số 0 vì một API phụ bị lỗi trông như số thật, nên chỉ hiện số lớn hơn 0.
  const shown = loading ? items : items.filter((item) => item.value > 0);
  if (!shown.length) return null;

  return (
    <section aria-label={t("landing.figures")} className="border-b border-border bg-card">
      <ul
        className={cn(
          "container grid grid-cols-2 gap-3 py-5 sm:gap-4 lg:py-6",
          shown.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3",
        )}
      >
        {shown.map(({ icon: Icon, ...item }, index) => (
          <li key={item.label} className="stagger-item min-w-0" style={{ "--i": index } as CSSProperties}>
            <Link
              to={item.to}
              className="card-lift group flex h-full items-center gap-3 rounded-xl border border-border bg-background p-3.5 sm:gap-4 sm:p-4"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-text sm:h-12 sm:w-12 dark:bg-primary/15">
                <Icon size={24} className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                {loading ? (
                  <Skeleton className="h-7 w-12" />
                ) : (
                  <AnimatedCounter value={item.value} className="block font-display text-2xl font-bold leading-8 sm:text-[28px]" />
                )}
                <span className="block truncate text-sm text-muted-foreground group-hover:text-primary-text">{item.label}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Mọi lĩnh vực cùng số việc đang mở: quét nhanh, bấm là lọc. */
function Fields({ fields, loading, forClient }: { fields: Field[]; loading: boolean; forClient: boolean }) {
  const { t } = useLanguage();

  return (
    <section id="categories" className="container space-y-6 py-12 lg:py-14">
      <SectionHeading overline={t("eyebrow.fields")} title={t(forClient ? "landing.fieldsHire" : "landing.fields")} description={t("landing.fieldsLead")} />
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        {loading
          ? Array.from({ length: 10 }, (_, index) => (
            <li key={index}>
              <Skeleton className="aspect-[4/3] rounded-xl" />
            </li>
          ))
          : fields.map((field) => {
            const Icon = (field.kind && FIELD_ICONS[field.kind]) || Briefcase;
            return (
              <li key={field.name} className="reveal min-w-0">
                <Link
                  to={`/jobs?category=${encodeURIComponent(field.name)}`}
                  className="card-lift group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card"
                >
                  <span className="relative block aspect-[16/10] overflow-hidden">
                    {field.kind ? (
                      <Photo
                        name={field.kind}
                        sizes="(min-width: 1280px) 240px, (min-width: 768px) 33vw, 50vw"
                        className="h-full w-full"
                        imgClassName="transition-transform duration-slow ease-out-soft motion-safe:group-hover:scale-105"
                      />
                    ) : (
                      <span className="block h-full w-full bg-primary-50" />
                    )}
                    <span className="absolute bottom-2 left-2 flex h-9 w-9 items-center justify-center rounded-lg bg-card/95 text-primary-text shadow-sm">
                      <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
                    </span>
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col justify-between gap-1 p-3 sm:p-3.5">
                    <span className="line-clamp-2 text-sm font-semibold leading-5 group-hover:text-primary-text">{field.name}</span>
                    <span className="block text-caption tabular-nums text-muted-foreground">
                      {t("home.board.jobCount").replace("{n}", String(field.total))}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
      </ul>
    </section>
  );
}

function Employers({ hiring }: { hiring: { client: ActiveClient; open: number }[] }) {
  const { t } = useLanguage();
  const { sampleCompany } = useEmployerDirectory();
  if (!hiring.length) return null;
  const shown = hiring.slice(0, 9);

  return (
    <section id="companies" className="border-t border-border bg-background py-14 lg:py-20">
      <div className="container">
        <SectionHeading
          overline={t("eyebrow.employers")}
          title={t("nav.clients")}
          description={t("landing.companiesLead")}
          actionHref="/companies"
          actionLabel={t("home.board.allCompanies")}
        />
        {shown.some(({ client }) => sampleCompany(client.companies[0].companyImage)) && <DemoNotice className="mt-5" />}
        <Carousel
          label={t("nav.clients")}
          className="mt-6"
          itemClassName="basis-[88%] md:basis-[calc((100%-20px)/2)] xl:basis-[calc((100%-40px)/3)]"
        >
          {shown.map(({ client, open }) => (
            <EmployerCard key={client.clientId} client={client} open={open} />
          ))}
        </Carousel>
      </div>
    </section>
  );
}

function CommunityPreview({ jobs }: { jobs: Job[] }) {
  const { t } = useLanguage();
  // Hai công ty khác nhau, không lặp một bên
  const seen = new Set<string>();
  const posts = jobs
    .flatMap((job) => postFromJob(job) ?? [])
    .filter((post) => !seen.has(post.author.id) && seen.add(post.author.id))
    .slice(0, 2);

  return (
    <section id="community" className="border-t border-border py-14 lg:py-20">
      <div className="container">
        <SectionHeading overline={t("eyebrow.community")} title={t("feed.title")} description={t("feed.lead")} actionHref="/community" actionLabel={t("feed.open")} />
        <div className="mt-7 grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
          {posts.map((post) => (
            <FeedPost key={post.id} item={post} />
          ))}
        </div>
      </div>
    </section>
  );
}

function People({ people, matched }: { people: Person[]; matched: boolean }) {
  const { t } = useLanguage();
  const { samplePerson } = useEmployerDirectory();
  const sampled = people.some((person) => samplePerson(person.avatar));
  const title = t(matched ? "home.suitable.title" : "landing.people");

  return (
    <section id="freelancers" className="border-t border-border bg-card py-14 lg:py-20">
      <div className="container">
        <SectionHeading overline={t("eyebrow.people")} title={title} description={t("landing.peopleLead")} actionHref="/freelancers" actionLabel={t("home.suitable.viewAll")} />
        {sampled && <DemoNotice messageKey="demo.profile" className="mt-4" />}
        <Carousel label={title} className="mt-7">
          {people.map((person) => (
            <Link
              key={person.id}
              to={`/freelancers/${person.id}`}
              data-tilt
              className="card-lift tilt-card group flex h-full flex-col items-center rounded-2xl border border-border bg-background p-6 text-center"
            >
              <CompanyLogo
                fit="cover"
                src={person.avatar}
                name={person.name}
                className="h-24 w-24 shrink-0 rounded-full bg-card text-2xl ring-4 ring-primary-50 transition-[transform,box-shadow] duration-card ease-spring group-hover:ring-primary-100 motion-safe:group-hover:scale-105"
              />
              <span className="mt-4 block w-full truncate text-h4 group-hover:text-primary-text" title={person.name}>
                {person.name}
              </span>
              {(person.title || person.categoryName) && (
                <span className="mt-0.5 block w-full truncate text-sm text-muted-foreground">{person.title || person.categoryName}</span>
              )}
              <span className="mt-2 flex min-h-5 items-center justify-center text-caption text-muted-foreground">
                {person.rating ? <RatingStars rating={person.rating} /> : t("common.noReviews")}
              </span>
              {Boolean(person.skills?.length) && (
                <span className="mt-3 flex flex-wrap justify-center gap-1.5">
                  {person.skills?.slice(0, 3).map((skill) => (
                    <span key={skill} className="rounded-full border border-border/70 bg-muted/60 px-2.5 py-1 text-xs font-medium text-secondary-600 transition-colors duration-micro group-hover:border-primary/25 group-hover:bg-primary-50 group-hover:text-primary-text">
                      {skill}
                    </span>
                  ))}
                </span>
              )}
              <span aria-hidden="true" className="min-h-5 flex-1" />
              <span className="flex w-full items-center justify-between gap-3 border-t border-border pt-4 tabular-nums">
                <span className="text-[15px] font-bold text-nest-text">
                  {person.hourlyRate
                    ? `${formatPrice(person.hourlyRate, { compact: true })}${t("common.perHour")}`
                    : t("common.negotiable")}
                </span>
                <span className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-sm font-semibold text-primary-text transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                  {t("freelancerCard.viewProfile")}
                </span>
              </span>
            </Link>
          ))}
        </Carousel>
      </div>
    </section>
  );
}

function TwoSides({ showWork, showHire }: { showWork: boolean; showHire: boolean }) {
  const { t } = useLanguage();
  const sides: { visible: boolean; title: string; items: string[]; to: string; action: string; photo: PhotoName }[] = [
    {
      visible: showWork,
      photo: "candidate",
      title: t("home.sides.freelancerTitle"),
      items: [
        t("home.sides.freelancer1"),
        t("home.sides.freelancer2"),
        t("home.sides.freelancer3"),
        t("home.sides.freelancer4"),
      ],
      to: "/jobs",
      action: t("home.cta.findJobs"),
    },
    {
      visible: showHire,
      photo: "employer",
      title: t("home.sides.clientTitle"),
      items: [t("home.sides.client1"), t("home.sides.client2"), t("home.sides.client3"), t("home.sides.client4")],
      to: "/freelancers",
      action: t("home.suitable.viewAll"),
    },
  ];
  const shown = sides.filter((side) => side.visible);

  return (
    <section id="why" className="container py-14 lg:py-20">
      <div className="reveal-line space-y-2">
        <p className="eyebrow">{t("eyebrow.why")}</p>
        <h2 className="text-h2">{t("landing.why")}</h2>
      </div>
      <div className={cn("mt-7 grid gap-6 lg:gap-8", shown.length > 1 && "md:grid-cols-2")}>
        {shown.map((side, index) => (
          <article
            key={side.to}
            className={cn(
              "card-lift img-zoom reveal-rise flex flex-col overflow-hidden rounded-3xl border border-border bg-card",
              shown.length === 1 && "md:flex-row",
            )}
            style={{ "--i": index } as CSSProperties}
          >
            <Photo
              name={side.photo}
              sizes={shown.length === 1 ? "(min-width: 768px) 45vw, 100vw" : "(min-width: 768px) 50vw, 100vw"}
              className={cn("reveal-mask aspect-[16/9] w-full", shown.length === 1 && "md:aspect-auto md:w-[45%] md:shrink-0")}
            />
            <div className="flex flex-1 flex-col p-5 sm:p-7">
              <h3 className="text-h3">{side.title}</h3>
              <ul className="mt-4 space-y-3">
                {side.items.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-foreground/90">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-text" aria-hidden="true">
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button asChild variant={index === 0 ? "default" : "outline"} className="mt-6 self-start">
                <Link to={side.to}>
                  {side.action}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function Steps() {
  const { t } = useLanguage();
  const steps = [t("home.steps.1"), t("home.steps.2"), t("home.steps.3"), t("home.steps.4"), t("home.steps.5")];

  return (
    <section id="how-it-works" className="bg-ink py-14 text-white lg:py-16">
      <div className="container">
        <div className="reveal-line space-y-2">
          <p className="eyebrow eyebrow-on-dark">{t("eyebrow.process")}</p>
          <h2 className="text-h2">{t("home.steps.title")}</h2>
        </div>
        {/* Quy trình có thứ tự thật nên mới đánh số, vẽ như một dải mốc 01–05. Mốc cuối là đích đến. */}
        <ol className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 md:grid-cols-5 md:gap-0">
          {steps.map((step, index) => (
            <li
              key={step}
              className="reveal-step border-t border-white/25 pt-5 md:pr-6"
              style={{ "--i": index } as CSSProperties}
            >
              <span
                className={cn(
                  "block font-display text-[40px] font-bold leading-none tracking-[-.04em] tabular-nums",
                  index === steps.length - 1 ? "text-roof" : "text-nest-bright",
                )}
                aria-hidden="true"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <p className="mt-4 text-[15px] font-medium leading-6 text-white/90">{step}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

interface ClosingCtaProps extends Pick<HomeMedia, "logos" | "skip"> {
  isLoggedIn: boolean;
  isClient: boolean;
}

function ClosingCta({ isLoggedIn, isClient, logos, skip }: ClosingCtaProps) {
  const { t } = useLanguage();

  return (
    <section id="cta-section" className="container pb-14 lg:pb-20">
      <div className="img-zoom grid overflow-hidden rounded-3xl border border-border bg-ink text-white shadow-md md:grid-cols-[minmax(0,1fr)_40%]">
        <Photo name="together" sizes="(min-width: 768px) 40vw, 100vw" className="parallax-scroll aspect-[16/9] md:order-2 md:aspect-auto md:h-full" />
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <p className="eyebrow eyebrow-on-dark">{t("eyebrow.start")}</p>
          <h2 className="mt-3 text-h2 text-white">{t("home.cta.title")}</h2>
          {!isLoggedIn && <p className="mt-3 text-ink-soft">{t("home.cta.desc")}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            {!isLoggedIn ? (
              <>
                <Button asChild size="lg">
                  <Link to="/jobs">{t("home.cta.findJobs")}</Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-white/30 bg-transparent text-white hover:border-white hover:bg-white/10 hover:text-white"
                >
                  <Link to="/freelancers">{t("home.suitable.viewAll")}</Link>
                </Button>
              </>
            ) : (
              <Button asChild size="lg">
                {isClient ? (
                  <Link to="/client/post-job">{t("home.cta.postJob")}</Link>
                ) : (
                  <Link to="/jobs">{t("home.cta.findJobs")}</Link>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {logos.length > 0 && <BannerLogos logos={logos} skip={skip} />}
    </section>
  );
}

function BannerLogos({ logos, skip }: Pick<HomeMedia, "logos" | "skip">) {
  const { t } = useLanguage();
  const viewport = useRef<HTMLDivElement>(null);
  const inView = useInView(viewport);
  const [paused, setPaused] = useState(false);
  const moving = logos.length > 1;

  return (
    <div className="mt-8 flex items-center overflow-hidden rounded-2xl border border-border bg-white py-4 sm:mt-10 sm:py-6">
      <div
        id="banner-logos"
        ref={viewport}
        className="flex min-w-0 flex-1 overflow-hidden motion-reduce:overflow-x-auto"
      >
        {/* Hai bản liền nhau để lặp liên tục. Trình đọc màn hình chỉ đọc bản đầu. */}
        {(moving ? [0, 1] : [0]).map(copy => (
          <ul
            key={copy}
            aria-hidden={copy === 1}
            className={cn(
              "flex w-max min-w-full shrink-0 items-center",
              moving && "banner-logo-track",
              copy === 1 && "motion-reduce:hidden",
            )}
            style={{
              animationDuration: `${logos.length * 5}s`,
              animationPlayState: paused || !inView ? "paused" : undefined,
            }}
          >
            {logos.map(({ src, name }) => (
              <li key={src} className="flex w-36 flex-auto justify-center px-4 sm:w-52 sm:px-6">
                <img
                  src={src}
                  alt={name}
                  title={name}
                  className="h-12 w-full max-w-44 object-contain sm:h-16 lg:h-20"
                  onError={() => skip(src)}
                />
              </li>
            ))}
          </ul>
        ))}
      </div>
      {moving && (
        <button
          type="button"
          aria-controls="banner-logos"
          aria-label={t(paused ? "carousel.play" : "carousel.pause")}
          onClick={() => setPaused(value => !value)}
          className="mx-1 grid size-11 shrink-0 place-items-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-primary motion-reduce:hidden sm:mx-3"
        >
          {paused ? <Play size={17} aria-hidden /> : <Pause size={17} aria-hidden />}
        </button>
      )}
    </div>
  );
}

/** Khung chờ cùng hình dạng với nội dung thật để trang không nhảy khi dữ liệu về. */
function JobsSkeleton({ variant }: { variant: "row" | "card" }) {
  const isCard = variant === "card";
  return (
    <div
      aria-busy="true"
      className={cn(
        isCard ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "divide-y divide-border rounded-lg border border-border bg-card",
      )}
    >
      {Array.from({ length: isCard ? 6 : 5 }, (_, index) => (
        <div key={index} className={cn("flex gap-4 p-5", isCard ? "h-[216px] rounded-lg border border-border" : "h-[134px]")}>
          <Skeleton className="h-12 w-12 shrink-0" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default Home;
