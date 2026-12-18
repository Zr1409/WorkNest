/** Trang dùng chung cho Client và Freelancer: chi tiết dự án (/projects/:id). Nút thao tác hiện theo vai trò. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Flag,
  FolderKanban,
  History,
  Hourglass,
  Plus,
  Ban,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  CirclePause,
  CirclePlay,
  Send,
  Timer,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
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
import { EmptyState } from '@/components/common/EmptyState';
import { ProjectReviews } from '@/components/projects/ProjectReviews';
import { ErrorState } from '@/components/common/ErrorState';
import { useLanguage } from '@/contexts/LanguageContext';
import { notification } from '@/lib/notify';
import { formatDate, formatDateTime, formatPrice } from '@/lib/currency';
import { tr } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import {
  ApiError,
  workProjectService,
  type ReviewStatus,
  type TaskStatus,
  type WorkProjectDetail as Detail,
} from '@/api/workProjectService';
import {
  MILESTONE_LABEL,
  PRIORITY_LABEL,
  REVIEW_LABEL,
  STATUS_META,
  TASK_LABEL,
  formatSpan,
  remainingLabel,
} from './projectMeta';

type Role = 'client' | 'freelancer' | 'other';

function readUserInfo(): { clientId?: number; freelancerId?: number; role?: string } {
  try {
    return JSON.parse(localStorage.getItem('userInfo') || '{}');
  } catch {
    return {};
  }
}

/** Dialog nhập lý do / nội dung cho một thao tác. */
interface PromptState {
  title: string;
  description?: string;
  label: string;
  required?: boolean;
  confirmLabel: string;
  destructive?: boolean;
  /** Chỉ xác nhận, không có ô nhập */
  noText?: boolean;
  /** Trường ngày giờ (cho gia hạn). */
  withDate?: boolean;
  onConfirm: (text: string, date?: string) => Promise<Detail>;
}

const TABS = [
  { key: 'overview', label: 'wp.tab.overview' },
  { key: 'work', label: 'wp.tab.work' },
  { key: 'deliverables', label: 'wp.tab.deliverables' },
  { key: 'extensions', label: 'wp.tab.extensions' },
  { key: 'history', label: 'wp.tab.history' },
] as const;

const WorkProjectDetail = () => {
  const { t } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();
  const projectId = Number(id);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('overview');
  const [prompt, setPrompt] = useState<PromptState | null>(null);
  const [promptText, setPromptText] = useState('');
  const [promptDate, setPromptDate] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    workProjectService
      .detail(projectId)
      .then(setDetail)
      .catch((e: ApiError) => setError(e))
      .finally(() => setLoading(false));
  }, [projectId]);

  useEffect(() => {
    if (Number.isFinite(projectId)) load();
    else setLoading(false);
  }, [load, projectId]);

  const role: Role = useMemo(() => {
    if (!detail) return 'other';
    const u = readUserInfo();
    if (u.clientId && detail.summary.client.id === Number(u.clientId)) return 'client';
    if (u.freelancerId && detail.summary.freelancer.id === Number(u.freelancerId)) return 'freelancer';
    return 'other';
  }, [detail]);

  /** Chạy một thao tác, cập nhật dữ liệu từ phản hồi máy chủ. */
  const run = async (action: () => Promise<Detail>, success: string) => {
    setBusy(true);
    try {
      const next = await action();
      setDetail(next);
      notification.success({ message: success });
      return true;
    } catch (e) {
      notification.error({ message: (e as ApiError).message });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openPrompt = (p: PromptState) => {
    setPromptText('');
    setPromptDate('');
    setPrompt(p);
  };

  if (loading && !detail) {
    return (
      <div className="container space-y-4 py-10">
        <div className="h-8 w-64 animate-pulse rounded-lg bg-muted" />
        <div className="h-40 animate-pulse rounded-lg border border-border bg-card" />
        <div className="h-72 animate-pulse rounded-lg border border-border bg-card" />
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="container py-16">
        {error?.status === 401 ? (
          <EmptyState
            icon={<FolderKanban className="h-7 w-7" />}
            title={t("wp.loginToView")}
            action={<Button onClick={() => navigate('/login')}>{t("wp.login")}</Button>}
          />
        ) : (
          <ErrorState title={t("wp.openError")} description={error?.message} onRetry={Number.isFinite(projectId) ? load : undefined} />
        )}
      </div>
    );
  }

  const s = detail.summary;
  const meta = STATUS_META[s.status];
  const can = (st: string) => s.allowedNextStatuses.includes(st as never);
  const isParticipant = role !== 'other';
  const terminal = ['COMPLETED', 'CANCELLED', 'EXPIRED'].includes(s.status);

  return (
    <div className="bg-background">
      <header className="container pt-6 lg:pt-8">
        <div className="rounded-2xl border border-border bg-card p-5 sm:p-6">
          <Link to="/projects" className="-ml-1 inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground hover:text-primary-text">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t("wp.myProjects")}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant={meta.variant}>{meta.label}</Badge>
            {s.overdue && <Badge variant="destructive">{t("wp.overdue")}</Badge>}
          </div>
          <h1 className="mt-2 break-words text-title lg:text-[1.75rem] lg:leading-9">{s.title}</h1>
          <dl className="mt-4 grid gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div className="min-w-0">
              <dt className="text-caption text-muted-foreground">{t("wp.priority")}</dt>
              <dd className="font-medium">{PRIORITY_LABEL[s.priority]}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-caption text-muted-foreground">{t("help.forClient")}</dt>
              <dd className="truncate font-medium">{s.client.name || '—'}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-caption text-muted-foreground">{t("help.forFreelancer")}</dt>
              <dd className="truncate font-medium">{s.freelancer.name || '—'}</dd>
            </div>
            {s.jobId && (
              <div className="min-w-0">
                <dt className="text-caption text-muted-foreground">{t("wp.fromJob")}</dt>
                <dd className="truncate">
                  <Link to={`/jobs/${s.jobId}`} className="font-medium text-primary-text hover:underline">
                    {s.jobTitle}
                  </Link>
                </dd>
              </div>
            )}
          </dl>
        </div>
      </header>

      <div className="container flex flex-col gap-6 py-6 lg:py-8">
          {/* Thao tác theo vai trò + trạng thái */}
          {isParticipant && !terminal && (
            <div className="flex flex-wrap gap-2">
              {can('IN_PROGRESS') && s.status === 'NOT_STARTED' && (
                <Button loading={busy} onClick={() => run(() => workProjectService.start(projectId), t("wp.started"))}>
                  <CirclePlay className="h-4 w-4" aria-hidden="true" /> {t("wp.start")}
                </Button>
              )}
              {can('PAUSED') && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    openPrompt({
                      title: t("wp.pauseTitle"),
                      description: t("wp.pauseDesc"),
                      label: t("wp.pauseReason"),
                      confirmLabel: t("wp.pause"),
                      onConfirm: (t) => workProjectService.pause(projectId, t || undefined),
                    })
                  }
                >
                  <CirclePause className="h-4 w-4" aria-hidden="true" /> {t("wp.pause")}
                </Button>
              )}
              {s.status === 'PAUSED' && (
                <Button loading={busy} onClick={() => run(() => workProjectService.resume(projectId), t("wp.resumed"))}>
                  <CirclePlay className="h-4 w-4" aria-hidden="true" /> {t("wp.resume")}
                </Button>
              )}
              {role === 'freelancer' && can('PENDING_ACCEPTANCE') && (
                <Button
                  disabled={busy}
                  onClick={() =>
                    openPrompt({
                      title: t("wp.submitTitle"),
                      description: t("wp.submitDesc"),
                      label: t("wp.noteForClient"),
                      confirmLabel: t("wp.submitTitle"),
                      onConfirm: (t) => workProjectService.submit(projectId, t || undefined),
                    })
                  }
                >
                  <Send className="h-4 w-4" /> {t("wp.submitTitle")}
                </Button>
              )}
              {role === 'client' && s.status === 'PENDING_ACCEPTANCE' && (
                <>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      openPrompt({
                        title: t("wp.accept"),
                        description: t("wp.acceptConfirm"),
                        label: '',
                        noText: true,
                        confirmLabel: t("wp.accept"),
                        onConfirm: () => workProjectService.accept(projectId),
                      })
                    }
                  >
                    <CheckCircle2 className="h-4 w-4" /> {t("wp.accept")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      openPrompt({
                        title: t("wp.revisionTitle"),
                        label: t("wp.revisionLabel"),
                        required: true,
                        confirmLabel: t("wp.sendRequest"),
                        onConfirm: (t) => workProjectService.requestRevision(projectId, t),
                      })
                    }
                  >
                    {t("wp.requestChanges")}
                  </Button>
                </>
              )}
              <Button
                variant="outline"
                disabled={busy}
                onClick={() =>
                  openPrompt({
                    title: role === 'client' ? t("wp.extendTitleClient") : t("wp.extendTitleFreelancer"),
                    description:
                      role === 'client'
                        ? t("wp.extendDescClient")
                        : t("wp.extendDescFreelancer"),
                    label: t("wp.reason"),
                    withDate: true,
                    confirmLabel: role === 'client' ? t("wp.extend") : t("wp.sendProposal"),
                    onConfirm: (t, d) => workProjectService.requestExtension(projectId, `${d}:00`, t || undefined),
                  })
                }
              >
                <CalendarPlus className="h-4 w-4" aria-hidden="true" /> {t("wp.extend")}
              </Button>
              {can('CANCELLED') && (
                <Button
                  variant="ghost"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  disabled={busy}
                  onClick={() =>
                    openPrompt({
                      title: t("wp.cancelTitle"),
                      description: t("wp.cancelDesc"),
                      label: t("wp.cancelReason"),
                      required: true,
                      destructive: true,
                      confirmLabel: t("wp.cancelTitle"),
                      onConfirm: (t) => workProjectService.cancel(projectId, t),
                    })
                  }
                >
                  <Ban className="h-4 w-4" aria-hidden="true" /> {t("wp.cancel")}
                </Button>
              )}
            </div>
          )}

        {/* Đánh giá hai chiều: mở sau khi dự án được nghiệm thu */}
        {isParticipant && s.status === 'COMPLETED' && <ProjectReviews projectId={projectId} status={s.status} projectTitle={s.jobTitle || s.title} />}

        {/* Chỉ số */}
        <section aria-label={t("wp.metrics")} className="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border min-[420px]:grid-cols-2 md:grid-cols-3">
          <Stat icon={Wallet} label={t("wp.budget")} value={formatPrice(s.budget)} />
          <Stat icon={TrendingUp} label={t("wp.progress")} value={`${s.progressPercent}%`}>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={s.progressPercent} aria-valuemin={0} aria-valuemax={100} aria-label={t("wp.progress")}>
              <div className="bar-grow h-full rounded-full bg-primary" style={{ width: `${s.progressPercent}%` }} />
            </div>
          </Stat>
          <Stat icon={CalendarDays} label={t("wp.startDate")} value={s.startDate ? formatDate(s.startDate) : t("wp.notStarted")} />
          <Stat
            icon={CalendarClock}
            label={t("wp.deadline")}
            value={s.plannedEndDate ? formatDate(s.plannedEndDate) : '—'}
            hint={s.extensionCount > 0 ? t("wp.extendedTimes").replace("{count}", String(s.extensionCount)) : undefined}
          />
          <Stat
            icon={Timer}
            label={t("wp.timeLeft")}
            value={terminal ? t("wp.ended") : remainingLabel(s)}
            tone={s.overdue ? 'danger' : undefined}
          />
          <Stat
            icon={Clock3}
            label={t("wp.worked")}
            value={formatSpan(s.elapsedWorkingSeconds)}
            hint={s.pausedSeconds > 0 ? t("wp.pausedExcluded").replace("{span}", formatSpan(s.pausedSeconds)) : undefined}
          />
        </section>

        {role === 'freelancer' && s.status === 'IN_PROGRESS' && (
          <ProgressEditor
            value={s.progressPercent}
            busy={busy}
            onSave={(v) => run(() => workProjectService.updateProgress(projectId, v), t("wp.progressUpdated"))}
          />
        )}

        {/* Tabs */}
        <div role="tablist" aria-label={t("wp.content")} className="flex flex-wrap gap-1 border-b border-border">
          {TABS.map((tb) => (
            <button
              key={tb.key}
              role="tab"
              type="button"
              aria-selected={tab === tb.key}
              onClick={() => setTab(tb.key)}
              className={cn(
                '-mb-px h-11 border-b-2 px-4 text-sm font-semibold transition-colors',
                tab === tb.key ? 'border-primary text-primary-text' : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {t(tb.label)}
            </button>
          ))}
        </div>

        <div role="tabpanel">
          {tab === 'overview' && <Overview d={detail} />}
          {tab === 'work' && (
            <WorkTab
              d={detail}
              role={role}
              busy={busy}
              terminal={terminal}
              onAddMilestone={(title, amount, dueDate) =>
                run(() => workProjectService.addMilestone(projectId, { title, amount, dueDate }), t("wp.milestoneAdded"))
              }
              onAddTask={(title, milestoneId) =>
                run(() => workProjectService.addTask(projectId, { title, milestoneId }), t("wp.taskAdded"))
              }
              onTaskStatus={(taskId, st) =>
                run(() => workProjectService.updateTaskStatus(projectId, taskId, st), t("wp.taskUpdated"))
              }
            />
          )}
          {tab === 'deliverables' && (
            <DeliverablesTab
              d={detail}
              role={role}
              busy={busy}
              onSubmit={(title, fileUrl, note, milestoneId) =>
                run(() => workProjectService.submitDeliverable(projectId, { title, fileUrl, note, milestoneId }), t("wp.deliverableSubmitted"))
              }
              onReview={(did, st) => {
                if (st === 'ACCEPTED') {
                  run(() => workProjectService.reviewDeliverable(projectId, did, st), t("wp.reviewUpdated"));
                  return;
                }
                const rejected = st === 'REJECTED';
                openPrompt({
                  title: rejected ? t("wp.reject") : t("wp.revisionTitle"),
                  label: rejected ? t("wp.reason") : t("wp.revisionLabel"),
                  required: true,
                  destructive: rejected,
                  confirmLabel: rejected ? t("wp.reject") : t("wp.sendRequest"),
                  onConfirm: (note) => workProjectService.reviewDeliverable(projectId, did, st, note),
                });
              }}
            />
          )}
          {tab === 'extensions' && (
            <ExtensionsTab
              d={detail}
              role={role}
              busy={busy}
              onDecide={(eid, approve) =>
                run(() => workProjectService.decideExtension(projectId, eid, approve), approve ? t("wp.extensionApproved") : t("wp.extensionRejected"))
              }
            />
          )}
          {tab === 'history' && <HistoryTab d={detail} />}
        </div>
      </div>

      {/* Dialog nhập lý do */}
      <Dialog open={!!prompt} onOpenChange={(o) => !o && setPrompt(null)}>
        <DialogContent>
          {prompt && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (prompt.required && !promptText.trim()) return;
                if (prompt.withDate && !promptDate) return;
                const ok = await run(() => prompt.onConfirm(promptText.trim(), promptDate || undefined), t("wp.projectUpdated"));
                if (ok) setPrompt(null);
              }}
              className="space-y-4"
            >
              <DialogHeader>
                <DialogTitle>{prompt.title}</DialogTitle>
                {prompt.description && <DialogDescription>{prompt.description}</DialogDescription>}
              </DialogHeader>
              {prompt.withDate && (
                <label className="block space-y-1.5 text-sm font-medium">
                  {t("wp.newDeadline")}
                  <Input
                    type="datetime-local"
                    required
                    value={promptDate}
                    min={s.plannedEndDate?.slice(0, 16)}
                    onChange={(e) => setPromptDate(e.target.value)}
                  />
                </label>
              )}
              {!prompt.noText && <label className="block space-y-1.5 text-sm font-medium">
                {prompt.label}
                {prompt.required && <span className="text-destructive"> *</span>}
                <Textarea
                  value={promptText}
                  required={prompt.required}
                  maxLength={500}
                  rows={4}
                  onChange={(e) => setPromptText(e.target.value)}
                />
              </label>}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setPrompt(null)}>
                  {t("common.close")}
                </Button>
                <Button type="submit" variant={prompt.destructive ? 'destructive' : 'default'} loading={busy}>
                  {prompt.confirmLabel}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

// ------------------------------------------------------------------ thành phần con

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  tone,
  children,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone?: 'danger';
  children?: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 bg-card px-4 py-3.5">
      <span
        aria-hidden="true"
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
          tone === 'danger' ? 'bg-destructive/10 text-destructive' : 'bg-primary-50 text-primary-text dark:bg-primary/15',
        )}
      >
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div
          className={cn('break-words text-[15px] font-bold leading-6 tabular-nums', tone === 'danger' ? 'text-destructive' : 'text-foreground')}
        >
          {value}
        </div>
        {hint && <div className="text-[11px] text-muted-foreground">{hint}</div>}
        {children}
      </div>
    </div>
  );
}

function ProgressEditor({ value, busy, onSave }: { value: number; busy: boolean; onSave: (v: number) => void }) {
  const { t } = useLanguage();
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <div className="flex flex-wrap items-center gap-4 rounded-lg border border-border bg-card p-4">
      <label htmlFor="progress-range" className="text-sm font-semibold">{t("wp.updateProgress")}</label>
      <input
        id="progress-range"
        type="range"
        min={0}
        max={100}
        step={5}
        value={v}
        onChange={(e) => setV(Number(e.target.value))}
        className="min-w-[180px] flex-1 accent-[hsl(var(--primary))]"
      />
      <span className="w-12 text-right font-semibold tabular-nums">{v}%</span>
      <Button size="sm" loading={busy} disabled={v === value} onClick={() => onSave(v)}>
        {t("exp.save")}
      </Button>
    </div>
  );
}

function TextBlock({ title, text }: { title: string; text: string | null }) {
  if (!text) return null;
  return (
    <div>
      <h3 className="text-sm font-semibold text-muted-foreground">{title}</h3>
      <p className="mt-1.5 whitespace-pre-line text-[15px] leading-relaxed text-foreground">{text}</p>
    </div>
  );
}

function Overview({ d }: { d: Detail }) {
  const { t } = useLanguage();
  const empty = ![d.overview, d.objectives, d.scopeOfWork, d.requirements, d.technologies, d.deliverablesSummary, d.acceptanceCriteria].some(Boolean);
  return (
    <div className="space-y-5 rounded-lg border border-border bg-card p-6">
      {d.cancelledReason && (
        <div className="rounded-sm border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <strong>{t("wp.cancelledReason")}</strong> {d.cancelledReason}
        </div>
      )}
      {empty ? (
        <p className="text-sm text-muted-foreground">{t("wp.noDetail")}</p>
      ) : (
        <>
          <TextBlock title={t("wp.tab.overview")} text={d.overview} />
          <TextBlock title={t("wp.objectives")} text={d.objectives} />
          <TextBlock title={t("wp.scope")} text={d.scopeOfWork} />
          <TextBlock title={t("wp.requirements")} text={d.requirements} />
          <TextBlock title={t("wp.technologies")} text={d.technologies} />
          <TextBlock title={t("jobPlan.deliverables")} text={d.deliverablesSummary} />
          <TextBlock title={t("jobPlan.acceptance")} text={d.acceptanceCriteria} />
        </>
      )}
    </div>
  );
}

function WorkTab({
  d,
  role,
  busy,
  terminal,
  onAddMilestone,
  onAddTask,
  onTaskStatus,
}: {
  d: Detail;
  role: Role;
  busy: boolean;
  terminal: boolean;
  onAddMilestone: (title: string, amount?: number, dueDate?: string) => Promise<boolean>;
  onAddTask: (title: string, milestoneId?: number) => Promise<boolean>;
  onTaskStatus: (taskId: number, status: TaskStatus) => void;
}) {
  const { t } = useLanguage();
  const [msTitle, setMsTitle] = useState('');
  const [msAmount, setMsAmount] = useState('');
  const [msDue, setMsDue] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const editable = role !== 'other' && !terminal;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-lg border border-border bg-card p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Flag className="h-5 w-5 text-primary" aria-hidden="true" /> {t("wp.milestones")}</h2>
        {d.milestones.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{t("wp.noMilestones")}</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {d.milestones.map((m) => (
              <li key={m.id} className="rounded-sm border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">{m.title}</span>
                  <Badge variant={m.status === 'APPROVED' ? 'success' : m.status === 'REJECTED' ? 'destructive' : 'secondary'} size="sm">
                    {MILESTONE_LABEL[m.status]}
                  </Badge>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  <span className="mr-3">{formatPrice(m.amount)}</span>
                  {m.dueDate && t("wp.due").replace("{date}", formatDate(m.dueDate))}
                </div>
              </li>
            ))}
          </ol>
        )}
        {role === 'client' && !terminal && (
          <form
            className="mt-4 grid gap-2 sm:grid-cols-[1fr_140px_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!msTitle.trim()) return;
              const ok = await onAddMilestone(msTitle.trim(), msAmount ? Number(msAmount) : undefined, msDue ? `${msDue}T23:59:00` : undefined);
              if (ok) {
                setMsTitle('');
                setMsAmount('');
                setMsDue('');
              }
            }}
          >
            <Input aria-label={t("wp.milestoneName")} placeholder={t("wp.milestoneName")} value={msTitle} onChange={(e) => setMsTitle(e.target.value)} className="h-10" />
            <Input aria-label={t("wp.amountVnd")} type="number" min={0} placeholder={t("wp.amountVnd")} value={msAmount} onChange={(e) => setMsAmount(e.target.value)} className="h-10" />
            <Button type="submit" size="sm" className="h-10" loading={busy}><Plus className="h-4 w-4" /> {t("prof.add")}</Button>
            <Input aria-label={t("wp.milestoneDue")} type="date" value={msDue} onChange={(e) => setMsDue(e.target.value)} className="h-10 sm:col-span-2" />
          </form>
        )}
      </section>

      <section className="rounded-lg border border-border bg-card p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Clock3 className="h-5 w-5 text-primary" aria-hidden="true" /> {t("wp.tasks")}</h2>
        {d.tasks.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">{t("wp.noTasks")}</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {d.tasks.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-border p-3">
                <span className={cn('text-sm', t.status === 'DONE' && 'text-muted-foreground line-through')}>{t.title}</span>
                {editable ? (
                  <select
                    aria-label={`${tr("common.status")}: ${t.title}`}
                    value={t.status}
                    disabled={busy}
                    onChange={(e) => onTaskStatus(t.id, e.target.value as TaskStatus)}
                    className="h-9 rounded-lg border border-border bg-card px-2 text-sm"
                  >
                    {(Object.keys(TASK_LABEL) as TaskStatus[]).map((k) => (
                      <option key={k} value={k}>{TASK_LABEL[k]}</option>
                    ))}
                  </select>
                ) : (
                  <Badge variant="secondary" size="sm">{TASK_LABEL[t.status]}</Badge>
                )}
              </li>
            ))}
          </ul>
        )}
        {editable && (
          <form
            className="mt-4 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!taskTitle.trim()) return;
              if (await onAddTask(taskTitle.trim())) setTaskTitle('');
            }}
          >
            <Input aria-label={t("wp.taskName")} placeholder={t("wp.addTask")} value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} className="h-10" />
            <Button type="submit" size="sm" className="h-10" loading={busy}><Plus className="h-4 w-4" /> {t("prof.add")}</Button>
          </form>
        )}
      </section>
    </div>
  );
}

function DeliverablesTab({
  d,
  role,
  busy,
  onSubmit,
  onReview,
}: {
  d: Detail;
  role: Role;
  busy: boolean;
  onSubmit: (title: string, fileUrl?: string, note?: string, milestoneId?: number) => Promise<boolean>;
  onReview: (id: number, status: ReviewStatus) => void;
}) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [milestoneId, setMilestoneId] = useState('');
  const canSubmit = role === 'freelancer' && ['IN_PROGRESS', 'PENDING_ACCEPTANCE'].includes(d.summary.status);

  return (
    <div className="space-y-6">
      {canSubmit && (
        <form
          className="grid gap-3 rounded-lg border border-border bg-card p-6 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!title.trim()) return;
            const ok = await onSubmit(title.trim(), url.trim() || undefined, note.trim() || undefined, milestoneId ? Number(milestoneId) : undefined);
            if (ok) {
              setTitle('');
              setUrl('');
              setNote('');
              setMilestoneId('');
            }
          }}
        >
          <h2 className="text-lg font-semibold sm:col-span-2">{t("wp.submitDeliverableTitle")}</h2>
          <Input aria-label={t("wp.deliverableName")} placeholder={t("wp.deliverableNamePh")} required value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input aria-label={t("wp.fileUrl")} type="url" pattern="https?://.+" placeholder={t("wp.fileUrlPh")} value={url} onChange={(e) => setUrl(e.target.value)} />
          <select
            aria-label={t("wp.forMilestone")}
            value={milestoneId}
            onChange={(e) => setMilestoneId(e.target.value)}
            className="h-12 rounded-sm border border-input bg-card px-3 text-[15px]"
          >
            <option value="">{t("wp.noMilestone")}</option>
            {d.milestones.map((m) => (
              <option key={m.id} value={m.id}>{m.title}</option>
            ))}
          </select>
          <Textarea aria-label={t("wp.note")} placeholder={t("wp.note")} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="sm:col-span-2">
            <Button type="submit" loading={busy}><FileCheck2 className="h-4 w-4" /> {t("wp.submitDeliverable")}</Button>
          </div>
        </form>
      )}

      {d.deliverables.length === 0 ? (
        <EmptyState icon={<FileCheck2 className="h-7 w-7" />} title={t("wp.noDeliverables")} />
      ) : (
        <ul className="space-y-3">
          {d.deliverables.map((x) => (
            <li key={x.id} className="rounded-lg border border-border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="font-semibold">{x.title}</div>
                  <div className="text-xs text-muted-foreground">{t("wp.submittedAt").replace("{date}", formatDateTime(x.submittedAt))}</div>
                </div>
                <Badge variant={x.reviewStatus === 'ACCEPTED' ? 'success' : x.reviewStatus === 'PENDING' ? 'info' : 'warning'} size="sm">
                  {REVIEW_LABEL[x.reviewStatus]}
                </Badge>
              </div>
              {x.fileUrl && !/^https?:\/\//i.test(x.fileUrl) && <p className="mt-2 break-all text-sm">{x.fileUrl}</p>}
              {x.fileUrl && /^https?:\/\//i.test(x.fileUrl) && (
                <a href={x.fileUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block break-all text-sm font-medium text-primary-text hover:underline">
                  {x.fileUrl}
                </a>
              )}
              {x.note && <p className="mt-2 whitespace-pre-line text-sm">{x.note}</p>}
              {x.reviewNote && <p className="mt-2 text-sm text-muted-foreground">{t("wp.feedback")} {x.reviewNote}</p>}
              {role === 'client' && x.reviewStatus === 'PENDING' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" disabled={busy} onClick={() => onReview(x.id, 'ACCEPTED')}>{t("wp.approveDeliverable")}</Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => onReview(x.id, 'REVISION_REQUESTED')}>{t("wp.requestChanges")}</Button>
                  <Button size="sm" variant="ghost" className="text-destructive" disabled={busy} onClick={() => onReview(x.id, 'REJECTED')}>{t("wp.reject")}</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ExtensionsTab({
  d,
  role,
  busy,
  onDecide,
}: {
  d: Detail;
  role: Role;
  busy: boolean;
  onDecide: (id: number, approve: boolean) => void;
}) {
  const { t } = useLanguage();
  if (d.extensions.length === 0) {
    return <EmptyState icon={<Hourglass className="h-7 w-7" />} title={t("wp.noExtensions")} />;
  }
  return (
    <ul className="space-y-3">
      {d.extensions.map((e) => (
        <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-5">
          <div>
            <div className="font-semibold">
              {formatDate(e.previousEndDate)} → {formatDate(e.newEndDate)}
            </div>
            <div className="text-xs text-muted-foreground">
              {t("wp.requestedAt").replace("{date}", formatDateTime(e.requestedAt))}
              {e.reason && <span className="block break-words">{e.reason}</span>}
            </div>
          </div>
          {role === 'client' && e.status === 'PENDING' ? (
            <div className="flex gap-2">
              <Button size="sm" disabled={busy} onClick={() => onDecide(e.id, true)}>{t("wp.approve")}</Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => onDecide(e.id, false)}>{t("wp.reject")}</Button>
            </div>
          ) : (
            <Badge variant={e.status === 'APPROVED' ? 'success' : e.status === 'REJECTED' ? 'destructive' : 'info'} size="sm">
              {e.status === 'APPROVED' ? t("wp.ext.APPROVED") : e.status === 'REJECTED' ? t("wp.ext.REJECTED") : t("wp.ext.PENDING")}
            </Badge>
          )}
        </li>
      ))}
    </ul>
  );
}

function HistoryTab({ d }: { d: Detail }) {
  const { t } = useLanguage();
  if (d.history.length === 0) {
    return <EmptyState icon={<History className="h-7 w-7" />} title={t("wp.noHistory")} />;
  }
  const label = (st: string | null) =>
    st && st in STATUS_META ? STATUS_META[st as keyof typeof STATUS_META].label : st ?? '—';
  return (
    <ol className="relative space-y-4 border-l border-border pl-6">
      {d.history.map((h, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
          <div className="text-sm font-semibold">
            {h.fromStatus ? `${label(h.fromStatus)} → ${label(h.toStatus)}` : t("wp.created").replace("{status}", label(h.toStatus))}
          </div>
          <div className="text-xs text-muted-foreground">{formatDateTime(h.changedAt)}</div>
          {h.reason && <p className="mt-1 text-sm">{h.reason}</p>}
        </li>
      ))}
    </ol>
  );
}

export default WorkProjectDetail;
