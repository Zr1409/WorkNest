import { useEffect, useState } from "react";
import { useInView } from "react-intersection-observer";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Banknote, ExternalLink, MessageSquareText, Star } from "lucide-react";
import {
  IconBriefcase,
  IconDuration,
  IconLocation,
  IconMessages,
  IconProgress,
  IconProjects,
} from "@/components/icons";
import api from "@/api/axiosConfig";
import clientsService from "@/api/clientsService";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { SectionNav } from "@/components/common/SectionNav";
import { ReviewCard } from "@/components/common/ReviewCard";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { DemoNotice } from "@/components/common/DemoNotice";
import { useEmployerDirectory } from "@/hooks/useEmployerDirectory";
import { ErrorState } from "@/components/common/ErrorState";
import { useDirectories } from "@/hooks/useDirectories";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatPrice } from "@/lib/currency";
import { ProfileCover } from "@/components/common/ProfileCover";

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
  coverImage?: string | null;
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
  clientAvatar?: string;
  note?: string;
}

// Lịch sử chỉ có họ tên khách hàng. Không gán ảnh nếu danh bạ có người trùng tên.
async function withClientAvatars(reviews: CompletedJob[]) {
  const { data } = await clientsService.getActiveClients();
  const avatars = new Map<string, string | undefined>();
  for (const client of data) {
    const name = [client.lastName?.trim(), client.firstName?.trim()].filter(Boolean).join(" ");
    if (name) avatars.set(name, avatars.has(name) ? undefined : client.image);
  }
  return reviews.map((review) => ({
    ...review,
    clientAvatar: avatars.get(review.clientName?.trim() ?? ""),
  }));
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
  const [showAllSkills, setShowAllSkills] = useState(false);
  const { ref: headerRef, inView: headerVisible } = useInView({
    rootMargin: "-64px 0px 0px",
    initialInView: true,
  });
  const openReviews = Boolean(params.get("is_review"));

  useEffect(() => {
    let active = true;
    setLoad("loading");
    setShowAllSkills(false);
    Promise.allSettled([
      api.get(`/v1/freelancers/detail?id=${id}`),
      api.get(`/v1/jobs/freelancer-job/details/${id}`),
    ]).then(([detail, history]) => {
      if (!active) return;
      const data = detail.status === "fulfilled" ? (detail.value.data as Profile | null) : null;
      if (detail.status === "rejected") console.error("Error fetching freelancer detail:", detail.reason);
      const completed: CompletedJob[] = history.status === "fulfilled" && Array.isArray(history.value.data) ? history.value.data : [];
      setReviews(completed);
      setProfile(data);
      setLoad(data ? "ready" : "error");
      if (data && completed.some((item) => item.clientName)) {
        withClientAvatars(completed)
          .then((items) => {
            if (active) setReviews(items);
          })
          .catch(() => { /* Giữ chữ viết tắt khi không tải được danh bạ. */ });
      }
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
  const hiddenSkills = skills.length - 6;
  const totalHours = reviews.reduce((sum, item) => sum + (item.hourWork ?? 0), 0);
  const stats = [
    { icon: IconProgress, label: t("profile.completed"), value: profile.completeProject ?? 0 },
    { icon: IconDuration, label: t("fDetail.totalHours"), value: totalHours || "—" },
    { icon: IconProjects, label: t("fDetail.portfolioCount"), value: projects.length },
  ];

  const contact = () => {
    if (!user.userId) navigate("/login");
    else navigate(`/messaging?contactId=${profile.userId}`);
  };

  const profileAction = (placement: "header" | "sidebar") => {
    const className = placement === "header" ? "shrink-0 px-4" : "mt-4 hidden w-full lg:inline-flex";
    if (isSelf) {
      return (
        <Button asChild variant="outline" className={className}>
          <Link to="/settingsfreelancer">{t("dashboard.editProfile")}</Link>
        </Button>
      );
    }
    if (!profile.userId) return null;
    return (
      <Button onClick={contact} size={placement === "header" ? "default" : "lg"} className={className}>
        <IconMessages size={18} accent={false} className="h-[18px] w-[18px]" aria-hidden="true" />
        {t("fDetail.contact")}
      </Button>
    );
  };

  return (
    <div className="bg-background">
      <SEO
        title={`${name}${profile.title ? ` – ${profile.title}` : ""} | WorkNest`}
        description={profile.overview || t("seo.freelancers.desc")}
        ogType="profile"
      />

      <header ref={headerRef} className="bg-card pb-6 pt-4">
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
          <div className="flex flex-col gap-5 rounded-2xl border border-primary/15 bg-primary-50/30 p-4 shadow-lg sm:gap-6 sm:p-6 lg:flex-row-reverse lg:gap-7 lg:pl-8 dark:bg-card">
            <ProfileCover
              src={profile.coverImage}
              className="h-36 shrink-0 rounded-xl shadow-none sm:h-52 lg:h-auto lg:w-[42%] lg:[contain:size]"
            />
            <div className="flex min-w-0 flex-1 flex-col justify-center [overflow-wrap:anywhere] lg:py-2 xl:py-4">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 gap-y-4 sm:gap-x-6 sm:gap-y-3">
                <div className="relative h-20 w-20 rounded-full border-2 border-nest-bright/80 bg-card p-1 shadow-md sm:row-span-2 sm:h-36 sm:w-36 sm:p-1.5 xl:h-48 xl:w-48">
                  <div className="h-full rounded-full border-[3px] border-primary/85 p-1 sm:border-[5px] sm:p-1.5">
                    <CompanyLogo
                      fit="cover"
                      src={profile.avatar}
                      name={name}
                      className="h-full w-full rounded-full border-0 bg-primary-50 text-xl sm:text-3xl dark:bg-primary/15"
                    />
                  </div>
                </div>
                <div className={skills.length ? "min-w-0 sm:self-end" : "min-w-0 sm:row-span-2"}>
                  <h1 className="text-title">{name}</h1>
                  {profile.title && <p className="mt-1 text-base font-medium text-foreground/85 sm:text-lg">{profile.title}</p>}
                </div>
                {skills.length > 0 && (
                  <ul id="skills" aria-label={t("fDetail.skills")} className="col-span-full flex scroll-mt-24 flex-wrap gap-2 text-[13px] font-medium sm:col-span-1 sm:self-start">
                    {(showAllSkills ? skills : skills.slice(0, 6)).map((skill) => (
                      <li key={skill} className="max-w-full rounded-md border border-foreground/15 bg-primary-50/60 px-2.5 py-1 leading-5 dark:bg-primary/10">
                        {skill}
                      </li>
                    ))}
                    {hiddenSkills > 0 && (
                      <li>
                        <button
                          type="button"
                          aria-expanded={showAllSkills}
                          aria-label={showAllSkills ? t("common.showLess") : t("common.showMoreCount").replace("{count}", String(hiddenSkills))}
                          onClick={() => setShowAllSkills((open) => !open)}
                          className="rounded-md px-2 py-1 font-semibold leading-5 text-primary-text hover:bg-primary-50 hover:underline dark:hover:bg-primary/15"
                        >
                          {showAllSkills ? t("common.showLess") : `+${hiddenSkills}`}
                        </button>
                      </li>
                    )}
                  </ul>
                )}
              </div>
              <div className="mt-5 flex flex-col gap-3 border-t border-primary/15 pt-4 sm:flex-row sm:items-center sm:justify-between xl:mt-6 xl:pt-5">
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 text-sm text-foreground/90">
                  {profile.rating ? (
                    <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                      <Star className="h-4 w-4 fill-brand-accent text-brand-accent" aria-hidden="true" />
                      {profile.rating.toFixed(1)}
                    </span>
                  ) : null}
                  <a href="#reviews" className="inline-flex items-center gap-1 hover:text-primary-text hover:underline">
                    <MessageSquareText className="h-4 w-4 shrink-0 text-primary-text" strokeWidth={1.75} aria-hidden="true" />
                    {profile.rating
                      ? t("reviews.total").replace("{count}", String(reviews.filter((item) => item.rating).length))
                      : t("common.noReviews")}
                  </a>
                  {place && (
                    <span className="inline-flex items-center gap-1.5">
                      <IconLocation size={16} className="h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
                      {place}
                    </span>
                  )}
                  {profile.categoryTitle && (
                    <span className="inline-flex items-center gap-1.5">
                      <IconBriefcase size={16} className="h-4 w-4 shrink-0 text-primary-text" aria-hidden="true" />
                      {profile.categoryTitle}
                    </span>
                  )}
                </div>
                {profileAction("header")}
              </div>
            </div>
          </div>
          {samplePerson(profile.avatar) && <DemoNotice messageKey="demo.profile" className="mt-4" />}
        </div>
      </header>

      <div className="container grid grid-cols-[minmax(0,1fr)] gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:py-10">
        <aside aria-labelledby="activity-title" className="min-w-0 rounded-2xl border border-border bg-card px-4 py-4 shadow-sm sm:px-6 lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:-mt-2 lg:self-start lg:py-6">
          <h2 id="activity-title" className="sr-only font-display text-lg font-bold lg:not-sr-only">
            {t("fDetail.activityTitle")}
          </h2>
          <dl className="lg:mt-2 lg:divide-y lg:divide-border">
            <div className="flex items-center justify-between gap-3 border-b border-border pb-3.5 lg:border-b-0 lg:py-4">
              <dt className="flex shrink-0 items-center gap-3 whitespace-nowrap text-sm font-medium text-foreground/85">
                <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-nest-soft text-nest-text lg:flex dark:bg-nest/20">
                  <Banknote className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                {t("fDetail.hourlyRate")}
              </dt>
              <dd className="whitespace-nowrap text-right font-display text-lg font-bold tabular-nums text-nest-text">
                {profile.hourlyRate ? (
                  <>
                    {formatPrice(profile.hourlyRate)}
                    <span className="text-sm font-medium">{t("common.perHour")}</span>
                  </>
                ) : (
                  t("common.negotiable")
                )}
              </dd>
            </div>
            <div className="grid grid-cols-3 divide-x divide-border pt-3.5 lg:block lg:divide-x-0 lg:divide-y lg:pt-0">
              {stats.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex min-w-0 flex-col-reverse items-center justify-end gap-1 px-1 text-center lg:flex-row lg:justify-between lg:gap-3 lg:px-0 lg:py-4 lg:text-left lg:last:pb-0">
                  <dt className="flex items-center gap-3 text-balance text-xs font-medium text-muted-foreground sm:text-sm lg:text-foreground/85">
                    <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-foreground lg:flex dark:bg-primary/15">
                      <Icon size={21} aria-hidden="true" />
                    </span>
                    {label}
                  </dt>
                  <dd className="font-display text-xl font-bold tabular-nums text-foreground">{value}</dd>
                </div>
              ))}
            </div>
          </dl>
          {!headerVisible && profileAction("sidebar")}
        </aside>
        <div className="min-w-0 space-y-6">
          <SectionNav
            label={t("fDetail.about")}
            inset
            useHash
            items={[
              ["about", t("fDetail.about")],
              ["experience", t("fDetail.experienceTitle")],
              ["portfolio", t("fDetail.projectsTitle")],
              ["education", t("fDetail.educationTitle")],
              ["reviews", t("fDetail.reviewsTitle")],
            ]}
          />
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
                  <li key={index}>
                    <ReviewCard
                      reviewer={item.clientName ?? ""}
                      avatar={item.clientAvatar}
                      project={item.projectName}
                      rating={item.rating ?? 0}
                      date={item.startDate && monthYear(item.startDate) + (item.endDate ? ` – ${monthYear(item.endDate)}` : "")}
                      comment={item.note}
                      meta={
                        <>
                          {Boolean(item.hourWork) && (
                            <span>{t("fDetail.hoursWorked").replace("{count}", String(item.hourWork))}</span>
                          )}
                          {item.scope && <span>{item.scope}</span>}
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
            </Section>
          </div>
        </div>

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
