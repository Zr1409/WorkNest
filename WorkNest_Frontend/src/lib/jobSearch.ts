/*
 * Đọc điều kiện tìm việc từ URL và áp lên danh sách.
 * Khi backend có tìm kiếm và phân trang, chỉ cần gửi JobQuery lên API và bỏ filterJobs/sortJobs.
 */

export interface JobListItem {
  id: number;
  title: string;
  description?: string;
  companyName?: string;
  companyImage?: string;
  companyAddress?: string;
  categoryName?: string;
  skillName?: string[];
  fromPrice: number;
  toPrice: number;
  hourWork?: number;
  statusJob?: string;
  seen?: boolean;
  jobOpportunity?: boolean;
  /** API danh sách chưa trả hai trường này: bộ lọc tương ứng chỉ hiện khi có dữ liệu thật. */
  workMode?: 'REMOTE' | 'ONSITE' | 'HYBRID' | null;
  experienceLevel?: 'ENTRY' | 'INTERMEDIATE' | 'EXPERT' | null;
  createdAt: string;
  createdTimeFormatted?: string;
  remainingTimeFormatted?: string;
  remainingTimeInHours?: number;
  client?: { id: number; image?: string };
}

export type SortKey = 'newest' | 'deadline' | 'budget-desc' | 'budget-asc';
const SORT_KEYS: SortKey[] = ['newest', 'deadline', 'budget-desc', 'budget-asc'];

export interface JobQuery {
  keyword: string;
  location: string;
  categories: string[];
  skills: string[];
  modes: string[];
  levels: string[];
  /** 0 nghĩa là không giới hạn. */
  min: number;
  max: number;
  minHours: number;
  maxHours: number;
  days: number;
  longTerm: boolean;
  sort: SortKey;
  page: number;
}

export function readJobQuery(params: URLSearchParams): JobQuery {
  const num = (key: string) => Math.max(0, Number(params.get(key)) || 0);
  const sort = params.get('sort') as SortKey;
  return {
    keyword: (params.get('keyword') || params.get('q') || '').trim(),
    location: params.get('location') || '',
    categories: params.getAll('category').filter(Boolean),
    skills: params.getAll('skill').filter(Boolean),
    modes: params.getAll('mode').filter(Boolean),
    levels: params.getAll('level').filter(Boolean),
    min: num('min'),
    max: num('max'),
    minHours: num('minHours'),
    maxHours: num('maxHours'),
    days: num('days'),
    longTerm: params.get('longTerm') === '1',
    sort: SORT_KEYS.includes(sort) ? sort : 'newest',
    page: Math.max(1, Math.floor(num('page'))),
  };
}

/** Xóa mọi điều kiện, giữ lại cách sắp xếp. */
export function clearFilters(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams();
  const sort = params.get('sort');
  if (sort) next.set('sort', sort);
  // Cách hiển thị (lưới/danh sách) không phải bộ lọc
  const view = params.get('view');
  if (view) next.set('view', view);
  return next;
}

export function countFilters(q: JobQuery): number {
  return (
    q.categories.length +
    q.skills.length +
    q.modes.length +
    q.levels.length +
    [q.keyword, q.location, q.min || q.max, q.minHours || q.maxHours, q.days, q.longTerm].filter(Boolean).length
  );
}

/** "Bình Thủy, Cần Thơ" thành "Cần Thơ". */
export function provinceOf(address?: string | null): string | undefined {
  return address?.split(',').pop()?.trim() || undefined;
}

const normalize = (value: string) => value.normalize('NFC').toLowerCase();

export function filterJobs(jobs: JobListItem[], q: JobQuery, now: number = Date.now()): JobListItem[] {
  const term = normalize(q.keyword);
  const since = q.days ? now - q.days * 86_400_000 : 0;

  return jobs.filter((job) => {
    if (term) {
      const text = [job.title, job.companyName, job.categoryName, job.description, ...(job.skillName ?? [])];
      if (!text.some((value) => value && normalize(value).includes(term))) return false;
    }
    if (q.location && !job.companyAddress?.includes(q.location)) return false;
    if (q.categories.length && !q.categories.includes(job.categoryName ?? '')) return false;
    if (q.skills.length && !q.skills.some((skill) => job.skillName?.includes(skill))) return false;
    if (q.modes.length && !q.modes.includes(job.workMode ?? '')) return false;
    if (q.levels.length && !q.levels.includes(job.experienceLevel ?? '')) return false;
    // Ngân sách là một khoảng: giữ việc có khoảng giao với mức đang lọc
    if (q.min && job.toPrice <= q.min) return false;
    if (q.max && job.fromPrice >= q.max) return false;
    if (q.minHours && (job.hourWork ?? 0) < q.minHours) return false;
    if (q.maxHours && (job.hourWork ?? 0) > q.maxHours) return false;
    if (since && new Date(job.createdAt).getTime() < since) return false;
    if (q.longTerm && !job.jobOpportunity) return false;
    return true;
  });
}

export function sortJobs(jobs: JobListItem[], sort: SortKey): JobListItem[] {
  const time = (job: JobListItem) => new Date(job.createdAt).getTime();
  const left = (job: JobListItem) => job.remainingTimeInHours ?? Number.MAX_SAFE_INTEGER;
  const compare: Record<SortKey, (a: JobListItem, b: JobListItem) => number> = {
    newest: (a, b) => time(b) - time(a),
    deadline: (a, b) => left(a) - left(b),
    'budget-desc': (a, b) => b.toPrice - a.toPrice,
    'budget-asc': (a, b) => a.fromPrice - b.fromPrice,
  };
  return [...jobs].sort(compare[sort]);
}
