import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { notification } from 'antd';
import { MessageSquare, Pencil, Plus, Share2, ThumbsUp, Trash2, UserCheck } from 'lucide-react';
import api from '@/api/axiosConfig';
import { Textarea } from '@/components/ui/textarea';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { DemoTag } from '@/components/common/DemoNotice';
import { PostComments } from '@/components/community/PostComments';
import { useLanguage } from '@/contexts/LanguageContext';
import { useEmployerDirectory } from '@/hooks/useEmployerDirectory';
import { useFeedActivity } from '@/hooks/useFeedActivity';
import { formatDate } from '@/lib/currency';
import { cn } from '@/lib/utils';
import type { CommunityPost, FeedItem } from '@/lib/feed';

const MAX_POST = 3000;

function readUserId(): number | undefined {
  try {
    const id = JSON.parse(localStorage.getItem('userInfo') || '{}')?.userId;
    return id === undefined || id === null ? undefined : Number(id);
  } catch {
    return undefined;
  }
}

const ACTION =
  'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md px-1.5 text-sm font-medium transition-colors hover:bg-accent motion-safe:active:scale-[0.98]';

export function FeedPost({
  item,
  showFollow = true,
  onChanged,
  onDeleted,
}: {
  item: FeedItem;
  showFollow?: boolean;
  /** Bài tự đăng: gọi sau khi sửa thành công với dữ liệu máy chủ trả về. */
  onChanged?: (post: CommunityPost) => void;
  /** Bài tự đăng: gọi sau khi xóa thành công. */
  onDeleted?: (id: number) => void;
}) {
  const { t } = useLanguage();
  const { sampleCompany } = useEmployerDirectory();
  const { busy, follows, followsReady, stat, signedIn, signIn, refresh, toggleLike, toggleFollow } = useFeedActivity(item.id);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.body ?? '');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const panel = useId();
  const own = item.post;
  // canEdit của máy chủ = tác giả hoặc ADMIN; chỉ tác giả được sửa, ADMIN chỉ xóa
  const isAuthor = Boolean(own) && own?.authorUserId === readUserId();
  // Chỉ theo dõi được công ty (company:) và freelancer (person:)
  const followable = /^(company|person):/.test(item.author.id);

  const save = async () => {
    if (!own) return;
    const text = draft.trim();
    if (!text || text.length > MAX_POST) return;
    setSaving(true);
    try {
      const res = (await api.put(`/v1/community/posts/${own.id}`, { body: text, imageUrl: own.imageUrl ?? null })) as {
        data?: CommunityPost;
      };
      if (res.data) onChanged?.(res.data);
      setEditing(false);
      notification.success({ message: t('feed.saved') });
    } catch (error) {
      console.error('Update post failed:', error);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!own) return;
    try {
      await api.delete(`/v1/community/posts/${own.id}`);
      onDeleted?.(own.id);
      notification.success({ message: t('feed.deleted') });
    } catch (error) {
      console.error('Delete post failed:', error);
    }
  };

  const { author } = item;
  const liked = Boolean(stat?.liked);
  const following = follows.includes(author.id);
  // Chỉ gắn nhãn từng bài khi dữ liệu mẫu mượn tên một thương hiệu thật
  const borrowed = author.kind === 'company' && sampleCompany(author.image)?.brandId;

  const share = async () => {
    const url = new URL(item.to, window.location.origin).href;
    try {
      if (navigator.share) await navigator.share({ title: item.title, url });
      else {
        await navigator.clipboard.writeText(url);
        notification.success({ message: t('jobDetail.linkCopied') });
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') notification.error({ message: t('jobDetail.shareFailed') });
    }
  };

  return (
    <article className="min-w-0 overflow-hidden rounded-lg border border-border bg-card">
      <header className="flex items-start gap-3 p-4 sm:px-5">
        <CompanyLogo
          src={author.image}
          name={author.name}
          fit={author.kind === 'person' ? 'cover' : 'contain'}
          className={cn('bg-card', author.kind === 'person' && 'rounded-full')}
        />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[15px] font-semibold">
            <Link to={author.to} className="break-words hover:text-primary-text hover:underline">
              {author.name}
            </Link>
            {borrowed && <DemoTag />}
          </p>
          {author.detail && <p className="line-clamp-1 text-caption text-muted-foreground">{author.detail}</p>}
          <p className="text-caption text-muted-foreground">
            {t(`feed.origin.${item.origin}`)}
            {item.date && (
              <time dateTime={item.date} className="ml-2 tabular-nums">
                {formatDate(item.date)}
              </time>
            )}
            {own?.edited && <span className="ml-2">· {t('feed.edited')}</span>}
          </p>
        </div>
        {own?.canEdit && !editing && (
          <div className="flex shrink-0 gap-0.5">
            {isAuthor && (
            <Button
              variant="ghost"
              aria-label={t('feed.edit')}
              onClick={() => {
                setDraft(item.body ?? '');
                setEditing(true);
              }}
              className="px-2 text-foreground/75"
            >
              <Pencil aria-hidden="true" />
            </Button>
            )}
            <Button
              variant="ghost"
              aria-label={t('feed.delete')}
              onClick={() => setConfirmDelete(true)}
              className="px-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        )}
        {showFollow && followable && !own?.canEdit && (
          <Button
            variant="ghost"
            aria-pressed={following}
            aria-label={`${t(following ? 'feed.following' : 'feed.follow')}: ${author.name}`}
            disabled={!followsReady || busy}
            onClick={() => toggleFollow(author.id)}
            className="shrink-0 gap-1.5 px-2 text-primary-text"
          >
            {following ? <UserCheck aria-hidden="true" /> : <Plus aria-hidden="true" />}
            <span className="hidden sm:inline">{t(following ? 'feed.following' : 'feed.follow')}</span>
          </Button>
        )}
      </header>

      <div className="px-4 pb-4 sm:px-5">
        {item.title && (
          <h3 className="text-h4">
            <Link to={item.to} className="break-words hover:text-primary-text">
              {item.title}
            </Link>
          </h3>
        )}
        {editing ? (
          <div>
            <Textarea
              value={draft}
              maxLength={MAX_POST}
              onChange={(e) => setDraft(e.target.value)}
              aria-label={t('feed.edit')}
              className="min-h-[96px]"
            />
            <div className="mt-2 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(false)} disabled={saving}>
                {t('common.cancel')}
              </Button>
              <Button onClick={save} loading={saving} disabled={!draft.trim()}>
                {t('feed.save')}
              </Button>
            </div>
          </div>
        ) : (
          item.body && (
            <p
              className={cn(
                'whitespace-pre-line break-words text-sm leading-6 text-foreground/90',
                own ? 'line-clamp-[12] text-[15px]' : 'mt-1.5 line-clamp-4',
              )}
            >
              {item.body}
            </p>
          )
        )}
        {own?.imageUrl && (
          <img
            src={own.imageUrl}
            alt={t('feed.postImage').replace('{name}', author.name)}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="mt-3 max-h-[420px] w-full rounded-md border border-border object-cover"
            onError={(e) => {
              e.currentTarget.hidden = true;
            }}
          />
        )}
        {Boolean(item.tags?.length) && <p className="mt-2 text-caption text-primary-text">{item.tags?.slice(0, 4).join(', ')}</p>}
      </div>

      <div className="flex gap-1 border-t border-border p-1">
        <button type="button" aria-pressed={liked} disabled={busy} onClick={() => toggleLike(item.id)} className={cn(ACTION, liked ? 'text-primary-text' : 'text-foreground/75')}>
          <ThumbsUp className={cn('h-4 w-4', liked && 'fill-current')} aria-hidden="true" />
          {t(liked ? 'feed.liked' : 'feed.like')}
          {Boolean(stat?.likes) && <span className="tabular-nums">({stat?.likes})</span>}
        </button>
        <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)} className={cn(ACTION, 'text-foreground/75')}>
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          {t('feed.comment')}
          {Boolean(stat?.comments) && <span className="tabular-nums">({stat?.comments})</span>}
        </button>
        <button type="button" onClick={share} className={cn(ACTION, 'text-foreground/75')}>
          <Share2 className="h-4 w-4" aria-hidden="true" />
          {t('jobDetail.share')}
        </button>
      </div>

      {own && (
        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('feed.delete')}</AlertDialogTitle>
              <AlertDialogDescription>{t('feed.deleteConfirm')}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t('common.cancel')}</AlertDialogCancel>
              <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                {t('feed.delete')}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      <div id={panel} hidden={!open} className="space-y-3 border-t border-border p-4 sm:px-5">
        {open && (
          <PostComments target={item.id} signedIn={signedIn} onSignIn={signIn} onChange={() => refresh(item.id)} />
        )}
      </div>
    </article>
  );
}

export default FeedPost;
