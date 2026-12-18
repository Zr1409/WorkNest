/** Nhãn/hàm hiển thị dùng chung cho các trang dự án (Client + Freelancer). */
import type { WorkProjectStatus, Priority, TaskStatus, ReviewStatus, MilestoneStatus } from '@/api/workProjectService';
import type { TranslationType } from '@/locales/types';
import { tr } from '@/lib/i18n';

type BadgeVariant = 'soft' | 'success' | 'warning' | 'destructive' | 'secondary' | 'info';
type Key = keyof TranslationType;

/**
 * Bảng nhãn đọc bản dịch tại thời điểm truy cập (getter), nên `PRIORITY_LABEL.HIGH` luôn theo ngôn ngữ
 * đang chọn mà nơi dùng không phải đổi cách gọi.
 */
function labels<K extends string>(keys: Record<K, Key>): Record<K, string> {
  const out = {} as Record<K, string>;
  for (const k of Object.keys(keys) as K[]) {
    Object.defineProperty(out, k, { get: () => tr(keys[k]), enumerable: true });
  }
  return out;
}

const STATUS_VARIANT: Record<WorkProjectStatus, BadgeVariant> = {
  NOT_STARTED: 'secondary',
  IN_PROGRESS: 'soft',
  PAUSED: 'warning',
  PENDING_ACCEPTANCE: 'info',
  COMPLETED: 'success',
  CANCELLED: 'destructive',
  EXPIRED: 'secondary',
};

export const STATUS_META = {} as Record<WorkProjectStatus, { label: string; variant: BadgeVariant }>;
for (const s of Object.keys(STATUS_VARIANT) as WorkProjectStatus[]) {
  STATUS_META[s] = {
    get label() {
      return tr(`proj.status.${s}` as Key);
    },
    variant: STATUS_VARIANT[s],
  };
}

export const PRIORITY_LABEL = labels<Priority>({
  LOW: 'proj.priority.LOW',
  MEDIUM: 'proj.priority.MEDIUM',
  HIGH: 'proj.priority.HIGH',
  URGENT: 'proj.priority.URGENT',
});

export const TASK_LABEL = labels<TaskStatus>({
  TODO: 'proj.task.TODO',
  IN_PROGRESS: 'proj.task.IN_PROGRESS',
  IN_REVIEW: 'proj.task.IN_REVIEW',
  DONE: 'proj.task.DONE',
});

export const MILESTONE_LABEL = labels<MilestoneStatus>({
  PENDING: 'proj.milestone.PENDING',
  IN_PROGRESS: 'proj.milestone.IN_PROGRESS',
  SUBMITTED: 'proj.milestone.SUBMITTED',
  APPROVED: 'proj.milestone.APPROVED',
  REJECTED: 'proj.milestone.REJECTED',
});

export const REVIEW_LABEL = labels<ReviewStatus>({
  PENDING: 'proj.review.PENDING',
  ACCEPTED: 'proj.review.ACCEPTED',
  REVISION_REQUESTED: 'proj.review.REVISION_REQUESTED',
  REJECTED: 'proj.review.REJECTED',
});

const fill = (key: Key, vars: Record<string, number | string>) =>
  Object.entries(vars).reduce((s, [k, v]) => s.replace(`{${k}}`, String(v)), tr(key));

/** Hiển thị khoảng thời gian dạng "3 ngày 4 giờ" (bỏ dấu âm). */
export function formatSpan(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) return '—';
  const s = Math.abs(Math.trunc(seconds));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return h > 0 ? fill('proj.span.dh', { d, h }) : fill('proj.span.d', { d });
  if (h > 0) return m > 0 ? fill('proj.span.hm', { h, m }) : fill('proj.span.h', { h });
  return fill('proj.span.m', { m });
}

/** "Còn 3 ngày" / "Quá hạn 2 ngày" / "Tạm dừng · còn 5 ngày". */
export function remainingLabel(p: {
  status: WorkProjectStatus;
  remainingSeconds: number | null;
  overdue: boolean;
}): string {
  if (p.remainingSeconds === null) return '—';
  const span = formatSpan(p.remainingSeconds);
  if (p.status === 'PAUSED') return fill('proj.remaining.paused', { span });
  if (p.overdue) return fill('proj.remaining.overdue', { span });
  return fill('proj.remaining.left', { span });
}
