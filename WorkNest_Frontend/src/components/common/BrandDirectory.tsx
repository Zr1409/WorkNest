import { Search } from 'lucide-react';
import { BrandCard } from '@/components/common/BrandCard';
import { PhotoCredit } from '@/components/common/CompanyPhoto';
import { DemoNotice } from '@/components/common/DemoNotice';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { useEmployerDirectory } from '@/hooks/useEmployerDirectory';

const plain = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

interface BrandDirectoryProps {
  keyword: string;
  sector: string;
  onSector: (value: string) => void;
  onClear: () => void;
}

/** Tab thương hiệu của trang Nhà tuyển dụng. Dữ liệu từ MySQL, không tính là khách hàng của WorkNest. */
export function BrandDirectory({ keyword, sector, onSector, onClear }: BrandDirectoryProps) {
  const { t } = useLanguage();
  const { status, brands, retry } = useEmployerDirectory();

  if (status === 'loading') {
    return (
      <div aria-busy="true" className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <div key={index} className="skeleton h-80 rounded-lg" />
        ))}
      </div>
    );
  }
  if (status === 'error') return <ErrorState onRetry={retry} />;

  const term = plain(keyword.trim());
  const results = brands.filter(
    (brand) =>
      (!sector || brand.industry === sector) &&
      plain(`${brand.name} ${brand.description.vi} ${brand.description.en}`).includes(term),
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 aria-live="polite" className="text-lg font-semibold tabular-nums">
          {t('brands.count').replace('{n}', String(results.length))}
        </h2>
        <select
          value={sector}
          onChange={(event) => onSector(event.target.value)}
          aria-label={t('companies.industry')}
          className="h-11 w-full rounded-md border border-input bg-card px-3 text-base sm:w-64 sm:text-sm"
        >
          <option value="">{t('brands.allIndustries')}</option>
          {[...new Set(brands.map((brand) => brand.industry))].map((key) => (
            <option key={key} value={key}>
              {t(`brands.industry.${key}`)}
            </option>
          ))}
        </select>
      </div>
      <DemoNotice messageKey="brands.disclaimer" className="mb-5" />

      {results.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2 xl:grid-cols-3">
          {results.map((brand) => (
            <li key={brand.id} className="min-w-0">
              <BrandCard brand={brand} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title={t('brands.empty')}
          action={
            <Button variant="outline" onClick={onClear}>
              {t('common.clearFilter')}
            </Button>
          }
        />
      )}

      <details className="mt-10 border-t border-border pt-2">
        <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-primary-text">{t('brands.credits')}</summary>
        <ul className="grid gap-3 pt-2 md:grid-cols-2">
          {brands.flatMap((brand) =>
            brand.images.map((image) => (
              <li key={image.path} className="min-w-0">
                <span className="text-caption font-semibold">{brand.name}</span>
                <PhotoCredit image={image} />
              </li>
            )),
          )}
        </ul>
      </details>
    </>
  );
}

export default BrandDirectory;
