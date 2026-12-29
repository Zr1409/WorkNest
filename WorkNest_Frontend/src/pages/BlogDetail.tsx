import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check, Clock3, Link2, Mail } from "lucide-react";
import SEO from "@/components/SEO";
import { BRAND_NAME } from "@/components/common/Logo";
import { GuideCard } from "@/components/common/GuideCard";
import { GuideCover } from "@/components/common/GuideCover";
import { ErrorState } from "@/components/common/ErrorState";
import { Button } from "@/components/ui/button";
import { AUDIENCE_LABEL } from "@/config/guides";
import { useGuide, useGuides } from "@/hooks/useGuides";
import { useLanguage } from "@/contexts/LanguageContext";
import NotFound from "@/pages/NotFound";

const BlogDetail = () => {
  const { slug } = useParams();
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const { data: guide, status, retry } = useGuide(slug ?? "");
  const { guides } = useGuides(3);

  if (status === "loading") return <p role="status" className="container py-14">{t("common.loading")}</p>;
  if (status === "missing") return <NotFound />;
  if (!guide) return <ErrorState onRetry={retry} />;

  const related = guides.filter((item) => item.slug !== slug).slice(0, 2);
  const articleTitle = guide.title;
  const shareUrl = typeof window !== "undefined" ? window.location.href : "";

  const copyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="bg-background">
      <SEO title={`${articleTitle} | ${BRAND_NAME}`} description={guide.lead} canonicalUrl={`/blog/${guide.slug}`} />

      <article className="[overflow-wrap:anywhere]">
        <header className="border-b border-primary-100 bg-primary-50 dark:border-border dark:bg-card">
          <div className="container max-w-4xl py-8 lg:py-12">
            <nav aria-label={t("jobs.breadcrumb")} className="mb-4 text-[13px] text-muted-foreground">
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <Link to="/" className="transition-colors hover:text-primary-text">
                    {t("home")}
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link to="/blog" className="transition-colors hover:text-primary-text">
                    {t("guide.nav")}
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li aria-current="page" className="line-clamp-1 font-medium text-foreground">
                  {articleTitle}
                </li>
              </ol>
            </nav>

            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption">
              <span className="rounded-full bg-card px-3 py-1 font-semibold text-primary-text shadow-xs">
                {t(AUDIENCE_LABEL[guide.audience])}
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
                {t("blog.readTime").replace("{n}", String(guide.readMinutes))}
              </span>
            </span>
            <h1 className="text-title mt-3 max-w-[28ch] text-foreground lg:text-[2.25rem] lg:leading-[2.75rem]">
              {articleTitle}
            </h1>
            <p className="mt-4 max-w-[60ch] text-muted-foreground sm:text-lg">{guide.lead}</p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button asChild variant="outline" size="sm" className="gap-1.5 bg-card">
                <Link to="/blog">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {t("guide.back")}
                </Link>
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={copyShareLink} className="gap-1.5 bg-card">
                {copied ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
                {copied ? t("blog.copied") : t("blog.copyLink")}
              </Button>
              <Button asChild variant="outline" size="sm" className="gap-1.5 bg-card">
                <a href={`mailto:?subject=${encodeURIComponent(articleTitle)}&body=${encodeURIComponent(shareUrl)}`}>
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  {t("blog.shareEmail")}
                </a>
              </Button>
            </div>
          </div>
        </header>

        <div className="container max-w-4xl">
          <GuideCover
            cover={guide.cover}
            priority
            sizes="(min-width: 896px) 832px, 100vw"
            className="mt-6 aspect-[16/7] rounded-2xl border border-border/60 shadow-card sm:mt-8"
          />
        </div>

        <div className="container max-w-4xl pb-14 lg:grid lg:grid-cols-[minmax(0,1fr)_240px] lg:gap-10">
          <div className="mt-10 max-w-[68ch] space-y-8 lg:mx-0">
            {guide.sections.map(({ heading, body }, index) => (
              <section key={index} id={`phan-${index + 1}`} className="scroll-mt-24">
                <h2 className="text-h3 text-foreground">{heading}</h2>
                <p className="mt-2.5 whitespace-pre-line text-[17px] leading-8 text-foreground/90">{body}</p>
              </section>
            ))}
            <p className="border-t border-border pt-4 text-caption text-muted-foreground">{t("guide.note")}</p>
          </div>
          <nav aria-labelledby="guide-toc" className="hidden lg:block">
            <div className="sticky top-24 mt-10 rounded-2xl border border-border bg-card p-5 shadow-card">
              <h2 id="guide-toc" className="text-sm font-bold text-foreground">
                {t("guide.toc")}
              </h2>
              <ol className="mt-3 space-y-1 text-sm">
                {guide.sections.map(({ heading }, index) => (
                  <li key={index}>
                    <a
                      href={`#phan-${index + 1}`}
                      className="flex gap-2 rounded-lg px-2.5 py-1.5 text-muted-foreground transition-colors hover:bg-primary-50 hover:text-primary-text"
                    >
                      <span className="font-semibold tabular-nums text-primary-text">{index + 1}.</span>
                      <span>{heading}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </div>
          </nav>
        </div>
      </article>

      {related.length > 0 && (
        <section className="border-t border-border bg-card py-12 lg:py-16">
          <div className="container max-w-4xl">
            <h2 className="text-h3 text-foreground">{t("guide.more")}</h2>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              {related.map((item) => (
                <GuideCard key={item.slug} guide={item} />
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

export default BlogDetail;
