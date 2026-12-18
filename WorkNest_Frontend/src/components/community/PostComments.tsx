import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import api from '@/api/axiosConfig';
import { Button } from '@/components/ui/button';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { useLanguage } from '@/contexts/LanguageContext';
import { confirmDelete } from '@/lib/confirmDelete';
import { formatDate } from '@/lib/currency';
import { notification } from '@/lib/notify';

interface PostComment {
  id: number;
  userId: number;
  name: string;
  avatar: string | null;
  body: string;
  createdAt: string;
  canDelete: boolean;
}

interface PostCommentsProps {
  target: string;
  signedIn: boolean;
  onSignIn: () => void;
  /** Gọi sau khi gửi hoặc xóa để cập nhật số bình luận. */
  onChange: () => void;
}

/** Bình luận công khai của một bài; chỉ tải khi người dùng mở ra. */
export function PostComments({ target, signedIn, onSignIn, onChange }: PostCommentsProps) {
  const { t } = useLanguage();
  const [items, setItems] = useState<PostComment[]>([]);
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    setLoad('loading');
    api
      .get('/v1/community/comments', { params: { target } })
      .then(({ data }) => {
        if (!active) return;
        setItems(data);
        setLoad('ready');
      })
      .catch((error: unknown) => {
        console.error('Error loading comments:', error);
        if (active) setLoad('error');
      });
    return () => {
      active = false;
    };
  }, [target, signedIn, reloadKey]);

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      const { data } = await api.post('/v1/community/comments', { target, body });
      setItems(data);
      setLoad('ready');
      setDraft('');
      onChange();
    } catch (error) {
      console.error('Error sending comment:', error);
      notification.error({ message: t('feed.actionFailed') });
    } finally {
      setSending(false);
    }
  };

  const remove = async (id: number) => {
    try {
      await api.delete(`/v1/community/comments/${id}`);
      setItems((now) => now.filter((item) => item.id !== id));
      onChange();
    } catch (error) {
      console.error('Error deleting comment:', error);
      notification.error({ message: t('feed.actionFailed') });
    }
  };

  return (
    <>
      {load === 'loading' ? (
        <div aria-busy="true" className="skeleton h-12 rounded-md" />
      ) : load === 'error' ? (
        <p role="alert" className="text-sm text-muted-foreground">
          {t('feed.commentsFailed')}{' '}
          <button type="button" onClick={() => setReloadKey((key) => key + 1)} className="min-h-11 font-semibold text-primary-text underline">
            {t('feed.retry')}
          </button>
        </p>
      ) : items.length === 0 ? (
        <p className="text-caption text-muted-foreground">{t('feed.noComments')}</p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-start gap-2.5">
              <CompanyLogo src={item.avatar} name={item.name} fit="cover" size="sm" className="rounded-full" />
              <div className="min-w-0 flex-1 rounded-md bg-muted px-3 py-2 text-sm">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="break-words font-semibold">{item.name}</span>
                  <time dateTime={item.createdAt} className="text-caption tabular-nums text-muted-foreground">
                    {formatDate(item.createdAt)}
                  </time>
                </p>
                <p className="whitespace-pre-line break-words">{item.body}</p>
              </div>
              {item.canDelete && (
                <button
                  type="button"
                  aria-label={t('feed.removeComment')}
                  onClick={() => confirmDelete(() => remove(item.id))}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-md text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {signedIn ? (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={500}
            aria-label={t('feed.writePublic')}
            placeholder={t('feed.writePublic')}
            className="h-11 min-w-0 flex-[1_1_200px] rounded-md border border-input bg-card px-3 text-base sm:text-sm"
          />
          <Button type="submit" disabled={!draft.trim() || sending}>
            {t('feed.send')}
          </Button>
        </form>
      ) : (
        <Button variant="outline" onClick={onSignIn}>
          {t('feed.signInComment')}
        </Button>
      )}
    </>
  );
}

export default PostComments;
