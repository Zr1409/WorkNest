/*
 * Bảng tin gồm bài do client/freelancer tự đăng (bảng community_posts, GET /v1/community/posts) và các mục dựng từ
 * nội dung đã có: tin tuyển đang mở, phần giới thiệu trong hồ sơ, bài cẩm nang. Không tự viết bài thay cho công ty hay người dùng.
 */
export interface FeedItem {
  id: string;
  origin: 'job' | 'profile' | 'guide' | 'post';
  author: {
    id: string;
    kind: 'company' | 'person' | 'worknest';
    name: string;
    detail?: string;
    image?: string | null;
    to: string;
  };
  title: string;
  body?: string;
  tags?: string[];
  date?: string;
  to: string;
  /** Chỉ có ở bài do client/freelancer tự đăng (origin = 'post'). */
  post?: { id: number; authorUserId: number; canEdit: boolean; imageUrl?: string | null; edited: boolean };
}

export interface FeedJob {
  id: number;
  title: string;
  description?: string;
  companyName?: string;
  companyImage?: string | null;
  categoryName?: string;
  skillName?: string[];
  createdAt?: string;
  remainingTimeInHours?: number;
  client?: { id: number };
}

export interface FeedPerson {
  id: number;
  name: string;
  avatar?: string | null;
  description?: string;
  categoryName?: string;
  skills?: string[];
}

export function postFromJob(job: FeedJob): FeedItem | null {
  if (!job.client || !job.companyName) return null;
  return {
    id: `job:${job.id}`,
    origin: 'job',
    author: {
      id: `company:${job.client.id}`,
      kind: 'company',
      name: job.companyName,
      detail: job.categoryName,
      image: job.companyImage,
      to: `/companies/${job.client.id}`,
    },
    title: job.title,
    body: job.description,
    tags: job.skillName,
    date: job.createdAt,
    to: `/jobs/${job.id}`,
  };
}

export function postFromPerson(person: FeedPerson): FeedItem | null {
  if (!person.description?.trim()) return null;
  return {
    id: `profile:${person.id}`,
    origin: 'profile',
    author: {
      id: `person:${person.id}`,
      kind: 'person',
      name: person.name,
      detail: person.categoryName,
      image: person.avatar,
      to: `/freelancers/${person.id}`,
    },
    title: person.categoryName || person.name,
    body: person.description,
    tags: person.skills,
    to: `/freelancers/${person.id}`,
  };
}

/** Bài đăng trả về từ GET/POST/PUT /v1/community/posts. */
export interface CommunityPost {
  id: number;
  target: string;
  authorUserId: number;
  authorName: string;
  authorAvatar?: string | null;
  authorRole?: string | null;
  /** "company:<clientId>" | "person:<freelancerId>" | null — dùng để theo dõi. */
  authorTarget?: string | null;
  authorLink?: string | null;
  body: string;
  imageUrl?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  canEdit: boolean;
}

export interface CommunityPostPage {
  items: CommunityPost[];
  nextBefore: number | null;
}

export function postFromCommunity(post: CommunityPost): FeedItem {
  const company = post.authorTarget?.startsWith('company:');
  return {
    id: post.target,
    origin: 'post',
    author: {
      id: post.authorTarget ?? `user:${post.authorUserId}`,
      kind: company ? 'company' : 'person',
      name: post.authorName?.trim() || 'WorkNest',
      image: post.authorAvatar,
      to: post.authorLink ?? '/community',
    },
    title: '',
    body: post.body,
    date: post.createdAt,
    to: `/community?post=${post.id}`,
    post: { id: post.id, authorUserId: post.authorUserId, canEdit: post.canEdit, imageUrl: post.imageUrl, edited: Boolean(post.updatedAt) },
  };
}
