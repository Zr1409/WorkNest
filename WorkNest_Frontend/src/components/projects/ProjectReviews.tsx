import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { RatingStars } from '@/components/common/RatingStars';
import { useLanguage } from '@/contexts/LanguageContext';
import { notification } from '@/lib/notify';
import { cn } from '@/lib/utils';
import { workProjectService } from '@/api/workProjectService';
import type { ApiError, ProjectReview, ProjectReviews as Reviews } from '@/api/workProjectService';

/**
 * Đánh giá hai chiều của một dự án: chỉ mở khi dự án COMPLETED (máy chủ quyết định qua `canReview`).
 * Client đánh giá freelancer, freelancer đánh giá client, mỗi bên một lần.
 */
export function ProjectReviews({ projectId, status, projectTitle }: { projectId: number; status: string; projectTitle?: string }) {
  const { t } = useLanguage();
  const [data, setData] = useState<Reviews | null>(null);
  const [failed, setFailed] = useState(false);
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    workProjectService
      .reviews(projectId)
      .then(setData)
      .catch(() => setFailed(true));
  }, [projectId]);

  // Tải lại khi trạng thái dự án đổi (vd vừa nghiệm thu)
  useEffect(load, [load, status]);

  const submit = async () => {
    if (!rating) return;
    setSending(true);
    try {
      setData(await workProjectService.review(projectId, rating, note.trim()));
      notification.success({ message: t('wpReview.sent') });
      setOpen(false);
      setRating(0);
      setNote('');
    } catch (e) {
      notification.error({ message: (e as ApiError).message });
    } finally {
      setSending(false);
    }
  };

  if (failed) {
    return (
      <section className="rounded-2xl border border-border bg-card p-5 text-sm text-muted-foreground">
        {t('wpReview.loadError')}{' '}
        <button type="button" onClick={load} className="font-semibold text-primary-text underline underline-offset-4">
          {t('common.retry')}
        </button>
      </section>
    );
  }
  if (!data) return null;

  const completed = data.projectStatus === 'COMPLETED';
  const rateLabel = t(data.myRole === 'CLIENT' ? 'wpReview.rateFreelancer' : 'wpReview.rateClient');
  // Mỗi bên chỉ thấy: nút viết đánh giá của mình + đánh giá bên kia viết về mình.
  // Đánh giá mình đã viết xem ở mục "Đánh giá" (/reviews). Admin (myRole null) vẫn thấy cả hai.
  const mine = data.myRole === 'CLIENT' ? data.byClient : data.myRole === 'FREELANCER' ? data.byFreelancer : null;
  const aboutMe = data.myRole === 'CLIENT' ? data.byFreelancer : data.myRole === 'FREELANCER' ? data.byClient : null;
  return (
    <section aria-labelledby="wp-reviews" className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 id="wp-reviews" className="text-h4">{t('wpReview.title')}</h2>
      {!completed && <p className="mt-1 text-sm text-muted-foreground">{t('wpReview.waiting')}</p>}

      {data.myRole ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {/* Phần của mình: chưa đánh giá thì có nút mở form, đã đánh giá thì dẫn tới mục Đánh giá */}
          <div className="flex min-w-0 flex-col justify-between gap-3 rounded-xl border border-border bg-primary-50/50 p-4 dark:bg-primary/10">
            {data.canReview ? (
              <>
                <p className="text-sm">{t(data.myRole === 'CLIENT' ? 'wpReview.askFreelancer' : 'wpReview.askClient')}</p>
                <Button className="self-start" onClick={() => setOpen(true)} leftIcon={<Star className="h-4 w-4" />}>
                  {rateLabel}
                </Button>
              </>
            ) : mine ? (
              <>
                <p className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
                  {t('wpReview.doneMine')}
                </p>
                {/* Mở mục Đánh giá, lọc sẵn theo tên dự án này (dữ liệu ở đó gắn với dự án qua tên) */}
                <Link
                  to={projectTitle ? `/reviews?project=${encodeURIComponent(projectTitle)}` : '/reviews'}
                  className="group inline-flex items-center gap-1.5 self-start text-sm font-semibold text-primary-text hover:underline">
                  {t('wpReview.viewThis')}
                  <ArrowRight className="h-3.5 w-3.5 transition-transform motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">{t('wpReview.none')}</p>
            )}
          </div>
          <ReviewCard title={t(data.myRole === 'CLIENT' ? 'wpReview.aboutYouByFreelancer' : 'wpReview.aboutYouByClient')} review={aboutMe} />
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <ReviewCard title={t('wpReview.byClient')} review={data.byClient} />
          <ReviewCard title={t('wpReview.byFreelancer')} review={data.byFreelancer} />
        </div>
      )}

      <Dialog open={open} onOpenChange={(value) => !sending && setOpen(value)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{rateLabel}</DialogTitle>
            <DialogDescription>{t('wpReview.lead')}</DialogDescription>
          </DialogHeader>
          <fieldset>
            <legend className="text-sm font-medium">{t('wpReview.stars')}</legend>
            <div className="mt-1 flex">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  aria-label={`${star}/5`}
                  aria-pressed={rating === star}
                  onClick={() => setRating(star)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-sm hover:bg-muted"
                >
                  <Star
                    aria-hidden="true"
                    className={cn('h-7 w-7', star <= rating ? 'fill-amber-brand text-amber-brand' : 'text-muted-foreground/50')}
                  />
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block text-sm font-medium">
            {t('wpReview.note')}
            <Textarea
              value={note}
              maxLength={255}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('wpReview.notePlaceholder')}
              className="mt-1.5"
            />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={sending}>
              {t('chat.close')}
            </Button>
            <Button onClick={submit} disabled={!rating} loading={sending} leftIcon={<Star className="h-4 w-4" />}>
              {t('wpReview.submit')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ReviewCard({ title, review }: { title: string; review: ProjectReview | null }) {
  const { t } = useLanguage();
  return (
    <div className="min-w-0 rounded-xl border border-border p-4">
      <p className="text-caption text-muted-foreground">{title}</p>
      {review ? (
        <>
          <RatingStars rating={review.rating ?? 0} size="md" className="mt-1" />
          {review.note && <p className="mt-2 whitespace-pre-line break-words text-sm">{review.note}</p>}
        </>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">{t('wpReview.none')}</p>
      )}
    </div>
  );
}

export default ProjectReviews;
