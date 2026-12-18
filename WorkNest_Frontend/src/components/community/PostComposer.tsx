import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Send, X } from 'lucide-react';
import { IconAddImage } from '@/components/icons';
import api from '@/api/axiosConfig';
import userService from '@/api/userService';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { notification } from '@/lib/notify';
import type { CommunityPost } from '@/lib/feed';

export const MAX_POST = 3000;
/** Khớp quy tắc máy chủ (ImageFiles): ảnh điểm, tối đa 10 MB. */
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_TYPES = 'image/png,image/jpeg,image/gif,image/webp,image/avif';

/** Ô đăng bài trên bảng tin. Chỉ nhà tuyển dụng và freelancer đăng được (máy chủ kiểm tra lại). */
export function PostComposer({ onCreated }: { onCreated: (post: CommunityPost) => void }) {
  const { t } = useLanguage();
  const { session } = useAuth();
  const [body, setBody] = useState('');
  const [image, setImage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const role = session.role;
  if (session.status === 'checking') return null;
  if (role !== 'CLIENT' && role !== 'FREELANCER') {
    if (role) return null; // ADMIN: không đăng bài
    return (
      <p className="rounded-lg border border-dashed border-border bg-card px-4 py-3 text-sm text-muted-foreground">
        <Link to="/login" className="font-semibold text-primary-text hover:underline">
          {t('login')}
        </Link>{' '}
        · {t('feed.compose.signIn')}
      </p>
    );
  }

  const text = body.trim();
  const submit = async () => {
    if (!text || text.length > MAX_POST) return;
    setSending(true);
    try {
      const res = (await api.post('/v1/community/posts', { body: text, imageUrl: image.trim() || null })) as {
        data?: CommunityPost;
      };
      if (!res.data) throw new Error('Empty post response');
      onCreated(res.data);
      setBody('');
      setImage('');
      notification.success({ message: t('feed.compose.posted') });
    } catch (error) {
      // Lỗi 400 (độ dài, ảnh, đăng quá nhanh) đã được interceptor hiện kèm thông điệp máy chủ
      console.error('Create post failed:', error);
    } finally {
      setSending(false);
    }
  };

  // Chọn file → tải lên kho ảnh (POST /api/images/upload) → giữ URL trả về để gửi kèm bài
  const pickImage = async (file?: File) => {
    if (!file) return;
    if (file.size > MAX_IMAGE_BYTES) {
      notification.error({ message: t('feed.compose.imageTooLarge') });
      return;
    }
    setUploading(true);
    try {
      const url = await userService.uploadImage(file, 'worknest_community');
      if (!url) throw new Error('Empty upload response');
      setImage(url);
    } catch (error) {
      console.error('Upload post image failed:', error);
      notification.error({ message: t('feed.compose.uploadFailed') });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section aria-labelledby="feed-compose" className="rounded-lg border border-border bg-card p-4 sm:px-5">
      <h2 id="feed-compose" className="text-[15px] font-semibold">
        {t('feed.compose.title')}
      </h2>
      <Textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={MAX_POST}
        rows={3}
        placeholder={t('feed.compose.placeholder')}
        aria-label={t('feed.compose.title')}
        className="mt-2 min-h-[88px]"
      />
      {(image || uploading) && (
        <div className="relative mt-2 inline-block max-w-full overflow-hidden rounded-lg border border-border bg-muted">
          {uploading ? (
            <div className="flex h-32 w-48 items-center justify-center gap-2 text-sm text-muted-foreground" aria-live="polite">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {t('feed.compose.uploading')}
            </div>
          ) : (
            <>
              <img src={image} alt="" className="block max-h-56 w-auto max-w-full object-contain" />
              <button
                type="button"
                onClick={() => setImage('')}
                aria-label={t('feed.compose.removeImage')}
                className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-ink/70 text-white transition-colors hover:bg-ink"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept={IMAGE_TYPES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void pickImage(e.target.files?.[0])}
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={uploading || sending}
          onClick={() => fileRef.current?.click()}
          className="gap-1.5 px-2 text-foreground/75"
        >
          <IconAddImage size={18} className="h-[18px] w-[18px]" aria-hidden="true" />
          {t(image ? 'feed.compose.changeImage' : 'feed.compose.addImage')}
        </Button>
        <span className="ml-auto text-caption tabular-nums text-muted-foreground">
          {t('feed.compose.count').replace('{n}', body.length.toLocaleString())}
        </span>
        <Button type="button" onClick={submit} disabled={!text || uploading} loading={sending} leftIcon={<Send className="h-4 w-4" />}>
          {t('feed.compose.submit')}
        </Button>
      </div>
    </section>
  );
}

export default PostComposer;
