/**
 * API dự án thực tế (/api/v1/work-projects). Kiểu dữ liệu khớp với
 * WorkNest_Backend: com.backend.dto.project.WorkProjectDtos.
 *
 * API này yêu cầu đăng nhập: gửi kèm token ở header Authorization; token hết hạn thì tự xin token mới.
 */
import axios, { AxiosError } from 'axios';
import config from '@/config';
import { getAccessToken, refreshAccessToken } from '@/lib/authSession';
import { tr } from '@/lib/i18n';

export type WorkProjectStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'PAUSED'
  | 'PENDING_ACCEPTANCE'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'EXPIRED';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type PaymentType = 'FULL' | 'HOURLY' | 'MILESTONE';
export type MilestoneStatus = 'PENDING' | 'IN_PROGRESS' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type ReviewStatus = 'PENDING' | 'ACCEPTED' | 'REVISION_REQUESTED' | 'REJECTED';
export type ExtensionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface Party {
  id: number | null;
  userId: number | null;
  name: string | null;
  avatar: string | null;
}

export interface WorkProjectSummary {
  id: number;
  code: string;
  title: string;
  status: WorkProjectStatus;
  priority: Priority;
  budget: number;
  paymentType: PaymentType;
  progressPercent: number;
  jobId: number | null;
  jobTitle: string | null;
  freelancerJobId: number | null;
  client: Party;
  freelancer: Party;
  startDate: string | null;
  plannedEndDate: string | null;
  originalEndDate: string | null;
  actualEndDate: string | null;
  pausedAt: string | null;
  extensionCount: number;
  acceptedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  elapsedWorkingSeconds: number;
  pausedSeconds: number;
  /** Âm = quá hạn; null = đã kết thúc hoặc chưa có hạn. */
  remainingSeconds: number | null;
  overdue: boolean;
  active: boolean;
  allowedNextStatuses: WorkProjectStatus[];
}

export interface Milestone {
  id: number;
  title: string;
  description: string | null;
  sortOrder: number;
  amount: number;
  dueDate: string | null;
  status: MilestoneStatus;
  completedAt: string | null;
}

export interface Task {
  id: number;
  milestoneId: number | null;
  title: string;
  description: string | null;
  assigneeUserId: number | null;
  status: TaskStatus;
  sortOrder: number;
  dueDate: string | null;
  completedAt: string | null;
}

export interface Deliverable {
  id: number;
  milestoneId: number | null;
  title: string;
  fileUrl: string | null;
  note: string | null;
  submittedByUserId: number | null;
  submittedAt: string | null;
  reviewStatus: ReviewStatus;
  reviewedAt: string | null;
  reviewNote: string | null;
}

export interface Extension {
  id: number;
  previousEndDate: string;
  newEndDate: string;
  reason: string | null;
  status: ExtensionStatus;
  requestedByUserId: number | null;
  requestedAt: string | null;
  decidedAt: string | null;
}

export interface HistoryEntry {
  fromStatus: string | null;
  toStatus: string;
  changedByUserId: number | null;
  reason: string | null;
  changedAt: string | null;
}

export interface WorkProjectDetail {
  summary: WorkProjectSummary;
  overview: string | null;
  objectives: string | null;
  scopeOfWork: string | null;
  requirements: string | null;
  technologies: string | null;
  deliverablesSummary: string | null;
  acceptanceCriteria: string | null;
  cancelledReason: string | null;
  milestones: Milestone[];
  tasks: Task[];
  deliverables: Deliverable[];
  extensions: Extension[];
  history: HistoryEntry[];
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface CreateWorkProjectRequest {
  freelancerJobId: number;
  title?: string;
  overview?: string;
  objectives?: string;
  scopeOfWork?: string;
  requirements?: string;
  technologies?: string;
  deliverablesSummary?: string;
  acceptanceCriteria?: string;
  priority?: Priority;
  budget: number;
  paymentType?: PaymentType;
  /** ISO LocalDateTime, vd. 2026-12-31T17:00:00 */
  plannedEndDate: string;
}

interface ResponseObject<T> {
  message: string;
  status: number;
  data: T;
}

/** Lỗi API đã chuẩn hóa: status HTTP + thông báo hiển thị được. */
export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

const client = axios.create({
  baseURL: config.current.API_URL,
  timeout: config.current.TIMEOUT,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

client.interceptors.request.use((cfg) => {
  const token = getAccessToken();
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  try {
    cfg.headers['X-Lang'] = localStorage.getItem('language') || 'vi';
  } catch {
    /* localStorage bị chặn: backend dùng mặc định vi */
  }
  return cfg;
});

// Token hết hạn: xin token mới một lần rồi gửi lại request
client.interceptors.response.use(undefined, async (error: AxiosError) => {
  const req = error.config as (typeof error.config & { _authRetry?: boolean }) | undefined;
  if (error.response?.status === 401 && req && !req._authRetry && req.headers?.Authorization) {
    req._authRetry = true;
    const fresh = await refreshAccessToken();
    if (fresh) {
      req.headers.Authorization = `Bearer ${fresh}`;
      return client(req);
    }
  }
  return Promise.reject(error);
});

function toApiError(err: unknown): ApiError {
  const e = err as AxiosError<Record<string, unknown>>;
  if (!e.response) return new ApiError(0, tr('api.noConnection'));
  const body = e.response.data ?? {};
  const message = typeof body.message === 'string' ? body.message : undefined;
  // Lỗi validation trả về { field: message }
  const looksLikeFieldErrors =
    !message && Object.values(body).every((v) => typeof v === 'string');
  const fields = looksLikeFieldErrors ? (body as Record<string, string>) : undefined;
  const fallback =
    e.response.status === 401
      ? tr('api.needLogin')
      : e.response.status === 403
        ? tr('api.forbidden')
        : e.response.status === 404
          ? tr('api.notFound')
          : tr('api.generic');
  return new ApiError(e.response.status, message ?? (fields ? Object.values(fields).join(' ') : fallback), fields);
}

async function call<T>(p: Promise<{ data: ResponseObject<T> }>): Promise<T> {
  try {
    const res = await p;
    return res.data.data;
  } catch (err) {
    throw toApiError(err);
  }
}

const BASE = '/v1/work-projects';

export const workProjectService = {
  list: (params: { status?: WorkProjectStatus[]; keyword?: string; page?: number; size?: number }) =>
    call<PageResponse<WorkProjectSummary>>(
      client.get(BASE, {
        params: {
          status: params.status?.length ? params.status.join(',') : undefined,
          keyword: params.keyword || undefined,
          page: params.page ?? 0,
          size: params.size ?? 10,
        },
      })
    ),
  detail: (id: number) => call<WorkProjectDetail>(client.get(`${BASE}/${id}`)),
  create: (body: CreateWorkProjectRequest) => call<WorkProjectDetail>(client.post(BASE, body)),
  updateProgress: (id: number, progressPercent: number) =>
    call<WorkProjectDetail>(client.patch(`${BASE}/${id}/progress`, { progressPercent })),
  start: (id: number) => call<WorkProjectDetail>(client.post(`${BASE}/${id}/start`)),
  pause: (id: number, reason?: string) => call<WorkProjectDetail>(client.post(`${BASE}/${id}/pause`, { reason })),
  resume: (id: number) => call<WorkProjectDetail>(client.post(`${BASE}/${id}/resume`)),
  submit: (id: number, reason?: string) => call<WorkProjectDetail>(client.post(`${BASE}/${id}/submit`, { reason })),
  accept: (id: number, reason?: string) => call<WorkProjectDetail>(client.post(`${BASE}/${id}/accept`, { reason })),
  requestRevision: (id: number, reason: string) =>
    call<WorkProjectDetail>(client.post(`${BASE}/${id}/request-revision`, { reason })),
  cancel: (id: number, reason: string) => call<WorkProjectDetail>(client.post(`${BASE}/${id}/cancel`, { reason })),
  requestExtension: (id: number, newEndDate: string, reason?: string) =>
    call<WorkProjectDetail>(client.post(`${BASE}/${id}/extensions`, { newEndDate, reason })),
  decideExtension: (id: number, extensionId: number, approve: boolean, note?: string) =>
    call<WorkProjectDetail>(client.post(`${BASE}/${id}/extensions/${extensionId}/decision`, { approve, note })),
  addMilestone: (id: number, body: { title: string; description?: string; amount?: number; dueDate?: string }) =>
    call<WorkProjectDetail>(client.post(`${BASE}/${id}/milestones`, body)),
  addTask: (id: number, body: { title: string; description?: string; milestoneId?: number; dueDate?: string }) =>
    call<WorkProjectDetail>(client.post(`${BASE}/${id}/tasks`, body)),
  updateTaskStatus: (id: number, taskId: number, status: TaskStatus) =>
    call<WorkProjectDetail>(client.patch(`${BASE}/${id}/tasks/${taskId}/status`, { status })),
  submitDeliverable: (id: number, body: { title: string; fileUrl?: string; note?: string; milestoneId?: number },
    file?: File, onProgress?: (percent: number) => void) => {
    const path = `${BASE}/${id}/deliverables`;
    if (!file) return call<WorkProjectDetail>(client.post(path, body));
    const form = new FormData();
    form.append('data', new Blob([JSON.stringify(body)], { type: 'application/json' }));
    form.append('file', file);
    return call<WorkProjectDetail>(client.post(path, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 600_000,
      onUploadProgress: ({ progress }) => {
        if (progress != null) onProgress?.(Math.round(progress * 100));
      },
    }));
  },
  downloadDeliverable: async (id: number, deliveryId: number, key: string) => {
    const response = await client.get<Blob>(`${BASE}/${id}/deliverables/${deliveryId}/file/${encodeURIComponent(key)}`, {
      headers: { Accept: 'application/octet-stream, application/json' }, responseType: 'blob', timeout: 600_000,
    });
    return response.data;
  },
  reviewDeliverable: (id: number, deliverableId: number, reviewStatus: ReviewStatus, reviewNote?: string) =>
    call<WorkProjectDetail>(client.post(`${BASE}/${id}/deliverables/${deliverableId}/review`, { reviewStatus, reviewNote })),
  /** Đánh giá hai chiều sau khi dự án COMPLETED. */
  reviews: (id: number) => call<ProjectReviews>(client.get(`${BASE}/${id}/reviews`)),
  review: (id: number, rating: number, note: string) =>
    call<ProjectReviews>(client.post(`${BASE}/${id}/reviews`, { rating, note })),
};

export interface ProjectReview {
  id: number;
  rating: number | null;
  note: string | null;
}

export interface ProjectReviews {
  projectId: number;
  projectStatus: WorkProjectStatus;
  freelancerJobId: number | null;
  /** Vai trò của người đang xem trong dự án; null với ADMIN. */
  myRole: 'CLIENT' | 'FREELANCER' | null;
  /** true khi dự án đã COMPLETED và người xem chưa đánh giá bên kia. */
  canReview: boolean;
  /** Client đánh giá freelancer. */
  byClient: ProjectReview | null;
  /** Freelancer đánh giá client. */
  byFreelancer: ProjectReview | null;
}
