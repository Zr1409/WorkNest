import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '@/api/axiosConfig';
import { Button } from '@/components/ui/button';
import { CompanyLogo } from '@/components/common/CompanyLogo';
import { DemoNotice } from '@/components/common/DemoNotice';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { FeedPost } from '@/components/community/FeedPost';
import { FollowingList } from '@/components/community/FollowingList';
import { PostComposer } from '@/components/community/PostComposer';
import { useGuides } from '@/hooks/useGuides';
import { GuideCover } from '@/components/common/GuideCover';
import { useLanguage } from '@/contexts/LanguageContext';
import { useDirectories } from '@/hooks/useDirectories';
import { useFeedActivity } from '@/hooks/useFeedActivity';
import { postFromCommunity, postFromJob, postFromPerson } from '@/lib/feed';
import type { CommunityPost, CommunityPostPage, FeedItem, FeedJob, FeedPerson } from '@/lib/feed';
import { cn } from '@/lib/utils';

const STEP = 8;
const FILTERS = ['all', 'posts', 'company', 'person', 'worknest', 'following'] as const;
/** Số bài đăng tải mỗi lần (máy chủ cho tối đa 50). */
const POST_PAGE = 50;

/** Bảng tin nghề nghiệp: bài do client/freelancer đăng, cộng với mục dựng từ tin tuyển, hồ sơ và cẩm nang. */
export default function Community() {
  const { t, language } = useLanguage();
  const { guides: articles, status: guideStatus, retry: retryGuides } = useGuides();
  const { follows, followsReady, busy, toggleFollow } = useFeedActivity();
  const [params, setParams] = useSearchParams();
  const [jobs, setJobs] = useState<FeedJob[]>([]);
  const show = useDirectories();
  const filters = FILTERS.filter((key) => (key !== 'company' || show.employers) && (key !== 'person' || show.freelancers));
  const [people, setPeople] = useState<FeedPerson[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [nextBefore, setNextBefore] = useState<number | null>(null);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);
  const focusPost = params.get('post');
  const [load, setLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [shown, setShown] = useState(STEP);
  const [reloadKey, setReloadKey] = useState(0);
  const filter = filters.find((key) => key === params.get('show')) ?? 'all';

  useEffect(() => {
    let active = true;
    const list = (path: string, headers?: Record<string, string>) =>
      api.get(path, { headers }).then((res: { data?: unknown }) => {
        if (!Array.isArray(res.data)) throw new Error(`Unexpected ${path} response`);
        return res.data;
      });

    setLoad('loading');
    const postPage = api.get('/v1/community/posts', { params: { size: POST_PAGE } }) as Promise<{ data?: CommunityPostPage }>;
    Promise.allSettled([list('/v1/jobs?freelancerId=0'), list('/v1/freelancers'), postPage]).then(([jobList, personList, postList]) => {
      if (!active) return;
      // Bài đăng lỗi không chặn phần còn lại của bảng tin
      const page = postList.status === 'fulfilled' ? postList.value.data : undefined;
      setPosts(page?.items ?? []);
      setNextBefore(page?.nextBefore ?? null);
      if (jobList.status === 'rejected') {
        setLoad('error');
        return;
      }
      const open = (jobList.value as FeedJob[]).filter((job) => (job.remainingTimeInHours ?? 1) > 0);
      setJobs(open.sort((a, b) => Date.parse(b.createdAt ?? '') - Date.parse(a.createdAt ?? '')));
      setPeople(personList.status === 'fulfilled' ? (personList.value as FeedPerson[]) : []);
      setLoad('ready');
    });
    return () => {
      active = false;
    };
  }, [language, reloadKey]);

  const loadMorePosts = async () => {
    if (nextBefore === null) return;
    setLoadingMorePosts(true);
    try {
      const res = (await api.get('/v1/community/posts', { params: { size: POST_PAGE, before: nextBefore } })) as {
        data?: CommunityPostPage;
      };
      setPosts((current) => [...current, ...(res.data?.items ?? [])]);
      setNextBefore(res.data?.nextBefore ?? null);
    } catch (error) {
      console.error('Load more posts failed:', error); // interceptor đã báo lỗi cho người dùng
    } finally {
      setLoadingMorePosts(false);
    }
  };

  const items = useMemo(() => {
    const own = posts.map(postFromCommunity);
    if (focusPost) return own.filter((post) => post.post?.id === Number(focusPost));
    const company = show.employers ? jobs.flatMap((job) => postFromJob(job) ?? []) : [];
    const person = show.freelancers ? people.flatMap((entry) => postFromPerson(entry) ?? []) : [];
    const guides: FeedItem[] = articles.map((guide) => ({
      id: `guide:${guide.slug}`,
      origin: 'guide',
      author: { id: 'worknest', kind: 'worknest', name: 'WorkNest', image: '/assets/worknest/brand/worknest-mark.webp', to: '/blog' },
      title: guide.title,
      body: guide.lead,
      to: `/blog/${guide.slug}`,
    }));
    if (filter === 'posts') return own;
    if (filter === 'company') return company;
    if (filter === 'person') return person;
    if (filter === 'worknest') return guides;

    const mixed: FeedItem[] = [];
    // Mỗi lượt: 2 bài đăng, 2 tin tuyển, 1 hồ sơ, 1 cẩm nang
    for (let i = 0; i * 2 < own.length || i * 2 < company.length || i < person.length || i < guides.length; i++) {
      mixed.push(
        ...own.slice(i * 2, i * 2 + 2),
        ...company.slice(i * 2, i * 2 + 2),
        ...person.slice(i, i + 1),
        ...guides.slice(i, i + 1),
      );
    }
    return filter === 'following' ? mixed.filter((post) => follows.includes(post.author.id)) : mixed;
  }, [filter, focusPost, follows, jobs, people, posts, show.employers, show.freelancers, articles]);

  const hiring = useMemo(() => {
    const map = new Map<string, { post: FeedItem; total: number }>();
    jobs.forEach((job) => {
      const post = postFromJob(job);
      if (post) map.set(post.author.id, { post, total: (map.get(post.author.id)?.total ?? 0) + 1 });
    });
    return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 5);
  }, [jobs]);

  return (
    <div className="bg-background">
      <div className="container grid grid-cols-[minmax(0,1fr)] gap-8 py-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:py-8 xl:grid-cols-[220px_minmax(0,1fr)_280px]">
        <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <h1 className="text-title text-balance lg:text-2xl lg:leading-8">{t('feed.title')}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t('feed.lead')}</p>
          <div role="group" aria-label={t('feed.filter')} className="mt-4 flex flex-wrap gap-1 lg:flex-col">
            {filters.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={filter === key}
                onClick={() => {
                  setShown(STEP);
                  setParams(key === 'all' ? {} : { show: key }, { replace: true });
                }}
                className={cn(
                  'min-h-11 shrink-0 rounded-md px-3 text-left text-sm font-medium transition-colors',
                  filter === key ? 'bg-primary/10 text-primary-text' : 'text-foreground/75 hover:bg-accent',
                )}
              >
                {t(`feed.filter.${key}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="min-w-0 max-w-[720px] space-y-4">
          {filter === 'following' && followsReady && follows.length > 0 && (
            <FollowingList targets={follows} people={people} posts={items} busy={busy} onUnfollow={toggleFollow} />
          )}
          <PostComposer
            onCreated={(post) => {
              setPosts((current) => [post, ...current]);
              setShown((n) => n + 1);
            }}
          />
          <DemoNotice messageKey="feed.source" />
          <h2 className="sr-only">{t(`feed.filter.${filter}`)}</h2>
          {(filter === 'worknest' ? guideStatus === 'loading' : load === 'loading') || (filter === 'following' && !followsReady) ? (
            <div aria-busy="true" className="space-y-4">
              {[0, 1, 2].map((row) => (
                <div key={row} className="space-y-4 rounded-lg border border-border bg-card p-5">
                  <div className="flex gap-3">
                    <div className="skeleton h-12 w-12 rounded-md" />
                    <div className="flex-1 space-y-2">
                      <div className="skeleton h-4 w-1/2 rounded" />
                      <div className="skeleton h-3 w-1/3 rounded" />
                    </div>
                  </div>
                  <div className="skeleton h-16 rounded-md" />
                </div>
              ))}
            </div>
          ) : (filter === 'worknest' ? guideStatus !== 'ready' : load === 'error') ? (
            <ErrorState onRetry={filter === 'worknest' ? retryGuides : () => setReloadKey((key) => key + 1)} />
          ) : filter === 'following' && follows.length > 0 && items.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">{t('feed.noFollowingPosts')}</p>
          ) : items.length === 0 ? (
            <EmptyState photo="about" title={t(filter === 'following' ? 'feed.emptyFollowing' : 'feed.empty')} />
          ) : (
            <>
              {items.slice(0, shown).map((item) => (
                <FeedPost
                  key={item.id}
                  item={item}
                  showFollow={filter !== 'following'}
                  onChanged={(post) => setPosts((current) => current.map((p) => (p.id === post.id ? post : p)))}
                  onDeleted={(id) => setPosts((current) => current.filter((p) => p.id !== id))}
                />
              ))}
              {shown < items.length ? (
                <Button variant="outline" onClick={() => setShown(shown + STEP)} className="w-full">
                  {t('feed.more')}
                </Button>
              ) : (
                (filter === 'posts' || filter === 'all') &&
                nextBefore !== null && (
                  <Button variant="outline" onClick={loadMorePosts} loading={loadingMorePosts} className="w-full">
                    {t('feed.more')}
                  </Button>
                )
              )}
            </>
          )}
        </div>

        <aside className="hidden min-w-0 space-y-8 xl:sticky xl:top-24 xl:block xl:self-start">
          {articles.length > 0 && (
            <section aria-labelledby="feed-guides">
              <h2 id="feed-guides" className="text-h4">{t('landing.guides')}</h2>
              <ul className="mt-3 space-y-3">
                {articles.slice(0, 3).map((guide) => (
                  <li key={guide.slug}>
                    <Link
                      to={`/blog/${guide.slug}`}
                      className="card-lift group block overflow-hidden rounded-xl border border-border bg-card"
                    >
                      <GuideCover cover={guide.cover} sizes="280px" className="aspect-[16/8] w-full" />
                      <span className="block p-3 text-sm font-semibold leading-5 [overflow-wrap:anywhere] group-hover:text-primary-text">
                        {guide.title}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {show.employers && hiring.length > 0 && (
            <section aria-labelledby="feed-hiring">
              <h2 id="feed-hiring" className="text-h4">{t('home.board.companies')}</h2>
              <ul className="mt-2">
                {hiring.map(({ post, total }) => (
                  <li key={post.author.id} className="border-b border-border">
                    <Link to={post.author.to} className="group flex items-center gap-3 py-3">
                      <CompanyLogo src={post.author.image} name={post.author.name} size="sm" className="bg-card" />
                      <span className="min-w-0 text-sm">
                        <span className="block truncate font-semibold group-hover:text-primary-text">{post.author.name}</span>
                        <span className="block text-caption text-nest-text">{t('home.board.openCount').replace('{n}', String(total))}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
