import { Link } from 'react-router-dom';
import type { CompanyAsset } from '@/config/companyAssets';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { CompanyPhoto } from '@/components/common/CompanyPhoto';
import { useLanguage } from '@/contexts/LanguageContext';

/** Thẻ thương hiệu tham khảo. Không hiện số việc, vì các thương hiệu này không đăng tin trên WorkNest. */
export function BrandCard({ brand }: { brand: CompanyAsset }) {
  const { t, language } = useLanguage();
  const cover = brand.images[0];

  return (
    <article className="card-lift group relative flex h-full min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card">
      {cover ? (
        <CompanyPhoto image={cover} sizes="(min-width: 1280px) 380px, (min-width: 768px) 50vw, 100vw" className="h-40" />
      ) : (
        // Chưa có ảnh đúng doanh nghiệp thì dùng chính logo, không thay bằng ảnh khác.
        <span className="grid h-40 place-items-center border-b border-border bg-white px-8">
          <CompanyLogo src={brand.logoPath} name={brand.name} className="h-20 w-44 border-0 bg-white" />
        </span>
      )}
      <div className="flex flex-1 flex-col px-5 pb-5">
        {cover && <CompanyLogo src={brand.logoPath} name={brand.name} className="relative -mt-8 h-16 w-32 rounded-md bg-white" />}
        <h3 className="mt-3 text-h4">
          <Link to={`/companies/brands/${brand.id}`} className="after:absolute after:inset-0 hover:text-primary-text">
            {brand.name}
          </Link>
        </h3>
        <p className="mt-0.5 text-caption text-muted-foreground">
          {t(`brands.industry.${brand.industry}`)}
          {brand.headquarters && `, ${brand.headquarters}`}
        </p>
        <p className="mt-2 line-clamp-3 text-sm text-foreground/80">
          {language === 'vi' ? brand.description.vi : brand.description.en}
        </p>
      </div>
    </article>
  );
}

export default BrandCard;
