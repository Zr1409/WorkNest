/**
 * Phần "chi tiết như thực tế" của form đăng / sửa tin tuyển dụng.
 * Khớp với backend: com.backend.dto.request.job.JobPlanDTORequest (CreateJobDTORequest / JobDetailDTORequest).
 */
import { Plus, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { WorkMode, ExperienceLevel } from "@/pages/jobs/JobDetailExtras";
import { tr } from "@/lib/i18n";
import { formatVndExact } from "@/lib/currency";
import { inBudget, splitBudget, type PaymentMilestone } from "@/lib/paymentPlan";
import { useLanguage } from "@/contexts/LanguageContext";

export type MilestoneInput = PaymentMilestone;

export interface QuestionInput {
  question: string;
  required?: boolean;
}

export interface JobPlanValue {
  workMode?: WorkMode | null;
  location?: string | null;
  experienceLevel?: ExperienceLevel | null;
  hiresNeeded?: number | null;
  weeklyHours?: number | null;
  /** yyyy-MM-dd */
  expectedStart?: string | null;
  expectedDurationDays?: number | null;
  responsibilities?: string | null;
  requirements?: string | null;
  deliverables?: string | null;
  acceptanceCriteria?: string | null;
  benefits?: string | null;
  milestonePlan?: MilestoneInput[];
  screeningQuestions?: QuestionInput[];
}

export const EMPTY_JOB_PLAN: JobPlanValue = {
  workMode: "REMOTE",
  location: "",
  experienceLevel: "INTERMEDIATE",
  hiresNeeded: 1,
  weeklyHours: null,
  expectedStart: "",
  expectedDurationDays: null,
  responsibilities: "",
  requirements: "",
  deliverables: "",
  acceptanceCriteria: "",
  benefits: "",
  milestonePlan: [],
  screeningQuestions: [],
};

/** Kiểm tra trước khi gửi; trả thông báo lỗi hoặc null. Khớp quy tắc của backend (JobPlanWriter.validate). */
export function validateJobPlan(v: JobPlanValue, totalBudget: number, min: number, max: number): string | null {
  if (v.workMode && v.workMode !== "REMOTE" && !v.location?.trim()) {
    return tr("jobPlan.err.location");
  }
  if (v.hiresNeeded != null && v.hiresNeeded < 1) return tr("jobPlan.err.hires");
  if (v.weeklyHours != null && (v.weeklyHours < 1 || v.weeklyHours > 168)) return tr("jobPlan.err.weeklyHours");
  if (v.expectedDurationDays != null && v.expectedDurationDays < 1) return tr("jobPlan.err.duration");
  const ms = v.milestonePlan ?? [];
  if (ms.some((m) => !m.title?.trim())) return tr("jobPlan.err.milestoneTitle");
  if (ms.length) {
    if (!inBudget(totalBudget, min, max)) return tr("jobPlan.rangeError");
    const total = ms.reduce((s, m) => s + (m.percent ?? 0), 0);
    if (total !== 100) return tr("jobPlan.err.percentTotal").replace("{total}", String(total));
    if (!splitBudget(ms, totalBudget)) return tr("jobPlan.shareError");
  }
  if ((v.screeningQuestions ?? []).some((q) => !q.question?.trim())) return tr("jobPlan.err.question");
  return null;
}

/** Tổng tiền các mốc là số tiền chốt khi đăng, có thể thấp hơn mức tối đa. */
export function toJobPlanPayload(v: JobPlanValue, totalBudget: number): JobPlanValue {
  const amounts = splitBudget(v.milestonePlan ?? [], totalBudget);
  const num = (x: number | null | undefined) => (x == null || Number.isNaN(x) ? null : x);
  return {
    ...v,
    location: v.location?.trim() || null,
    expectedStart: v.expectedStart || null,
    hiresNeeded: num(v.hiresNeeded) ?? 1,
    weeklyHours: num(v.weeklyHours),
    expectedDurationDays: num(v.expectedDurationDays),
    milestonePlan: (v.milestonePlan ?? []).map((m, index) => ({
      ...m,
      title: m.title.trim(),
      percent: num(m.percent),
      durationDays: num(m.durationDays),
      amount: amounts?.[index] ?? null,
    })),
    screeningQuestions: (v.screeningQuestions ?? []).map((q) => ({
      question: q.question.trim(),
      required: q.required !== false,
    })),
  };
}

const selectClass =
  "flex h-11 w-full rounded-sm border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

const numberOrNull = (raw: string): number | null => (raw === "" ? null : Number(raw));

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block">
        <span className="mb-2 block text-sm font-medium">{label}</span>
        {children}
      </label>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

interface Props {
  value: JobPlanValue;
  onChange: (next: JobPlanValue) => void;
  min: number;
  max: number;
  totalBudget: number;
  onBudgetChange: (total: number) => void;
}

export default function JobPlanFields({ value, onChange, min, max, totalBudget, onBudgetChange }: Props) {
  const { t } = useLanguage();
  const set = <K extends keyof JobPlanValue>(key: K, v: JobPlanValue[K]) => onChange({ ...value, [key]: v });
  const milestones = value.milestonePlan ?? [];
  const questions = value.screeningQuestions ?? [];
  const totalPercent = milestones.reduce((s, m) => s + (m.percent ?? 0), 0);
  const validBudget = inBudget(totalBudget, min, max);
  const amounts = validBudget ? splitBudget(milestones, totalBudget) : null;

  const updateMilestone = (i: number, patch: Partial<MilestoneInput>) =>
    set("milestonePlan", milestones.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  const updateQuestion = (i: number, patch: Partial<QuestionInput>) =>
    set("screeningQuestions", questions.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));

  return (
    <div className="space-y-10">
      {/* Hình thức & thời gian */}
      <section className="space-y-4" aria-labelledby="plan-work">
        <h2 id="plan-work" className="text-[22px] font-bold leading-8">
          {t("jobPlan.workTitle")}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field label={t("jobPlan.workMode")}>
            <select
              className={selectClass}
              value={value.workMode ?? "REMOTE"}
              onChange={(e) => set("workMode", e.target.value as WorkMode)}
            >
              <option value="REMOTE">{t("jobPlan.remote")}</option>
              <option value="ONSITE">{t("jobPlan.onsite")}</option>
              <option value="HYBRID">{t("jobPlan.hybrid")}</option>
            </select>
          </Field>
          <Field label={value.workMode === "REMOTE" ? t("jobPlan.locationOptional") : t("jobPlan.locationRequired")}>
            <Input
              placeholder={t("jobPlan.locationPlaceholder")}
              value={value.location ?? ""}
              maxLength={255}
              onChange={(e) => set("location", e.target.value)}
            />
          </Field>
          <Field label={t("jobPlan.experience")}>
            <select
              className={selectClass}
              value={value.experienceLevel ?? "INTERMEDIATE"}
              onChange={(e) => set("experienceLevel", e.target.value as ExperienceLevel)}
            >
              <option value="ENTRY">{t("jobPlan.entry")}</option>
              <option value="INTERMEDIATE">{t("jobPlan.intermediate")}</option>
              <option value="EXPERT">{t("jobPlan.expert")}</option>
            </select>
          </Field>
          <Field label={t("jobPlan.hires")}>
            <Input
              type="number"
              min={1}
              value={value.hiresNeeded ?? ""}
              onChange={(e) => set("hiresNeeded", numberOrNull(e.target.value))}
            />
          </Field>
          <Field label={t("jobPlan.weeklyHours")} hint={t("jobPlan.weeklyHoursHint")}>
            <Input
              type="number"
              min={1}
              max={168}
              value={value.weeklyHours ?? ""}
              onChange={(e) => set("weeklyHours", numberOrNull(e.target.value))}
            />
          </Field>
          <Field label={t("jobPlan.expectedStart")}>
            <Input
              type="date"
              value={value.expectedStart ?? ""}
              onChange={(e) => set("expectedStart", e.target.value)}
            />
          </Field>
          <Field label={t("jobPlan.durationDays")}>
            <Input
              type="number"
              min={1}
              value={value.expectedDurationDays ?? ""}
              onChange={(e) => set("expectedDurationDays", numberOrNull(e.target.value))}
            />
          </Field>
        </div>
      </section>

      {/* Mô tả chi tiết */}
      <section className="space-y-4" aria-labelledby="plan-detail">
        <h2 id="plan-detail" className="text-[22px] font-bold leading-8">{t("jobPlan.detailTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("jobPlan.detailHint")}</p>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(
            [
              ["responsibilities", t("jobPlan.responsibilities"), t("jobPlan.responsibilitiesPh")],
              ["requirements", t("jobPlan.requirements"), t("jobPlan.requirementsPh")],
              ["deliverables", t("jobPlan.deliverables"), t("jobPlan.deliverablesPh")],
              ["acceptanceCriteria", t("jobPlan.acceptance"), t("jobPlan.acceptancePh")],
              ["benefits", t("jobPlan.benefits"), t("jobPlan.benefitsPh")],
            ] as const
          ).map(([key, label, placeholder]) => (
            <Field key={key} label={label}>
              <Textarea
                className="min-h-[110px]"
                placeholder={placeholder}
                value={(value[key] as string) ?? ""}
                onChange={(e) => set(key, e.target.value)}
              />
            </Field>
          ))}
        </div>
      </section>

      {/* Mốc dự kiến */}
      <section className="space-y-4" aria-labelledby="plan-milestones">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="plan-milestones" className="text-[22px] font-bold leading-8">
            {t("jobPlan.milestonesTitle")}
          </h2>
          {milestones.length > 0 && (
            <span
              className={`text-sm font-medium ${amounts ? "text-success" : "text-warning-700"}`}
              aria-live="polite"
            >
              {t("jobPlan.totalPercent").replace("{total}", String(totalPercent))}{totalPercent !== 100 && t("jobPlan.needs100")}
            </span>
          )}
        </div>
        {milestones.length > 0 ? (
          <div className="grid gap-2 rounded-lg border border-border bg-muted/40 p-4 sm:grid-cols-2 sm:items-center">
            <Field label={t("jobPlan.planTotal")}>
              <Input type="number" inputMode="numeric" min={min} max={max} step={1}
                value={totalBudget || ""} onChange={(e) => onBudgetChange(Number(e.target.value))} error={!validBudget} />
            </Field>
            <div className="text-sm text-muted-foreground">
              <p>{formatVndExact(min)} – {formatVndExact(max)}</p>
              <p className={!validBudget ? "text-destructive" : "mt-1"}>{t(!validBudget ? "jobPlan.rangeError" : "projectCreate.planHint")}</p>
            </div>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            {t("jobPlan.noMilestones")}
          </p>
        )}
        <ol className="space-y-3">
          {milestones.map((m, i) => (
            <li key={i} className="rounded-lg border p-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_120px_140px_auto]">
                <Field label={t("jobPlan.milestoneN").replace("{n}", String(i + 1))}>
                  <Input
                    value={m.title}
                    maxLength={255}
                    placeholder={t("jobPlan.milestonePh")}
                    onChange={(e) => updateMilestone(i, { title: e.target.value })}
                  />
                </Field>
                <Field label={t("jobPlan.percent")}>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={m.percent ?? ""}
                    onChange={(e) => updateMilestone(i, { percent: numberOrNull(e.target.value) })}
                  />
                </Field>
                <Field label={t("jobPlan.days")}>
                  <Input
                    type="number"
                    min={1}
                    value={m.durationDays ?? ""}
                    onChange={(e) => updateMilestone(i, { durationDays: numberOrNull(e.target.value) })}
                  />
                </Field>
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("jobPlan.removeMilestone").replace("{n}", String(i + 1))}
                    onClick={() => set("milestonePlan", milestones.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {amounts && <p className="mt-2 text-right font-semibold tabular-nums text-nest-text">{formatVndExact(amounts[i])}</p>}
              <Textarea
                className="mt-3 min-h-[60px]"
                aria-label={t("jobPlan.milestoneDescPh")}
                placeholder={t("jobPlan.milestoneDescPh")}
                value={m.description ?? ""}
                onChange={(e) => updateMilestone(i, { description: e.target.value })}
              />
            </li>
          ))}
        </ol>
        {milestones.length < 10 && (
          <Button
            type="button"
            variant="outline"
            onClick={() => set("milestonePlan", [...milestones, { title: "", percent: milestones.length ? null : 100, durationDays: null }])}
          >
            <Plus className="mr-2 h-4 w-4" /> {t("jobPlan.addMilestone")}
          </Button>
        )}
      </section>

      {/* Câu hỏi sàng lọc */}
      <section className="space-y-4" aria-labelledby="plan-questions">
        <h2 id="plan-questions" className="text-[22px] font-bold leading-8">
          {t("jobPlan.questionsTitle")}
        </h2>
        <ol className="space-y-3">
          {questions.map((q, i) => (
            <li key={i} className="flex flex-col gap-2 rounded-lg border p-4 md:flex-row md:items-center">
              <Input
                className="flex-1"
                value={q.question}
                maxLength={1000}
                placeholder={t("jobPlan.questionPh")}
                aria-label={t("jobPlan.questionN").replace("{n}", String(i + 1))}
                onChange={(e) => updateQuestion(i, { question: e.target.value })}
              />
              <label className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={q.required !== false}
                  onCheckedChange={(c) => updateQuestion(i, { required: c === true })}
                />
                {t("jobPlan.required")}
              </label>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("jobPlan.removeQuestion").replace("{n}", String(i + 1))}
                onClick={() => set("screeningQuestions", questions.filter((_, idx) => idx !== i))}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ol>
        {questions.length < 10 && (
          <Button
            type="button"
            variant="outline"
            onClick={() => set("screeningQuestions", [...questions, { question: "", required: true }])}
          >
            <Plus className="mr-2 h-4 w-4" /> {t("jobPlan.addQuestion")}
          </Button>
        )}
      </section>
    </div>
  );
}
