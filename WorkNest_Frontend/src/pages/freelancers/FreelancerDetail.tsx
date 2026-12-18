import { useEffect, useState, type ComponentType } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ExternalLink, Star } from "lucide-react";
import {
  IconBriefcase,
  IconDuration,
  IconLocation,
  IconMessages,
  IconProgress,
  IconProjects,
  IconReview,
  type WnIconProps,
} from "@/components/icons";
import api from "@/api/axiosConfig";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { RatingStars } from "@/components/common/RatingStars";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { DemoNotice } from "@/components/common/DemoNotice";
import { useEmployerDirectory } from "@/hooks/useEmployerDirectory";
import { ErrorState } from "@/components/common/ErrorState";
import { useDirectories } from "@/hooks/useDirectories";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatPrice } from "@/lib/currency";
import { Photo } from "@/components/common/Photo";
import { photoForCategory, photoForRole } from "@/config/assets";

interface Experience {
  position: string;
  companyName: string;
  startDate: string;
  endDate?: string;
  description?: string;
}

interface Project {
  id: number | string;
  title: string;
  tech?: string;
  description?: string;
  image?: string;
  link?: string;
}

interface Education {
  school?: { schoolName?: string };
  degree?: { degreeTitle?: string };
  major?: { majorName?: string };
  startDate: string;
  endDate?: string;
  description?: string;
}

interface Profile {
  userId?: number | string;
  name?: string;
  title?: string;
  avatar?: string;
  categoryTitle?: string;
  overview?: string;
  province?: string;
  country?: string;
  rating?: number;
  completeProject?: number;
  hourlyRate?: number | null;
  skills?: string[];
  experiences?: Experience[];
  projects?: Project[];
  educations?: Education[];
}

interface CompletedJob {
  projectName: string;
  scope?: string;
  rating?: number;
  hourWork?: number;
  startDate?: string;
  endDate?: string;
  clientName?: string;
  note?: string;
}

/** Liên kết do người dùng nhập: chỉ mở http(s), chặn javascript: và data:. */
function safeUrl(value?: string): string | undefined {
  return value && /^https?:\/\//i.test(value.trim()) ? value.trim() : undefined;
}

function readUser(): { userId?: number; freelancerId?: number } {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}") ?? {};
  } catch {
    return {};
  }
}

const FreelancerDetail = () => {
  const { t, language } = useLanguage();
  const { samplePerson } = useEmployerDirectory();
  const show = useDirectories();
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [user] = useState(readUser);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [reviews, setReviews] = useState<CompletedJob[]>([]);
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const openReviews = Boolean(params.get("is_review"));

  useEffect(() => {
    let active = true;
    setLoad("loading");
    Promise.allSettled([
      api.get(`/v1/freelancers/detail?id=${id}`),
      api.get(`/v1/jobs/freelancer-job/details/${id}`),
    ]).then(([detail, history]) => {
      if (!active) return;
      const data = detail.status === "fulfilled" ? (detail.value.data as Profile | null) : null;
      if (detail.status === "rejected") console.error("Error fetching freelancer detail:", detail.reason);
      setReviews(history.status === "fulfilled" && Array.isArray(history.value.data) ? history.value.data : []);
      setProfile(data);
      setLoad(data ? "ready" : "error");
    });
    return () => {
      active = false;
    };
  }, [id, language, reloadKey]);

  // Liên kết trong thông báo "có đánh giá mới" mở thẳng tới phần đánh giá
  useEffect(() => {
    if (load === "ready" && openReviews) document.getElementById("reviews")?.scrollIntoView({ block: "start" });
  }, [load, openReviews]);

  if (load === "loading") {
    return (
      <div aria-busy="true" className="min-h-[80vh] animate-pulse">
        <div className="h-32 bg-muted sm:h-40" />
        <div className="container space-y-3 py-6">
          <div className="h-8 w-1/2 rounded bg-muted" />
          <div className="h-4 w-1/3 rounded bg-muted" />
        </div>
      </div>
    );
  }

  if (load === "error" || !profile) {
    return (
      <div className="container py-16">
        <SEO title={`${t("profile.notFound")} | WorkNest`} description={t("seo.freelancers.desc")} noindex />
        <ErrorState headingLevel="h1" title={t("profile.notFound")} onRetry={() => setReloadKey((key) => key + 1)} />
        <Link to={show.freelancers ? "/freelancers" : "/jobs"} className="mt-5 inline-block text-sm font-semibold text-primary-text hover:underline">
          {t("fDetail.back")}
        </Link>
      </div>
    );
  }

  const monthYear = (value?: string) => {
    if (!value) return t("fDetail.present");
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return value;
    return `${String(date.getMonth() + 1).padStart(2, "0")}/${date.getFullYear()}`;
  };

  const name = profile.name || t("fDetail.noName");
  const place = [profile.province, profile.country].filter(Boolean).join(", ");
  const isSelf = String(user.freelancerId ?? "") === String(id);
  const experiences = profile.experiences ?? [];
  const educations = profile.educations ?? [];
  const projects = profile.projects ?? [];
  const skills = profile.skills ?? [];
  const totalHours = reviews.reduce((sum, item) => sum + (item.hourWork ?? 0), 0);

  const facts: [string, string | null | undefined][] = [
    [t("fDetail.hourlyRate"), profile.hourlyRate ? formatPrice(profile.hourlyRate) : t("common.negotiable")],
    [t("companies.industry"), profile.categoryTitle],
    [t("companies.address"), place],
    [t("profile.completed"), String(profile.completeProject ?? 0)],
  ];


  const FACT_ICON: Record<string, ComponentType<WnIconProps>> = {
    [t("companies.industry")]: IconBriefcase,
    [t("companies.address")]: IconLocation,
    [t("profile.completed")]: IconProgress,
  };

  const contact = () => {
    if (!user.userId) navigate("/login");
    else navigate(`/messaging?contactId=${profile.userId}`);
  };

  return (
    <div className="bg-background">
      <SEO
        title={`${name}${profile.title ? ` – ${profile.title}` : ""} | WorkNest`}
        description={profile.overview || t("seo.freelancers.desc")}
        ogType="profile"
      />

      <header className="bg-card pb-2 pt-4">
        <div className="container">
          <nav aria-label={t("jobs.breadcrumb")} className="mb-3 text-[13px] text-muted-foreground">
            <ol className="flex gap-2">
              <li>
                <Link to="/" className="hover:text-primary-text">
                  {t("home")}
                </Link>
              </li>
              {show.freelancers && (
                <>
                  <li aria-hidden="true">/</li>
                  <li>
                    <Link to="/freelancers" className="hover:text-primary-text">
                      {t("freelancers")}
                    </Link>
                  </li>
                </>
              )}
            </ol>
          </nav>
          {/* Dải đầu trang kiểu Freeio: nền xanh nhạt, ảnh minh họa theo nghề ở bên phải (không phải ảnh của người này) */}
          <div className="relative overflow-hidden rounded-2xl bg-primary-50 dark:bg-primary/10">
            <Photo
              name={photoForRole(profile.title) ?? photoForCategory(profile.categoryTitle) ?? "freelancers"}
              sizes="(min-width: 1024px) 45vw, 100vw"
              priority
              className="absolute inset-y-0 right-0 hidden w-[42%] opacity-80 lg:block"
            />
            <div className="relative px-5 py-8 sm:px-8 lg:max-w-[58%] lg:py-12">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <CompanyLogo
                  fit="cover"
                  src={profile.avatar}
                  name={name}
                  className="h-24 w-24 shrink-0 rounded-full bg-card text-2xl ring-4 ring-card sm:h-28 sm:w-28"
                />
                <div className="min-w-0">
                  <h1 className="break-words text-title">{name}</h1>
                  {profile.title && <p className="mt-1 font-medium text-primary-text">{profile.title}</p>}
                  <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-foreground/80">
                    <span className="inline-flex items-center gap-1.5">
                      <Star className="h-4 w-4 fill-brand-accent text-brand-accent" aria-hidden="true" />
                      {profile.rating ? `${profile.rating.toFixed(1)} · ${t("reviews.total").replace("{count}", String(reviews.filter((item) => item.rating).length))}` : t("common.noReviews")}
                    </span>
                    {place && (
                      <span className="inline-flex items-center gap-1.5">
                        <IconLocation size={16} className="h-4 w-4 text-foreground/80" aria-hidden="true" />
                        {place}
                      </span>
                    )}
                    {profile.categoryTitle && (
                      <span className="inline-flex items-center gap-1.5">
                        <IconBriefcase size={16} className="h-4 w-4 text-foreground/80" aria-hidden="true" />
                        {profile.categoryTitle}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              {samplePerson(profile.avatar) && <DemoNotice messageKey="demo.profile" className="mt-4" />}
            </div>
          </div>
          {/* Số liệu đều từ API: điểm đánh giá, số dự án hoàn thành, tổng giờ từ lịch sử việc, số dự án trong hồ sơ năng lực */}
          <dl className="mt-6 grid grid-cols-2 gap-3 py-2 xl:grid-cols-4">
            {(
              [
                [IconReview, t("nav.reviews"), profile.rating ? profile.rating.toFixed(1) : "—"],
                [IconProgress, t("profile.completed"), String(profile.completeProject ?? 0)],
                [IconDuration, t("fDetail.totalHours"), totalHours ? String(totalHours) : "—"],
                [IconProjects, t("fDetail.projectsTitle"), String(projects.length)],
              ] as [ComponentType<WnIconProps>, string, string][]
            ).map(([Icon, label, value]) => (
              <div key={label} className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-background p-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-foreground dark:bg-primary/15">
                  <Icon size={22} className="h-[22px] w-[22px]" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 truncate font-display text-lg font-bold tabular-nums text-foreground" title={value}>
                    {value}
                  </dd>
                </span>
              </div>
            ))}
          </dl>
        </div>
      </header>


      <div className="container grid grid-cols-[minmax(0,1fr)] gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:py-10">
        <div className="min-w-0 space-y-6">
          <nav aria-label={t("fDetail.about")} className="sticky top-16 z-20 -mt-2 rounded-2xl border border-border bg-card/95 px-2 shadow-xs backdrop-blur">
            <ul className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
              {(
                [
                  ["about", t("fDetail.about")],
                  ["experience", t("fDetail.experienceTitle")],
                  ["portfolio", t("fDetail.projectsTitle")],
                  ["education", t("fDetail.educationTitle")],
                  ["reviews", `${t("fDetail.reviewsTitle")} (${reviews.length})`],
                ] as const
              ).map(([anchor, label]) => (
                <li key={anchor} className="shrink-0">
                  <a
                    href={`#${anchor}`}
                    className="inline-flex min-h-12 items-center border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:text-primary-text"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <Section id="about" title={t("fDetail.about")}>
            <p className="max-w-[72ch] whitespace-pre-line break-words text-base leading-[26px] text-foreground/90">
              {profile.overview || t("fDetail.noOverview")}
            </p>
          </Section>

          <Section id="experience" title={t("fDetail.experienceTitle")} empty={!experiences.length && t("fDetail.noExperience")}>
            <ul className="space-y-6 border-l-2 border-primary-100 pl-6 dark:border-primary/25">
              {experiences.map((item, index) => (
                <li key={index} className="relative">
                  <span aria-hidden="true" className="absolute -left-[33px] top-1 h-4 w-4 rounded-full border-4 border-card bg-primary ring-2 ring-primary-100" />
                  <span className="inline-flex rounded-full bg-primary-50 px-3 py-0.5 text-[13px] font-medium tabular-nums text-primary-text dark:bg-primary/15">
                    {monthYear(item.startDate)} – {monthYear(item.endDate)}
                  </span>
                  <div className="mt-2 min-w-0">
                    <h3 className="text-[17px] font-semibold tracking-normal">{item.position}</h3>
                    <p className="text-sm text-foreground/80">{item.companyName}</p>
                    {item.description && (
                      <p className="mt-2 max-w-[72ch] whitespace-pre-line break-words text-sm leading-6">{item.description}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="portfolio" title={t("fDetail.projectsTitle")} empty={!projects.length && t("fDetail.noProjects")}>
            <ul className="grid gap-5 sm:grid-cols-2">
              {projects.map((item) => {
                const link = safeUrl(item.link);
                const image = safeUrl(item.image);
                const tech = (item.tech ?? "").split(/[,;|]/).map((value) => value.trim()).filter(Boolean);
                return (
                  <li key={item.id} className="card-lift group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-all duration-150 hover:border-primary/45 hover:shadow-card-hover">
                    {/* Ảnh do freelancer tải lên; không có ảnh thì khung chữ cái đầu, không thay bằng ảnh minh họa */}
                    <div className="relative aspect-video overflow-hidden bg-primary-50">
                      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-display text-4xl font-extrabold text-primary-200">
                        {item.title?.trim().charAt(0).toUpperCase()}
                      </span>
                      {image && (
                        <img
                          src={image}
                          alt=""
                          loading="lazy"
                          onError={(event) => (event.currentTarget.hidden = true)}
                          className="relative h-full w-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-[1.04]"
                        />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <h3 className="break-words text-[16px] font-semibold leading-6 tracking-normal">{item.title}</h3>
                      {tech.length > 0 && (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {tech.slice(0, 5).map((value) => (
                            <li key={value} className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-medium text-primary-text">
                              {value}
                            </li>
                          ))}
                        </ul>
                      )}
                      {item.description && <p className="mt-2 line-clamp-3 flex-1 break-words text-sm leading-6 text-muted-foreground">{item.description}</p>}
                      {link && (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-flex min-h-9 items-center gap-1.5 self-start text-sm font-semibold text-primary-text hover:underline"
                        >
                          {t("fDetail.viewProject")}
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section id="education" title={t("fDetail.educationTitle")} empty={!educations.length && t("fDetail.noEducation")}>
            <ul className="space-y-6 border-l-2 border-primary-100 pl-6 dark:border-primary/25">
              {educations.map((item, index) => (
                <li key={index} className="relative">
                  <span aria-hidden="true" className="absolute -left-[33px] top-1 h-4 w-4 rounded-full border-4 border-card bg-primary ring-2 ring-primary-100" />
                  <span className="inline-flex rounded-full bg-primary-50 px-3 py-0.5 text-[13px] font-medium tabular-nums text-primary-text dark:bg-primary/15">
                    {monthYear(item.startDate)} – {monthYear(item.endDate)}
                  </span>
                  <div className="mt-2 min-w-0">
                    <h3 className="text-[17px] font-semibold tracking-normal">
                      {item.school?.schoolName || t("fDetail.defaultSchool")}
                    </h3>
                    <p className="text-sm text-foreground/80">
                      {[item.degree?.degreeTitle, item.major?.majorName].filter(Boolean).join(", ")}
                    </p>
                    {item.description && <p className="mt-2 max-w-[72ch] text-sm leading-6">{item.description}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </Section>

          <div id="reviews" className="scroll-mt-32">
            <Section title={t("fDetail.reviewsTitle")} empty={!reviews.length && t("fDetail.noReviews")}>
              <ul className="space-y-3">
                {reviews.map((item, index) => (
                  <li key={index} className="rounded-xl border border-border bg-background p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                      <div className="flex min-w-0 items-center gap-3">
                        <CompanyLogo name={item.clientName || item.projectName} className="h-10 w-10 shrink-0 rounded-full" />
                        <h3 className="min-w-0 break-words text-[15px] font-semibold tracking-normal">{item.projectName}</h3>
                      </div>
                      {Boolean(item.rating) && <RatingStars rating={item.rating!} />}
                    </div>
                    <p className="mt-1 flex flex-wrap gap-x-4 text-[13px] text-muted-foreground">
                      {item.clientName && <span>{item.clientName}</span>}
                      {item.startDate && (
                        <span>
                          {monthYear(item.startDate)}
                          {item.endDate && ` – ${monthYear(item.endDate)}`}
                        </span>
                      )}
                      {Boolean(item.hourWork) && (
                        <span>{t("fDetail.hoursWorked").replace("{count}", String(item.hourWork))}</span>
                      )}
                      {item.scope && <span>{item.scope}</span>}
                    </p>
                    {item.note && <p className="mt-2 max-w-[72ch] break-words text-sm leading-6">{item.note}</p>}
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </div>

        <aside className="relative z-10 min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-lg">
            <p className="text-caption text-muted-foreground">{t("fDetail.hourlyRate")}</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
              <span className="font-display text-[28px] font-extrabold leading-9 tabular-nums text-foreground">
                {profile.hourlyRate ? formatPrice(profile.hourlyRate) : t("common.negotiable")}
              </span>
              {Boolean(profile.hourlyRate) && <span className="text-sm text-muted-foreground">{t("common.perHour")}</span>}
            </p>
          <dl className="mt-4 text-sm">
            {facts.slice(1)
              .filter(([, value]) => value)
              .map(([label, value]) => {
                const Icon = FACT_ICON[label] ?? IconProgress;
                return (
                <div key={label} className="flex justify-between gap-4 border-b border-border py-3 last:border-b-0">
                  <dt className="flex shrink-0 items-center gap-2 whitespace-nowrap text-muted-foreground">
                    <Icon size={16} className="h-4 w-4 shrink-0 text-foreground/75" aria-hidden="true" />
                    {label}
                  </dt>
                  <dd className="min-w-0 break-words text-right font-medium tabular-nums">{value}</dd>
                </div>
                );
              })}
          </dl>
            {isSelf ? (
              <Button asChild variant="outline" className="mt-5 w-full">
                <Link to="/settingsfreelancer">{t("dashboard.editProfile")}</Link>
              </Button>
            ) : (
              Boolean(profile.userId) && (
                <Button onClick={contact} size="lg" className="mt-5 w-full gap-2">
                  <IconMessages size={18} accent={false} className="h-[18px] w-[18px]" aria-hidden="true" />
                  {t("fDetail.contact")}
                </Button>
              )
            )}
          </div>
          <Section title={t("fDetail.skills")} empty={!skills.length && t("fDetail.noSkills")}>
            <ul className="flex flex-wrap gap-2 text-sm">
              {skills.map((skill) => (
                <li key={skill} className="rounded-full bg-primary-50 px-3.5 py-1.5 font-medium text-primary-text dark:bg-primary/15">
                  {skill}
                </li>
              ))}
            </ul>
          </Section>
        </aside>
      </div>
    </div>
  );
};

function Section({ id, title, empty, children }: { id?: string; title: string; empty?: string | false; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-32 rounded-2xl border border-border bg-card p-6">
      <h2 className="mb-4 text-[20px] font-bold leading-7">{title}</h2>
      {empty ? <p className="text-sm text-muted-foreground">{empty}</p> : children}
    </section>
  );
}

export default FreelancerDetail;

