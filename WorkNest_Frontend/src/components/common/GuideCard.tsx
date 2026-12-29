import { Link } from 'react-router-dom';
import { ArrowRight, Clock3 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { GuideCover } from '@/components/common/GuideCover';
import { AUDIENCE_LABEL, type Guide } from '@/config/guides';
import { cn } from '@/lib/utils';

/** Một bài cẩm nang: ảnh bìa minh họa + tiêu đề + tóm tắt. `wide` là bài đầu danh sách (ảnh bên trái từ 1280 px). */
export function GuideCard({ guide, wide = false }: { guide: Guide; wide?: boolean }) {
  const { t } = useLanguage();

  return (
    <article
      className={cn(
        'card-lift group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-colors hover:border-primary/45 hover:shadow-card-hover',
        wide && 'h-auto xl:grid xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]'
      )}
    >
      <GuideCover
        cover={guide.cover}
        sizes={wide ? '(min-width: 1280px) 40vw, 100vw' : '(min-width: 768px) 33vw, 100vw'}
        className={cn('aspect-[16/9]', wide && 'xl:relative xl:aspect-auto xl:h-full xl:min-h-[300px]')}
        imgClassName={cn('transition-transform duration-500 motion-safe:group-hover:scale-[1.04]', wide && 'xl:absolute xl:inset-0')}
      />
      <div className={cn('flex min-w-0 flex-1 flex-col p-5 [overflow-wrap:anywhere]', wide && 'xl:justify-center xl:p-8')}>
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption">
          <span className="rounded-full bg-primary-50 px-2.5 py-0.5 font-semibold text-primary-text">{t(AUDIENCE_LABEL[guide.audience])}</span>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            {t('blog.readTime').replace('{n}', String(guide.readMinutes))}
          </span>
        </span>
        <h3 className={cn('mt-3', wide ? 'text-h3' : 'text-h4')}>
          <Link to={`/blog/${guide.slug}`} className="after:absolute after:inset-0 group-hover:text-primary-text">
            {guide.title}
          </Link>
        </h3>
        <p className="mt-2 max-w-[68ch] flex-1 text-sm leading-6 text-muted-foreground">{guide.lead}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-text">
          {t('guide.more')}
          <ArrowRight className="h-4 w-4 transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}

export default GuideCard;
