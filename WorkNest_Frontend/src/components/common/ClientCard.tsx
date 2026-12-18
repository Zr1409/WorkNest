import * as React from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, MapPin, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CompanyLogo } from './CompanyLogo';
import { RatingStars } from './RatingStars';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface ClientCardProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'id'> {
  id: string | number;
  name: string;
  industry?: string;
  logo?: string | null;
  location?: string;
  companySize?: string;
  openJobsCount?: number;
  rating?: number;
  description?: string;
  href?: string;
}

export function ClientCard({
  id,
  name,
  industry,
  logo,
  location,
  companySize,
  openJobsCount = 0,
  rating,
  description,
  href,
  className,
  ...props
}: ClientCardProps) {
  const { t } = useLanguage();
  const detailLink = href ?? `/companies/${id}`;

  return (
    <Card
      variant="interactive"
      className={cn('flex flex-col justify-between p-5 md:p-6', className)}
      {...props}
    >
      <div>
        <div className="flex items-start gap-3.5">
          <CompanyLogo src={logo} name={name} size="md" />
          <div className="min-w-0 flex-1">
            <Link
              to={detailLink}
              className="line-clamp-1 font-display text-base font-semibold text-foreground transition-colors hover:text-primary-text"
            >
              {name}
            </Link>
            {industry && (
              <p className="line-clamp-1 text-xs text-muted-foreground">
                {industry}
              </p>
            )}
            {rating !== undefined && rating > 0 && (
              <div className="mt-1">
                <RatingStars rating={rating} size="sm" />
              </div>
            )}
          </div>
        </div>

        {description && (
          <p className="mt-3.5 line-clamp-2 text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>
        )}

        <div className="mt-3.5 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" />
              {location}
            </span>
          )}
          {companySize && (
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {companySize}
            </span>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between gap-2 border-t border-border/60 pt-4">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary-text tabular-nums">
          <Briefcase className="h-3.5 w-3.5" />
          {t("clientCard.openJobs").replace("{count}", String(openJobsCount))}
        </span>
        <Button variant="outline" size="sm" asChild>
          <Link to={detailLink}>{t("clientCard.viewCompany")}</Link>
        </Button>
      </div>
    </Card>
  );
}
export default ClientCard;
