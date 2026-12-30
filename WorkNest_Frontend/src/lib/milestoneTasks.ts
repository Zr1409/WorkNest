import type { Milestone, Task, TaskStatus, WorkProjectSummary } from '@/api/workProjectService';

export function acceptanceBlocker(
  project: Pick<WorkProjectSummary, 'budget' | 'paymentType'>,
  milestones: Pick<Milestone, 'status' | 'amount'>[],
) {
  if (!milestones.length && project.paymentType !== 'MILESTONE') return;
  if (!milestones.length || milestones.some(m => m.status !== 'APPROVED')) {
    return 'wp.milestonesNotApproved';
  }
  const total = milestones.reduce((sum, m) => sum + m.amount, 0);
  if (total !== project.budget) return 'wp.milestoneBudgetMismatch';
}

export function taskStatusOptions(role: 'freelancer' | 'client' | 'other'): TaskStatus[] {
  if (role === 'freelancer') return ['IN_PROGRESS', 'DONE'];
  if (role === 'client') return ['TODO', 'DONE'];
  return [];
}

/** Tên dành riêng theo MilestoneStep trên máy chủ. Không gom việc tự thêm chỉ theo tiền tố. */
function stepName(label: string, title: string) {
  const name = label + ': ' + title.toLowerCase();
  return Array.from(name).length <= 255 ? name : label;
}

export function groupMilestoneTasks(milestones: Milestone[], tasks: Task[]) {
  const steps = new Map<number, { execution?: Task; review?: Task }>();
  const titles = new Map(milestones.map(m => [m.id, m.title]));
  const extra = tasks.filter(task => {
    if (task.milestoneId == null) return true;
    const title = titles.get(task.milestoneId);
    if (!title) return true;
    const pair = steps.get(task.milestoneId) ?? {};
    const name = task.title.toLowerCase();
    if (name === stepName('thực hiện', title) && !pair.execution) pair.execution = task;
    else if (name === stepName('rà soát', title) && !pair.review) pair.review = task;
    else return true;
    steps.set(task.milestoneId, pair);
    return false;
  });
  const ready = milestones.filter(m => {
    const status = steps.get(m.id)?.execution?.status;
    return m.status === 'IN_PROGRESS' && (status === 'IN_PROGRESS' || status === 'DONE');
  });
  return { steps, extra, ready };
}
