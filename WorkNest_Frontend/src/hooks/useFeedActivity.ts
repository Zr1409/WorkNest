import { useEffect, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '@/api/axiosConfig';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { notification } from '@/lib/notify';
import { rememberReturnTo } from '@/lib/returnTo';

export interface PostStat {
  target: string;
  likes: number;
  comments: number;
  liked: boolean;
}

interface Activity {
  viewer: string | null;
  follows: string[];
  followsReady: boolean;
  stats: Map<string, PostStat>;
}

/*
 * Thích, theo dõi và bình luận nằm trong MySQL (/api/v1/community).
 * Các bài trên cùng màn hình gộp vào một lần đọc, tối đa 100 bài mỗi lần.
 */
let state: Activity = { viewer: null, follows: [], followsReady: false, stats: new Map() };
let followRevision = 0;
const listeners = new Set<() => void>();
let queued = new Set<string>();
let scheduled = false;

function set(next: Activity) {
  state = next;
  listeners.forEach((notify) => notify());
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};

async function readSummary(targets: string[]) {
  const { viewer } = state;
  if (!viewer) return;
  const revision = followRevision;
  const { data } = await api.get('/v1/community/summary', { params: { targets: targets.join(',') } });
  // Đã đổi tài khoản trong lúc chờ thì bỏ kết quả cũ
  if (state.viewer !== viewer) return;
  const stats = new Map(state.stats);
  (data.stats as PostStat[]).forEach((stat) => stats.set(stat.target, stat));
  // Phản hồi thống kê cũ không được ghi đè thao tác theo dõi vừa lưu.
  set({ viewer, stats, follows: revision === followRevision ? data.follows : state.follows, followsReady: true });
}

function request(target?: string) {
  if (target) queued.add(target);
  if (scheduled) return;
  scheduled = true;
  queueMicrotask(() => {
    scheduled = false;
    const all = [...queued];
    queued = new Set();
    for (let at = 0; at === 0 || at < all.length; at += 100) {
      readSummary(all.slice(at, at + 100)).catch((error: unknown) => {
        console.error('Error loading community activity:', error);
        set({ ...state, followsReady: true });
      });
    }
  });
}

/** Truyền mã bài để lấy số lượt của bài đó; bỏ trống khi chỉ cần danh sách theo dõi. */
export function useFeedActivity(target?: string) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const { session, userInfo } = useAuth() as unknown as {
    session: { status: string };
    userInfo: { userId?: number } | null;
  };
  const [busy, setBusy] = useState(false);
  const current = useSyncExternalStore(subscribe, () => state);
  const signedIn = session.status === 'verified';
  const viewer = session.status === 'checking' ? null : signedIn ? `user:${userInfo?.userId}` : 'guest';
  const sameViewer = current.viewer === viewer;

  useEffect(() => {
    if (!viewer) return;
    if (state.viewer !== viewer) set({ viewer, follows: [], followsReady: false, stats: new Map() });
    request(target);
  }, [target, viewer]);

  const signIn = () => {
    rememberReturnTo();
    navigate('/login');
  };

  const save = async (kind: 'likes' | 'follows', id: string, on: boolean) => {
    if (!signedIn) return signIn();
    if (busy) return;
    setBusy(true);
    try {
      const url = `/v1/community/${kind}?target=${encodeURIComponent(id)}`;
      await (on ? api.put(url) : api.delete(url));
      if (state.viewer !== viewer) return;
      if (kind === 'follows') {
        followRevision++;
        const follows = on ? [...new Set([...state.follows, id])] : state.follows.filter((item) => item !== id);
        set({ ...state, follows, followsReady: true });
      } else {
        await readSummary([id]);
      }
    } catch (error) {
      console.error('Error saving community activity:', error);
      notification.error({ message: t('feed.actionFailed') });
    } finally {
      setBusy(false);
    }
  };

  return {
    busy,
    signedIn,
    signIn,
    follows: sameViewer ? current.follows : [],
    followsReady: sameViewer && current.followsReady,
    stat: sameViewer && target ? current.stats.get(target) : undefined,
    refresh: request,
    toggleLike: (id: string) => save('likes', id, !current.stats.get(id)?.liked),
    toggleFollow: (id: string) => save('follows', id, !current.follows.includes(id)),
  };
}
