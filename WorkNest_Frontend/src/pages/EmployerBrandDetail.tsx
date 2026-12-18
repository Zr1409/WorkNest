import { Link, useParams } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SEO from '@/components/SEO';
import { Button } from '@/components/ui/button';
import { BrandCard } from '@/components/common/BrandCard';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { CompanyPhoto, PhotoCredit } from '@/components/common/CompanyPhoto';
import { DemoNotice } from '@/components/common/DemoNotice';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { SectionNav } from '@/components/common/SectionNav';
import { useLanguage } from '@/contexts/LanguageContext';
import { formatDate } from '@/lib/currency';
import { useEmployerDirectory } from '@/hooks/useEmployerDirectory';

/** Trang tham khảo một thương hiệu thật: chỉ dữ kiện có nguồn, việc làm dẫn sang trang chính thức. */
export default function EmployerBrandDetail() {
  const { t, language } = useLanguage();
  const { slug } = useParams();
  const { status, brands, brand: find, retry } = useEmployerDirectory();
  const brand = find(slug);

  if (!brand && status === 'loading') {
    return (
      <div aria-busy="true" className="min-h-[80vh]">
        <div className="h-52 bg-muted sm:h-72" />
        <div className="container space-y-3 py-6">
          <div className="skeleton h-8 w-1/2 rounded" />
          <div className="skeleton h-4 w-1/3 rounded" />
        </div>
      </div>
    );
  }
  if (!brand && status === 'error') {
    return (
      <div className="container py-16">
        <h1 className="sr-only">{t('brands.title')}</h1>
        <ErrorState onRetry={retry} />
      </div>
    );
  }
  if (!brand) {
    return (
      <div className="container py-16">
        <h1 className="sr-only">{t('brands.empty')}</h1>
        <SEO title={`${t('brands.empty')} | WorkNest`} description={t('brands.lead')} noindex />
        <EmptyState
          title={t('brands.empty')}
          action={
            <Button asChild variant="outline">
              <Link to="/companies?view=brands">{t('brands.all')}</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const [cover] = brand.images;
  const description = language === 'vi' ? brand.description.vi : brand.description.en;
  const related = brands.filter((item) => item.id !== brand.id)
    .sort((a, b) => Number(b.industry === brand.industry) - Number(a.industry === brand.industry))
    .slice(0, 3);
  const facts: [string, string][] = [[t('companies.industry'), t(`brands.industry.${brand.industry}`)]];
  if (brand.headquarters) facts.push([t('brands.headquarters'), brand.headquarters]);
  if (brand.founded) facts.push([t('brands.founded'), String(brand.founded)]);
  if (brand.employees?.year) {
    const count = brand.employees.count.toLocaleString(language === 'vi' ? 'vi-VN' : 'en-US');
    facts.push([t('brands.size'), t('brands.sizeValue').replace('{n}', count).replace('{year}', String(brand.employees.year))]);
  }

  return (
    <div className="bg-background">
      <SEO title={`${brand.name}: ${t('brands.title')} | WorkNest`} description={description} canonicalUrl={`/companies/brands/${brand.id}`} />

      <header className="border-b border-border bg-card">
        {cover ? (
          <CompanyPhoto image={cover} priority sizes="100vw" className="h-52 sm:h-72 lg:h-[340px]" />
        ) : (
          <div className="h-12" />
        )}
        <div className="container pb-6">
          <CompanyLogo src={brand.logoPath} name={brand.name} className={`relative h-24 w-40 rounded-lg bg-white text-xl sm:w-48 ${cover ? '-mt-12' : ''}`} />
          {cover && <PhotoCredit image={cover} className="mt-2" />}
          <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="min-w-0">
              <h1 className="break-words text-title">{brand.name}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {t(`brands.industry.${brand.industry}`)}
                {brand.headquarters && `, ${brand.headquarters}`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {brand.careersUrl && (
                <Button asChild>
                  <a href={brand.careersUrl} target="_blank" rel="noopener noreferrer">
                    {t('brands.careers')}
                    <ArrowUpRight aria-hidden="true" />
                  </a>
                </Button>
              )}
              <Button asChild variant="outline">
                <a href={brand.website} target="_blank" rel="noopener noreferrer">
                  {t('brands.website')}
                  <ArrowUpRight aria-hidden="true" />
                </a>
              </Button>
            </div>
          </div>
          <DemoNotice messageKey="brands.disclaimer" className="mt-5" />
        </div>
      </header>

      <SectionNav
        items={[
          ['intro', t('companies.about')],
          ...(brand.images.length > 1 ? [['photos', t('brands.photos')] as [string, string]] : []),
          ['openings', t('brands.openings')],
        ]}
      />

      <div className="container grid grid-cols-[minmax(0,1fr)] gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-10">
          <section id="intro" className="scroll-mt-32">
            <h2 className="mb-3 text-h3">{t('companies.about')}</h2>
            <p className="max-w-[72ch] leading-7 text-foreground/90">{description}</p>
          </section>

          {brand.images.length > 1 && (
            <section id="photos" className="scroll-mt-32">
              <h2 className="mb-4 text-h3">{t('brands.photos')}</h2>
              <ul className="grid gap-4 sm:grid-cols-2">
                {brand.images.map((image) => (
                  <li key={image.path} className="min-w-0">
                    <a href={`${image.path}-1280.webp`} target="_blank" rel="noopener noreferrer" className="block overflow-hidden rounded-lg">
                      <CompanyPhoto image={image} sizes="(min-width: 1024px) 420px, 100vw" className="aspect-[3/2]" />
                    </a>
                    <PhotoCredit image={image} className="mt-2" />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(
            [
              ['openings', 'brands.openings', 'brands.openingsNote', brand.careersUrl ?? brand.website],
            ] as const
          ).map(([id, title, note, href]) => (
            <section key={id} id={id} className="scroll-mt-32 border-t border-border pt-7">
              <h2 className="text-h3">{t(title)}</h2>
              <p className="mt-2 max-w-[72ch] text-sm leading-6 text-foreground/80">{t(note).replace('{name}', brand.name)}</p>
              <a href={href} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1.5 break-all text-sm font-semibold text-primary-text hover:underline">
                {new URL(href).hostname.replace(/^www\./, '')}
                <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            </section>
          ))}
        </div>

        <aside className="min-w-0 lg:sticky lg:top-32 lg:self-start">
          <h2 className="text-lg font-semibold">{t('companies.facts')}</h2>
          <dl className="mt-2 text-sm">
            {facts.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-b border-border py-2.5">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="min-w-0 text-right font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-caption text-muted-foreground">
            {brand.checkedOn && `${t('brands.checked').replace('{date}', formatDate(brand.checkedOn))} `}
            {brand.factsUrl && (
              <a href={brand.factsUrl} target="_blank" rel="noopener noreferrer" className="mr-3 underline underline-offset-2">
                Wikidata
              </a>
            )}
            <a href={brand.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
              {t('brands.logoSource')}
            </a>
          </p>
        </aside>
      </div>

      <section className="border-t border-border bg-card py-10">
        <div className="container">
          <h2 className="mb-5 text-h3">{t('brands.more')}</h2>
          <ul className="grid gap-5 md:grid-cols-3">
            {related.map((item) => (
              <li key={item.id} className="min-w-0">
                <BrandCard brand={item} />
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
