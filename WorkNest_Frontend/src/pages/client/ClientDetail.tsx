import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BriefcaseBusiness, Building2, House, Mail, MapPin, MessageCircle, Phone, Plus, Star, UserCheck } from "lucide-react";
import api from "@/api/axiosConfig";
import clientsService, { type ClientDetail as ClientDetailType } from "@/api/clientsService";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { ReviewCard } from "@/components/common/ReviewCard";
import { SectionNav } from "@/components/common/SectionNav";
import { FeedPost } from "@/components/community/FeedPost";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { JobCard } from "@/components/common/JobCard";
import { useLanguage } from "@/contexts/LanguageContext";
import { useAuth } from "@/contexts/AuthContext";
import { useFeedActivity } from "@/hooks/useFeedActivity";
import { useDirectories } from "@/hooks/useDirectories";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import { formatDate, formatPriceRange } from "@/lib/currency";
import type { JobListItem } from "@/lib/jobSearch";
import { formatRemainingTime } from "@/lib/utils";
import { useEmployerDirectory } from "@/hooks/useEmployerDirectory";
import { postFromJob } from "@/lib/feed";
import { ProfileCover } from "@/components/common/ProfileCover";

/** Hồ sơ công ty: chỉ hiện dữ liệu có thật, không tự điền điểm đánh giá hay nhãn xác minh. */
const ClientDetail = () => {
  const { t, language } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const { saved, toggle, canSave } = useSavedJobs();
  const directory = useEmployerDirectory();
  const show = useDirectories();
  const { userInfo: user } = useAuth();
  const { follows, followsReady, toggleFollow, busy, signedIn, signIn } = useFeedActivity();
  const [client, setClient] = useState<ClientDetailType | null>(null);
  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [jobsLoad, setJobsLoad] = useState<"loading" | "ready" | "error">("loading");
  const [load, setLoad] = useState<"loading" | "ready" | "error">("loading");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const clientId = Number(id);
    setLoad("loading");
    setJobsLoad("loading");
    clientsService
      .getClientDetail(clientId)
      .then((res) => {
        if (!active) return;
        setClient(res.data ?? null);
        setLoad(res.data ? "ready" : "error");
      })
      .catch((error: unknown) => {
        console.error("Error fetching client detail:", error);
        if (active) setLoad("error");
      });
    api
      .get("/v1/jobs?freelancerId=0")
      .then((res: { data?: unknown }) => {
        if (!active) return;
        if (!Array.isArray(res.data)) throw new Error("Unexpected /v1/jobs response");
        setJobs(
          (res.data as JobListItem[]).filter((job) => job.client?.id === clientId && (job.remainingTimeInHours ?? 1) > 0),
        );
        setJobsLoad("ready");
      })
      .catch((error: unknown) => {
        console.error("Error fetching company jobs:", error);
        if (active) setJobsLoad("error");
      });
    return () => {
      active = false;
    };
  }, [id, language, reloadKey]);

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

  if (load === "error" || !client) {
    return (
      <div className="container py-16">
        <SEO title={`${t("clientDetail.notFound")} | WorkNest`} description={t("seo.clients.desc")} noindex />
        <ErrorState
          title={t("clientDetail.notFound")}
          description={t("clientDetail.notFoundDesc")}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
        {show.employers && (
          <Link to="/companies" className="mt-5 inline-block text-sm font-semibold text-primary-text hover:underline">
            {t("clientDetail.backToList")}
          </Link>
        )}
      </div>
    );
  }

  const company = client.companies?.[0];
  const person = [client.lastName, client.firstName].filter(Boolean).join(" ");
  const name = company?.companyName || person || t("clientDetail.defaultName");
  const demo = directory.sampleCompany(company?.companyImage);
  // Hiện đúng dữ liệu API trả. Ảnh trụ sở của thương hiệu thật chỉ nằm ở trang thương hiệu,
  // không gắn vào tài khoản mẫu mượn tên họ.
  const place = company?.address || [client.ward, client.province].filter(Boolean).join(", ");
  const intro = client.introduction;
  const updates = [...jobs]
    .sort((a, b) => Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? ""))
    .flatMap((job) => postFromJob(job) ?? [])
    .slice(0, 3);
  const reviews = client.reviews ?? [];
  const others = client.companies?.slice(1) ?? [];
  const isSelf = user?.clientId === client.clientId || (user?.userId != null && user.userId === client.userId);
  const target = `company:${client.clientId}`;
  const following = follows.includes(target);
  const contacts = [
    { value: company?.phoneContact, label: t("companies.phone"), href: `tel:${company?.phoneContact}`, icon: Phone },
    { value: client.email, label: t("companies.email"), href: `mailto:${client.email}`, icon: Mail },
  ].filter((item) => item.value);

  const message = () => {
    if (!signedIn) signIn();
    else navigate(`/messaging?contactId=${client.userId}`);
  };

  return (
    <div className="bg-background">
      <SEO
        title={`${name} | WorkNest`}
        description={intro || t("seo.clients.desc")}
        canonicalUrl={`/companies/${client.clientId}`}
        ogType="profile"
        noindex={Boolean(demo)}
        jsonLd={
          company && !demo
            ? {
                "@context": "https://schema.org",
                "@type": "Organization",
                name,
                ...(company.companyImage ? { logo: company.companyImage } : {}),
                ...(company.address ? { address: company.address } : {}),
              }
            : undefined
        }
      />

      <header className="border-b border-border bg-card">
        <div className="container pb-6 pt-4">
          <nav aria-label={t("jobs.breadcrumb")} className="mb-5 text-[13px] text-muted-foreground">
            <ol className="flex min-w-0 gap-2">
              <li>
                <Link to="/" className="flex items-center gap-2 hover:text-primary-text">
                  <House className="h-4 w-4" aria-hidden="true" />
                  {t("home")}
                </Link>
              </li>
              {show.employers && (
                <>
                  <li aria-hidden="true">/</li>
                  <li>
                    <Link to="/companies" className="hover:text-primary-text">
                      {t("nav.clients")}
                    </Link>
                  </li>
                </>
              )}
            </ol>
          </nav>
          <ProfileCover src={company?.coverImage} />
          <CompanyLogo
            src={company?.companyImage || client.image}
            name={name}
            fit={company?.companyImage ? "contain" : "cover"}
            className="relative h-24 w-24 rounded-2xl bg-card text-xl shadow-lg ring-4 ring-card peer-[]:-mt-12 peer-[]:ml-5 sm:h-32 sm:w-32 sm:peer-[]:-mt-16 sm:peer-[]:ml-8"
          />
          <div className="mt-5 grid min-w-0 items-center gap-x-5 gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto]">
            <h1 className="min-w-0 text-title [overflow-wrap:anywhere]">{name}</h1>
            <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-sm text-foreground/80 [overflow-wrap:anywhere] lg:col-span-2 lg:row-start-2 [&_svg]:size-4 [&_svg]:shrink-0">
              {company?.industry && <span className="inline-flex items-center gap-1.5"><Building2 aria-hidden="true" />{company.industry}</span>}
              {place && <span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" />{place}</span>}
              {jobsLoad === "ready" && (
                <a href="#openings" className="inline-flex items-center gap-1.5 rounded-full bg-nest-soft px-2.5 py-1 text-[13px] font-medium text-nest-text hover:underline dark:bg-nest/20">
                  <BriefcaseBusiness aria-hidden="true" />
                  {t("home.board.openCount").replace("{n}", String(jobs.length))}
                </a>
              )}
              <a href="#reviews" className="inline-flex items-center gap-1.5 rounded-full bg-amber-soft px-2.5 py-1 text-[13px] font-medium text-amber-text hover:underline dark:bg-amber-500/15 dark:text-amber-300">
                <Star className="fill-brand-accent text-brand-accent" aria-hidden="true" />
                {client.averageRating > 0
                  ? t("companies.rating").replace("{n}", client.averageRating.toFixed(1))
                  : t("common.noReviews")}
              </a>
            </div>
            {!isSelf && (
              <div className="mt-1 flex flex-wrap gap-2 lg:col-start-2 lg:row-start-1 lg:mt-0">
                {Boolean(client.userId) && (
                  <Button onClick={message} className="flex-auto px-2 shadow-md min-[360px]:px-3 sm:flex-none sm:px-4">
                    <MessageCircle aria-hidden="true" />
                    {t("clientDetail.message")}
                  </Button>
                )}
                <Button
                  variant={following ? "outline" : "secondary"}
                  aria-pressed={following}
                  disabled={!followsReady || busy}
                  onClick={() => toggleFollow(target)}
                  className="flex-auto px-2 min-[360px]:px-3 sm:flex-none sm:px-4"
                >
                  {following ? <UserCheck aria-hidden="true" /> : <Plus aria-hidden="true" />}
                  {t(following ? "feed.following" : "feed.follow")}
                </Button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="container grid grid-cols-[minmax(0,1fr)] gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:py-10">
        <div className="min-w-0 space-y-6">
          <SectionNav
            label={t("companies.about")}
            inset
            items={[
              ["intro", t("companies.about")],
              ["openings", t("brands.openings")],
              ["updates", t("brands.posts")],
              ["reviews", t("clientDetail.tabReviews").replace("{count}", String(reviews.length))],
            ]}
          />

          <section id="intro" className="scroll-mt-32 rounded-2xl border border-border bg-card p-6">
            <h2 className="mb-4 text-[20px] font-bold leading-7">{t("companies.about")}</h2>
            <p className="max-w-[72ch] whitespace-pre-line break-words text-base leading-[26px] text-foreground/90">
              {intro || t("clientDetail.noIntro")}
            </p>
          </section>

          <section id="openings" className="scroll-mt-32">
            <h2 className="mb-4 text-[20px] font-bold leading-7">
              {jobsLoad === "ready" ? t("companies.openRoles").replace("{n}", String(jobs.length)) : t("jobs")}
            </h2>
            {jobsLoad === "loading" ? (
              <div aria-busy="true" className="h-40 animate-pulse rounded-lg bg-muted" />
            ) : jobsLoad === "error" ? (
              <ErrorState onRetry={() => setReloadKey((key) => key + 1)} />
            ) : jobs.length === 0 ? (
              <EmptyState title={t("companies.noRoles")} />
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border bg-card">
                {jobs.map((job) => (
                  <JobCard
                    key={job.id}
                    id={job.id}
                    title={job.title}
                    companyName={job.companyName || name}
                    companyLogo={job.companyImage}
                    location={job.companyAddress}
                    postedAt={job.createdTimeFormatted}
                    skills={job.skillName}
                    minBudget={job.fromPrice}
                    maxBudget={job.toPrice}
                    deadline={
                      job.remainingTimeFormatted
                        ? t("jobs.timeLeft").replace("{time}", formatRemainingTime(job.remainingTimeFormatted, language))
                        : undefined
                    }
                    isSaved={saved.has(Number(job.id))}
                    onToggleSave={canSave ? toggle : undefined}
                  />
                ))}
              </div>
            )}
          </section>

          <section id="updates" className="scroll-mt-32">
            <h2 className="mb-4 text-[20px] font-bold leading-7">{t("brands.posts")}</h2>
            {updates.length ? (
              <div className="space-y-4">
                {updates.map((post) => (
                  <FeedPost key={post.id} item={post} showFollow={false} />
                ))}
              </div>
            ) : jobsLoad === "ready" ? (
              <p className="text-sm text-muted-foreground">{t("company.noPosts")}</p>
            ) : null}
          </section>

          <section id="reviews" className="scroll-mt-32 rounded-2xl border border-border bg-card p-6">
            <h2 className="mb-4 text-[20px] font-bold leading-7">
              {t("clientDetail.tabReviews").replace("{count}", String(reviews.length))}
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("clientDetail.noReviews")}</p>
            ) : (
              <ul className="space-y-3">
                {reviews.map((review) => (
                  <li key={review.id}>
                    <ReviewCard
                      reviewer={review.reviewerName}
                      avatar={review.freelancerAvatar}
                      project={review.projectTitle}
                      rating={review.rating}
                      date={review.projectStartDate && formatDate(review.projectStartDate)}
                      comment={review.note}
                      meta={
                        <>
                          {review.projectDuration > 0 && (
                            <span>{t("clientDetail.days").replace("{count}", String(review.projectDuration))}</span>
                          )}
                          {review.projectBudget > 0 && (
                            <span>{formatPriceRange(review.projectBudget, null, { compact: true })}</span>
                          )}
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
          {(person || contacts.length > 0) && (
            <section className="rounded-lg border border-border bg-card p-5 max-[359px]:px-3">
              <h2 className="text-lg font-semibold">{t("companies.contactPerson")}</h2>
              <div className="mt-4 flex items-center gap-3">
                <CompanyLogo src={client.image} name={person} fit="cover" size="lg" className="rounded-full" />
                <div className="min-w-0">
                  <p className="break-words font-semibold">{person}</p>
                  {client.title && <p className="break-words text-sm text-muted-foreground">{client.title}</p>}
                </div>
              </div>
              {contacts.length > 0 && (
                <dl className="mt-3 text-sm max-[359px]:text-[13px]">
                  {contacts.map(({ value, label, href, icon: Icon }) => (
                    <div key={label} className="flex items-center gap-3 max-[359px]:gap-2">
                      <dt className="shrink-0 text-muted-foreground">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span className="sr-only">{label}</span>
                      </dt>
                      <dd className="min-w-0">
                        <a href={href} className="inline-flex min-h-11 max-w-full items-center font-medium [overflow-wrap:anywhere] hover:text-primary-text hover:underline">
                          {value}
                        </a>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          )}
          {others.length > 0 && (
            <section>
              <h2 className="text-lg font-semibold">{t("companies.others")}</h2>
              <ul className="mt-2">
                {others.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 border-b border-border py-3">
                    <CompanyLogo src={item.companyImage} name={item.companyName} size="sm" className="rounded-md bg-card" />
                    <span className="min-w-0 text-sm">
                      <span className="block font-semibold">{item.companyName}</span>
                      <span className="block text-muted-foreground">
                        {[item.industry, item.address].filter(Boolean).join(", ")}
                      </span>
                      {item.phoneContact && <span className="block text-muted-foreground">{item.phoneContact}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
};

export default ClientDetail;
