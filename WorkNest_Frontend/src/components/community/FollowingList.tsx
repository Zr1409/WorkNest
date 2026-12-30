import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import clientsService, { type ActiveClient } from '@/api/clientsService';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';
import { followedProfiles, type FeedItem, type FeedPerson } from '@/lib/feed';

interface Props {
  targets: string[];
  people: FeedPerson[];
  posts: FeedItem[];
  busy: boolean;
  onUnfollow: (target: string) => void;
}

const PREVIEW = 5;

export function FollowingList({ targets, people, posts, busy, onUnfollow }: Props) {
  const { t, language } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const [clients, setClients] = useState<ActiveClient[] | null>(null);
  const needsCompanies = targets.some((id) => id.startsWith('company:'));

  useEffect(() => {
    if (!needsCompanies) return;
    let active = true;
    clientsService.getActiveClients()
      .then(({ data }) => {
        if (active) setClients(data ?? []);
      })
      .catch(() => {
        // Vẫn cho phép xem và bỏ theo dõi từ dữ liệu bài đăng khi danh bạ tạm lỗi.
        if (active) setClients([]);
      });
    return () => { active = false; };
  }, [needsCompanies, language]);

  const profiles = followedProfiles(targets, clients ?? [], people, posts);
  return (
    <section aria-labelledby="following-title" className="rounded-xl border border-border bg-card px-4 py-2 shadow-sm sm:px-5">
      <h2 id="following-title" className="flex items-center gap-2 py-3 text-lg font-bold">
        {t('feed.following')}
        <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-primary-text dark:bg-primary/15">
          {profiles.length}
        </span>
      </h2>
      {needsCompanies && clients === null ? (
        <div aria-busy="true" className="skeleton mb-3 h-14 rounded-lg" />
      ) : (
        <ul className="divide-y divide-border border-t border-border">
          {(expanded ? profiles : profiles.slice(0, PREVIEW)).map((profile) => {
            const person = profile.kind === 'person';
            const name = profile.name || `${t(person ? 'feed.filter.person' : 'clientDetail.defaultName')} #${profile.id.split(':')[1]}`;
            return (
              <li key={profile.id} className="flex items-center justify-between gap-3 py-3">
                <Link to={profile.to} className="group flex min-w-0 items-center gap-3">
                  <CompanyLogo
                    src={profile.image}
                    name={name}
                    fit={person ? 'cover' : 'contain'}
                    className={person ? 'rounded-full' : 'bg-card'}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold [overflow-wrap:anywhere] group-hover:text-primary-text">{name}</p>
                    {profile.detail && <p className="mt-0.5 truncate text-[13px] text-muted-foreground">{profile.detail}</p>}
                  </div>
                </Link>
                <Button
                  variant="secondary"
                  size="sm"
                  className="shrink-0 px-2.5 sm:px-3.5"
                  aria-label={`${t('feed.unfollow')} ${name}`}
                  disabled={busy}
                  onClick={() => onUnfollow(profile.id)}
                >
                  {t('feed.unfollow')}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {profiles.length > PREVIEW && (
        <Button variant="ghost" aria-expanded={expanded} className="w-full text-primary-text" onClick={() => setExpanded(!expanded)}>
          {expanded ? t('common.showLess') : t('common.showMoreCount').replace('{count}', String(profiles.length - PREVIEW))}
        </Button>
      )}
    </section>
  );
}
