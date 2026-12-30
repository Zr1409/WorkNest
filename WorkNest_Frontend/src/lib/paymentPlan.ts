export interface PaymentMilestone {
  title: string;
  percent?: number | null;
  amount?: number | null;
  durationDays?: number | null;
  description?: string | null;
}

export interface JobPaymentPlan {
  fromPrice: number;
  toPrice: number;
  milestones?: PaymentMilestone[];
}

export function inBudget(total: number, min: number, max: number) {
  return Number.isSafeInteger(min) && min > 0 && Number.isSafeInteger(max)
    && Number.isSafeInteger(total) && total >= min && total <= max;
}

/** Chia theo tổng lũy kế như PaymentPlan.resolve, giữ chính xác từng đồng. */
export function splitBudget(rows: PaymentMilestone[], total: number): number[] | null {
  if (!Number.isSafeInteger(total) || total <= 0 || !rows.length) return null;
  let cumulative = 0;
  let previous = 0;
  const amounts: number[] = [];
  for (const { percent } of rows) {
    if (percent == null || !Number.isInteger(percent) || percent <= 0 || percent > 100) return null;
    cumulative += percent;
    const next = Number((BigInt(total) * BigInt(cumulative) + 50n) / 100n);
    if (next <= previous) return null;
    amounts.push(next - previous);
    previous = next;
  }
  return cumulative === 100 ? amounts : null;
}

export function planTotal(rows: PaymentMilestone[]) {
  if (!rows.length || rows.some(m => !Number.isSafeInteger(m.amount) || !m.amount || m.amount < 0)) return null;
  const total = rows.reduce((sum, m) => sum + (m.amount ?? 0), 0);
  if (rows.some(m => m.percent != null)) {
    const expected = splitBudget(rows, total);
    if (!expected || rows.some((m, i) => m.amount !== expected[i])) return null;
  }
  return Number.isSafeInteger(total) ? total : null;
}

export function projectBudget(job?: JobPaymentPlan) {
  const total = planTotal(job?.milestones ?? []);
  return job && total != null && inBudget(total, job.fromPrice, job.toPrice) ? total : null;
}
