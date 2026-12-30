/** Dùng cho Client: tạo dự án từ hồ sơ ứng tuyển đã duyệt (trang /client/applicants/:id). */
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatVndExact } from '@/lib/currency';
import { projectBudget, type JobPaymentPlan } from '@/lib/paymentPlan';
import type { Block } from '@/hooks/useBlock';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { notification } from '@/lib/notify';
import { ApiError, workProjectService, type Priority } from '@/api/workProjectService';
import { PRIORITY_LABEL } from '@/pages/projects/projectMeta';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TranslationType } from '@/locales/types';

type TranslationKey = keyof TranslationType;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** id hồ sơ ứng tuyển (freelancer_job) đã được duyệt. */
  freelancerJobId: number | null;
  defaultTitle?: string;
  jobId: number;
  job: Block<JobPaymentPlan>;
  reloadJob: () => void;
}

type TextField =
  | 'overview'
  | 'objectives'
  | 'scopeOfWork'
  | 'requirements'
  | 'technologies'
  | 'deliverablesSummary'
  | 'acceptanceCriteria';

const EMPTY_TEXT: Record<TextField, string> = {
  overview: '',
  objectives: '',
  scopeOfWork: '',
  requirements: '',
  technologies: '',
  deliverablesSummary: '',
  acceptanceCriteria: '',
};

/** Nhãn lấy đúng khóa mà tab Tổng quan (WorkProjectDetail › Overview) dùng, để hai nơi luôn khớp. */
const TEXT_FIELDS: Array<{ key: TextField; label: TranslationKey; hint?: TranslationKey }> = [
  { key: 'overview', label: 'wp.tab.overview', hint: 'projectCreate.overviewHint' },
  { key: 'objectives', label: 'wp.objectives' },
  { key: 'scopeOfWork', label: 'wp.scope' },
  { key: 'requirements', label: 'wp.requirements' },
  { key: 'technologies', label: 'wp.technologies', hint: 'projectCreate.techHint' },
  { key: 'deliverablesSummary', label: 'jobPlan.deliverables' },
  { key: 'acceptanceCriteria', label: 'jobPlan.acceptance' },
];

/** Client tạo dự án thực tế từ một hồ sơ ứng tuyển đã duyệt. */
export function CreateProjectDialog({ open, onOpenChange, freelancerJobId, defaultTitle, jobId, job, reloadJob }: Props) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const budget = job.state === 'ready' ? projectBudget(job.data) : null;
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  // Nội dung dự án: đúng các mục tab "Tổng quan" của trang dự án hiển thị, cùng thứ tự
  const [text, setText] = useState<Record<TextField, string>>(EMPTY_TEXT);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (open) {
      setTitle(defaultTitle ?? '');
      setDeadline('');
      setPriority('MEDIUM');
      setText(EMPTY_TEXT);
      setFieldErrors({});
    }
  }, [open, defaultTitle, freelancerJobId]);

  const minDeadline = new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 16);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!freelancerJobId || budget === null || saving) return;
    setSaving(true);
    setFieldErrors({});
    try {
      const created = await workProjectService.create({
        freelancerJobId,
        title: title.trim() || undefined,
        budget,
        paymentType: 'MILESTONE',
        plannedEndDate: `${deadline}:00`,
        priority,
        overview: text.overview.trim() || undefined,
        objectives: text.objectives.trim() || undefined,
        scopeOfWork: text.scopeOfWork.trim() || undefined,
        requirements: text.requirements.trim() || undefined,
        technologies: text.technologies.trim() || undefined,
        deliverablesSummary: text.deliverablesSummary.trim() || undefined,
        acceptanceCriteria: text.acceptanceCriteria.trim() || undefined,
      });
      notification.success({ message: t('projectCreate.success').replace('{code}', created.summary.title) });
      onOpenChange(false);
      navigate(`/projects/${created.summary.id}`);
    } catch (err) {
      const apiErr = err as ApiError;
      if (apiErr.fields) setFieldErrors(apiErr.fields);
      notification.error({ message: apiErr.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] w-full max-w-2xl flex-col gap-0 p-0">
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader className="border-b border-border px-6 pb-4 pt-6">
            <DialogTitle>{t('projectCreate.title')}</DialogTitle>
            <DialogDescription>{t('projectCreate.desc')}</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
            <fieldset className="space-y-4">
              <legend className="mb-3 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">
                {t('projectCreate.basics')}
              </legend>
              <label className="block space-y-1.5 text-sm font-medium">
                {t('projectCreate.name')}
                <Input value={title} maxLength={255} onChange={(e) => setTitle(e.target.value)} placeholder={t('projectCreate.namePlaceholder')} />
              </label>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-sm font-medium">
                  {t('projectCreate.deadline')} <span className="text-destructive">*</span>
                  <Input
                    type="datetime-local"
                    required
                    min={minDeadline}
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    error={!!fieldErrors.plannedEndDate}
                  />
                </label>
                <label className="block space-y-1.5 text-sm font-medium">
                  {t('projectCreate.priority')}
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as Priority)}
                    className="h-12 w-full rounded-xl border border-input bg-card px-3 text-[15px]"
                  >
                    {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
                      <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>
                    ))}
                  </select>
                </label>
              </div>
              <section className="rounded-xl border border-border bg-background px-4 py-3" aria-live="polite">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold">{t('projectCreate.budget')}</h3>
                  {budget !== null && <output className="text-lg font-bold tabular-nums text-nest-text">{formatVndExact(budget)}</output>}
                </div>
                {job.state === 'loading' ? (
                  <p className="mt-2 text-sm text-muted-foreground">{t('common.loading')}</p>
                ) : job.state === 'error' ? (
                  <Button type="button" variant="outline" onClick={reloadJob} className="mt-2">{t('common.retry')}</Button>
                ) : budget === null ? (
                  <p role="alert" className="mt-2 text-sm">
                    {t('projectCreate.planRequired')}{' '}
                    <Link className="font-semibold text-primary-text underline" to={`/client/post-job?id=${jobId}`}>{t('postJob.editTitle')}</Link>
                  </p>
                ) : (
                  <>
                    <p className="mt-1 text-[13px] text-muted-foreground">{t('projectCreate.planHint')}</p>
                    <ol className="mt-3 divide-y divide-border border-t border-border text-sm">
                      {job.data?.milestones?.map((m, index) => (
                        <li key={index} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2 last:pb-0">
                          <span className="min-w-0 flex-1 basis-44 [overflow-wrap:anywhere]">{index + 1}. {m.title}</span>
                          <span className="ml-auto flex gap-3 whitespace-nowrap tabular-nums">
                            {m.percent != null && <span className="text-muted-foreground">{m.percent}%</span>}
                            <strong className="min-w-24 text-right font-semibold">{formatVndExact(m.amount)}</strong>
                          </span>
                        </li>
                      ))}
                    </ol>
                  </>
                )}
              </section>
            </fieldset>

            <fieldset className="space-y-4 border-t border-border pt-5">
              <legend className="sr-only">{t('projectCreate.content')}</legend>
              <div aria-hidden="true">
                <p className="text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">{t('projectCreate.content')}</p>
                <p className="mt-1 text-[13px] text-muted-foreground">{t('projectCreate.contentLead')}</p>
              </div>
              {TEXT_FIELDS.map(({ key, label, hint }) => (
                <label key={key} className="block space-y-1.5 text-sm font-medium">
                  {t(label)}
                  {key === 'technologies' ? (
                    <Input
                      value={text[key]}
                      maxLength={500}
                      placeholder={hint && t(hint)}
                      onChange={(e) => setText((prev) => ({ ...prev, [key]: e.target.value }))}
                      error={!!fieldErrors[key]}
                    />
                  ) : (
                    <Textarea
                      rows={key === 'overview' ? 3 : 2}
                      value={text[key]}
                      placeholder={hint && t(hint)}
                      onChange={(e) => setText((prev) => ({ ...prev, [key]: e.target.value }))}
                    />
                  )}
                </label>
              ))}
            </fieldset>
          </div>

          <DialogFooter className="border-t border-border px-6 py-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('chat.close')}
            </Button>
            <Button type="submit" loading={saving} disabled={!budget || !deadline}>
              {t('projectCreate.submit')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default CreateProjectDialog;
