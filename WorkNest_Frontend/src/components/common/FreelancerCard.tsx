import * as React from 'react';
import { Link } from 'react-router-dom';
import { IconLocation, IconMessages } from '@/components/icons';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { SkillList } from './SkillTag';
import { RatingStars } from './RatingStars';
import { Price } from './Price';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface FreelancerCardProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'id' > {
  id: string | number;
  name: string;
  title?: string;
  avatar?: string | null;
  online?: boolean;
  location?: string;
  rating?: number;
  reviewCount?: number;
  hourlyRate?: number | string | null;
  skills?: string[];
  bio?: string;
  href?: string;
  onContact?: (id: string | number) => void;
}

export function FreelancerCard({
  id,
  name,
  title = 'Freelancer',
  avatar,
  online,
  location,
  rating = 0,
  reviewCount,
  hourlyRate,
  skills = [],
  bio,
  href,
  onContact,
  className,
  ...props
}: FreelancerCardProps) {
  const { t } = useLanguage();
  const detailLink = href ?? `/freelancers/${id}`;
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0]?.toUpperCase())
    .join('');

  return (
    <Card
      variant="interactive"
      className={cn('flex flex-col justify-between p-5 md:p-6', className)}
      {...props}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar size="lg" online={online}>
              {avatar && <AvatarImage src={avatar} alt={name} />}
              <AvatarFallback seed={name}>{initials || 'F'}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <Link
                to={detailLink}
                className="line-clamp-1 font-display text-base font-semibold text-foreground transition-colors hover:text-primary-text"
              >
                {name}
              </Link>
              <p className="line-clamp-1 text-xs font-medium text-muted-foreground">
                {title}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <RatingStars rating={rating} count={reviewCount} size="sm" />
                {location && (
                  <span className="inline-flex items-center gap-1">
                    <IconLocation size={14} className="h-3.5 w-3.5 text-foreground/75" />
                    {location}
                  </span>
                )}
              </div>
            </div>
          </div>

          {hourlyRate !== undefined && hourlyRate !== null && (
            <div className="shrink-0 text-right">
              <Price amount={hourlyRate} compact unit={t("common.hourUnit")} />
            </div>
          )}
        </div>

        {bio && (
          <p className="mt-3.5 line-clamp-2 text-sm text-muted-foreground leading-relaxed">
            {bio}
          </p>
        )}

        {skills.length > 0 && (
          <div className="mt-3.5">
            <SkillList skills={skills} max={4} />
          </div>
        )}
      </div>

      <div className="mt-5 flex items-center justify-end gap-2 border-t border-border/60 pt-4">
        {onContact && (
          <Button
            variant="soft"
            size="sm"
            leftIcon={<IconMessages size={16} className="h-4 w-4" />}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onContact(id);
            }}
          >
            {t("freelancerCard.contact")}
          </Button>
        )}
        <Button variant="outline" size="sm" asChild>
          <Link to={detailLink}>{t("freelancerCard.viewProfile")}</Link>
        </Button>
      </div>
    </Card>
  );
}
export default FreelancerCard;
