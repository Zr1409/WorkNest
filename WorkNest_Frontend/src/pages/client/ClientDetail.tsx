import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Mail, MessageCircle, Phone } from "lucide-react";
import api from "@/api/axiosConfig";
import clientsService, { type ClientDetail as ClientDetailType } from "@/api/clientsService";
import SEO from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { CompanyLogo } from "@/components/common/CompanyLogo";
import { SectionNav } from "@/components/common/SectionNav";
import { FeedPost } from "@/components/community/FeedPost";
import { EmptyState } from "@/components/common/EmptyState";
import { ErrorState } from "@/components/common/ErrorState";
import { JobCard } from "@/components/common/JobCard";
import { useLanguage } from "@/contexts/LanguageContext";
import { useDirectories } from "@/hooks/useDirectories";
import { useSavedJobs } from "@/hooks/useSavedJobs";
import { formatDate, formatPriceRange } from "@/lib/currency";
import type { JobListItem } from "@/lib/jobSearch";
import { formatRemainingTime } from "@/lib/utils";
import { useEmployerDirectory } from "@/hooks/useEmployerDirectory";
import { postFromJob } from "@/lib/feed";
import { Photo } from "@/components/common/Photo";
import { photoForCategory } from "@/config/assets";

function readUser(): { userId?: number; clientId?: number } {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "{}") ?? {};
  } catch {
    return {};
  }
}

/** Hồ sơ công ty: chỉ hiện dữ liệu có thật, không tự điền điểm đánh giá hay nhãn xác minh. */
const ClientDetail = () => {
  const { t, language } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const { saved, toggle, canSave } = useSavedJobs();
  const directory = useEmployerDirectory();
  const show = useDirectories();
  const [user] = useState(readUser);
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
  const isSelf = user.clientId === client.clientId;

  const facts: [string, string | null | undefined][] = [
    [t("companies.industry"), company?.industry],
    [t("companies.address"), place],
    [
      t("clients.budget"),
      client.fromPrice && client.toPrice ? formatPriceRange(client.fromPrice, client.toPrice, { compact: true }) : null,
    ],
  ];
  const contacts = [
    { value: company?.phoneContact, label: t("companies.phone"), href: `tel:${company?.phoneContact}`, icon: Phone },
    { value: client.email, label: t("companies.email"), href: `mailto:${client.email}`, icon: Mail },
  ].filter((item) => item.value);

  const message = () => {
    if (!user.userId) navigate("/login");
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
                <Link to="/" className="hover:text-primary-text">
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
          {/* Ảnh bìa minh họa theo ngành, không phải ảnh trụ sở của công ty */}
          <Photo
            name={demo?.cover ?? photoForCategory(company?.industry) ?? "companies"}
            sizes="(min-width: 1280px) 1216px, 100vw"
            priority
            className="h-36 w-full rounded-2xl sm:h-48 lg:h-56"
          />
          <CompanyLogo
            src={company?.companyImage || client.image}
            name={name}
            fit={company?.companyImage ? "contain" : "cover"}
            className="relative -mt-12 ml-5 h-24 w-24 rounded-xl bg-card text-xl shadow-sm ring-4 ring-card sm:-mt-16 sm:ml-8 sm:h-32 sm:w-32"
          />
          <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <h1 className="break-words text-title">{name}</h1>
              <p className="mt-1.5 flex flex-wrap gap-x-4 text-sm text-muted-foreground">
                {company?.industry && <span>{company.industry}</span>}
                {place && <span>{place}</span>}
                {jobsLoad === "ready" && jobs.length > 0 && (
                  <span className="font-medium text-nest-text">{t("home.board.openCount").replace("{n}", String(jobs.length))}</span>
                )}
                <span>
                  {client.averageRating > 0
                    ? t("companies.rating").replace("{n}", client.averageRating.toFixed(1))
                    : t("common.noReviews")}
                </span>
              </p>
            </div>
            {!isSelf && Boolean(client.userId) && (
              <Button onClick={message} className="shrink-0 gap-2">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                {t("clientDetail.message")}
              </Button>
            )}
          </div>
          <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                [t("companies.industry"), company?.industry, false],
                [t("companies.address"), place, false],
                [
                  t("clients.budget"),
                  client.fromPrice && client.toPrice ? formatPriceRange(client.fromPrice, client.toPrice, { compact: true }) : undefined,
                  true,
                ],
                [
                  t("landing.statJobs"),
                  jobsLoad === "ready" ? String(jobs.length) : undefined,
                  false,
                ],
              ] as [string, string | null | undefined, boolean][]
            )
              .filter(([, value]) => Boolean(value))
              .map(([label, value, money]) => (
                <div key={label} className="min-w-0 rounded-xl border border-border bg-background px-4 py-3">
                  <dt className="text-caption text-muted-foreground first-letter:uppercase">{label}</dt>
                  <dd className={`mt-0.5 truncate font-semibold tabular-nums ${money ? "text-nest-text" : ""}`} title={value ?? undefined}>
                    {value}
                  </dd>
                </div>
              ))}
          </dl>
        </div>
      </header>

      <SectionNav
        items={[
          ["intro", t("companies.about")],
          ["openings", t("brands.openings")],
          ["updates", t("brands.posts")],
          ["reviews", t("clientDetail.tabReviews").replace("{count}", String(reviews.length))],
        ]}
      />

      <div className="container grid grid-cols-[minmax(0,1fr)] gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:py-10">
        <div className="min-w-0 space-y-10">
          <section id="intro" className="scroll-mt-32">
            <h2 className="mb-3 text-[22px] font-bold leading-8">{t("companies.about")}</h2>
            <p className="max-w-[72ch] whitespace-pre-line break-words text-base leading-[26px] text-foreground/90">
              {intro || t("clientDetail.noIntro")}
            </p>
          </section>

          <section id="openings" className="scroll-mt-32">
            <h2 className="mb-4 text-[22px] font-bold leading-8">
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
            <h2 className="mb-4 text-[22px] font-bold leading-8">{t("brands.posts")}</h2>
            {updates.length ? (
              <div className="max-w-[720px] space-y-4">
                {updates.map((post, index) => (
                  <FeedPost key={post.id} item={post} showFollow={index === 0} />
                ))}
              </div>
            ) : jobsLoad === "ready" ? (
              <p className="text-sm text-muted-foreground">{t("company.noPosts")}</p>
            ) : null}
          </section>

          <section id="reviews" className="scroll-mt-32">
            <h2 className="mb-2 text-[22px] font-bold leading-8">
              {t("clientDetail.tabReviews").replace("{count}", String(reviews.length))}
            </h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("clientDetail.noReviews")}</p>
            ) : (
              <ul className="divide-y divide-border">
                {reviews.map((review) => (
                  <li key={review.id} className="py-5">
                    <div className="flex items-start gap-3">
                      <CompanyLogo fit="cover" src={review.freelancerAvatar} name={review.reviewerName} size="sm" className="rounded-full" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap justify-between gap-x-4">
                          <h3 className="text-[15px] font-semibold tracking-normal">{review.reviewerName}</h3>
                          <span className="text-sm tabular-nums">
                            {review.rating
                              ? t("companies.rating").replace("{n}", review.rating.toFixed(1))
                              : t("common.noReviews")}
                          </span>
                        </div>
                        <p className="mt-0.5 flex flex-wrap gap-x-4 text-[13px] text-muted-foreground">
                          <span>{review.projectTitle}</span>
                          {review.projectStartDate && <span>{formatDate(review.projectStartDate)}</span>}
                          {review.projectDuration > 0 && (
                            <span>{t("clientDetail.days").replace("{count}", String(review.projectDuration))}</span>
                          )}
                          {review.projectBudget > 0 && (
                            <span>{formatPriceRange(review.projectBudget, null, { compact: true })}</span>
                          )}
                        </p>
                        {review.note && <p className="mt-2 max-w-[72ch] text-sm leading-6">{review.note}</p>}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-8 lg:sticky lg:top-32 lg:self-start">
          {(person || contacts.length > 0) && (
            <section className="rounded-lg border border-border bg-card p-5">
              <h2 className="text-lg font-semibold">{t("companies.contactPerson")}</h2>
              <div className="mt-4 flex items-center gap-3">
                <CompanyLogo src={client.image} name={person} fit="cover" size="lg" className="rounded-full" />
                <div className="min-w-0">
                  <p className="break-words font-semibold">{person}</p>
                  {client.title && <p className="break-words text-sm text-muted-foreground">{client.title}</p>}
                </div>
              </div>
              {contacts.length > 0 && (
                <dl className="mt-3 text-sm">
                  {contacts.map(({ value, label, href, icon: Icon }) => (
                    <div key={label} className="flex items-center gap-3">
                      <dt className="shrink-0 text-muted-foreground">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span className="sr-only">{label}</span>
                      </dt>
                      <dd className="min-w-0">
                        <a href={href} className="inline-flex min-h-11 max-w-full items-center break-all font-medium hover:text-primary-text hover:underline">
                          {value}
                        </a>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </section>
          )}
          <section>
            <h2 className="text-lg font-semibold">{t("companies.facts")}</h2>
            <dl className="mt-2 text-sm">
              {facts
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 border-b border-border py-2.5">
                    <dt className="shrink-0 text-muted-foreground">{label}</dt>
                    <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
                  </div>
                ))}
            </dl>
          </section>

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
