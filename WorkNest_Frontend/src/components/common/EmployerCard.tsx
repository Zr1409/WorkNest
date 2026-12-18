import { Link } from 'react-router-dom';
import { MapPin, Star } from 'lucide-react';
import type { ActiveClient } from '@/api/clientsService';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { DemoTag } from '@/components/common/DemoNotice';
import { useLanguage } from '@/contexts/LanguageContext';
import { useEmployerDirectory } from '@/hooks/useEmployerDirectory';
import { formatPriceRange } from '@/lib/currency';

interface EmployerCardProps {
  client: ActiveClient;
  /** Số tin còn hạn, đếm từ API việc làm. */
  open: number;
}

/** Nhà tuyển dụng đúng như API trả: công ty, người đại diện, giới thiệu, số việc, đánh giá. */
export function EmployerCard({ client, open }: EmployerCardProps) {
  const { t } = useLanguage();
  const { sampleCompany } = useEmployerDirectory();
  const company = client.companies?.[0];
  const person = [client.lastName, client.firstName].filter(Boolean).join(' ');
  const name = company?.companyName || person || t('jobCard.defaultCompany');
  const sample = sampleCompany(company?.companyImage);
  const place = company?.address || client.province;

  return (
    <article className="card-lift group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-4">
          <CompanyLogo
            src={company?.companyImage || client.image}
            fit={company?.companyImage ? 'contain' : 'cover'}
            name={name}
            className="h-[72px] w-[72px] rounded-md bg-card text-base"
          />
          <h3 className="min-w-0 break-words text-h4">
            <Link to={`/companies/${client.clientId}`} className="after:absolute after:inset-0 group-hover:text-primary-text">
              {name}
            </Link>
          </h3>
        </div>
        {sample?.brandId && <DemoTag className="mt-3 self-start" />}
        <p className="mt-3 flex flex-wrap gap-x-3 gap-y-0.5 text-caption text-muted-foreground">
          {company?.industry && <span>{company.industry}</span>}
          {place && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{place}</span>
            </span>
          )}
        </p>
        {client.introduction && <p className="mt-3 line-clamp-2 text-sm text-foreground/80">{client.introduction}</p>}

        {company && person && (
          <div className="mt-4 flex items-center gap-2.5">
            <CompanyLogo src={client.image} name={person} fit="cover" size="sm" className="rounded-full" />
            <p className="min-w-0 text-caption">
              <span className="block truncate font-semibold text-foreground">{person}</span>
              <span className="block truncate text-muted-foreground">{client.title || t('companies.contactPerson')}</span>
            </p>
          </div>
        )}

        <div className="mt-auto pt-4">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-border pt-3 text-caption text-muted-foreground">
            <span className={open > 0 ? 'text-[15px] font-semibold text-nest-text' : undefined}>
              {open > 0 ? t('home.board.openCount').replace('{n}', String(open)) : t('companies.noRoles')}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              {client.averageRating > 0 && <Star className="h-3.5 w-3.5 fill-current text-roof" aria-hidden="true" />}
              {client.averageRating > 0
                ? t('companies.rating').replace('{n}', client.averageRating.toFixed(1))
                : t('common.noReviews')}
            </span>
            {Boolean(client.fromPrice && client.toPrice) && (
              <span className="w-full tabular-nums">
                {t('clients.budget')} {formatPriceRange(client.fromPrice, client.toPrice, { compact: true })}
              </span>
            )}
          </p>
        </div>
      </div>
    </article>
  );
}

export default EmployerCard;
