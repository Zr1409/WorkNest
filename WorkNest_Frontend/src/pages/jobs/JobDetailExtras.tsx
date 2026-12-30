/**
 * Các phần chi tiết bổ sung của trang chi tiết việc làm (dùng chung mọi vai trò).
 * Dữ liệu đã được backend dịch theo header X-Lang; nhãn ở đây dịch theo ngôn ngữ giao diện.
 */
import { useLanguage } from '@/contexts/LanguageContext';
import { formatDate, formatVndExact } from '@/lib/currency';
import { planTotal } from '@/lib/paymentPlan';

export type WorkMode = 'REMOTE' | 'ONSITE' | 'HYBRID';
export type ExperienceLevel = 'ENTRY' | 'INTERMEDIATE' | 'EXPERT';

export interface JobMilestone {
  id: number;
  sortOrder: number;
  title: string;
  description?: string | null;
  percent?: number | null;
  amount?: number | null;
  durationDays?: number | null;
}

export interface JobQuestion {
  id: number;
  sortOrder: number;
  question: string;
  required: boolean;
}

export interface JobAttachment {
  id: number;
  fileName: string;
  fileUrl: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
}

/** Trường bổ sung trả về từ GET /v1/jobs/detail-job/{id}. */
export interface JobDetailExtraFields {
  code?: string | null;
  workMode?: WorkMode | null;
  location?: string | null;
  experienceLevel?: ExperienceLevel | null;
  hiresNeeded?: number | null;
  weeklyHours?: number | null;
  expectedStartDate?: string | null;
  expectedDurationDays?: number | null;
  responsibilities?: string | null;
  requirements?: string | null;
  deliverables?: string | null;
  acceptanceCriteria?: string | null;
  benefits?: string | null;
  milestones?: JobMilestone[];
  screeningQuestions?: JobQuestion[];
  attachments?: JobAttachment[];
}

type Lang = 'vi' | 'en' | 'ko' | 'ja' | 'zhcn';

const L: Record<Lang, Record<string, string>> = {
  vi: {
    responsibilities: 'Công việc cụ thể', requirements: 'Yêu cầu ứng viên', deliverables: 'Sản phẩm bàn giao',
    acceptance: 'Tiêu chí nghiệm thu', benefits: 'Quyền lợi', milestones: 'Kế hoạch thanh toán theo mốc',
    milestone: 'Mốc', share: 'Tỷ lệ', amount: 'Số tiền dự kiến', days: 'Thời gian', dayUnit: 'ngày',
    questions: 'Câu hỏi sàng lọc khi ứng tuyển', required: 'Bắt buộc', attachments: 'Tài liệu đính kèm',
    code: 'Mã tin', workMode: 'Hình thức', location: 'Địa điểm', level: 'Cấp độ', hires: 'Số người cần tuyển',
    weekly: 'Giờ mỗi tuần', start: 'Dự kiến bắt đầu', duration: 'Thời lượng dự kiến', people: 'người', hours: 'giờ',
    REMOTE: 'Làm từ xa', ONSITE: 'Tại văn phòng', HYBRID: 'Kết hợp',
    ENTRY: 'Mới bắt đầu', INTERMEDIATE: 'Có kinh nghiệm', EXPERT: 'Chuyên gia',
  },
  en: {
    responsibilities: 'Responsibilities', requirements: 'Requirements', deliverables: 'Deliverables',
    acceptance: 'Acceptance criteria', benefits: 'Benefits', milestones: 'Milestone payment plan',
    milestone: 'Milestone', share: 'Share', amount: 'Estimated amount', days: 'Duration', dayUnit: 'days',
    questions: 'Screening questions', required: 'Required', attachments: 'Attachments',
    code: 'Job ID', workMode: 'Work mode', location: 'Location', level: 'Experience level', hires: 'Hires needed',
    weekly: 'Hours per week', start: 'Expected start', duration: 'Expected duration', people: 'people', hours: 'hours',
    REMOTE: 'Remote', ONSITE: 'On-site', HYBRID: 'Hybrid',
    ENTRY: 'Entry level', INTERMEDIATE: 'Intermediate', EXPERT: 'Expert',
  },
  ko: {
    responsibilities: '담당 업무', requirements: '자격 요건', deliverables: '납품물',
    acceptance: '검수 기준', benefits: '혜택', milestones: '단계별 지급 계획',
    milestone: '단계', share: '비율', amount: '예상 금액', days: '기간', dayUnit: '일',
    questions: '지원 시 사전 질문', required: '필수', attachments: '첨부 파일',
    code: '공고 번호', workMode: '근무 형태', location: '근무지', level: '경력 수준', hires: '채용 인원',
    weekly: '주당 시간', start: '예상 시작일', duration: '예상 기간', people: '명', hours: '시간',
    REMOTE: '원격', ONSITE: '사무실 근무', HYBRID: '혼합',
    ENTRY: '신입', INTERMEDIATE: '경력', EXPERT: '전문가',
  },
  ja: {
    responsibilities: '業務内容', requirements: '応募要件', deliverables: '成果物',
    acceptance: '検収基準', benefits: '待遇', milestones: 'マイルストーン支払い計画',
    milestone: 'マイルストーン', share: '割合', amount: '予定金額', days: '期間', dayUnit: '日',
    questions: '応募時の質問', required: '必須', attachments: '添付資料',
    code: '求人番号', workMode: '勤務形態', location: '勤務地', level: '経験レベル', hires: '募集人数',
    weekly: '週あたりの時間', start: '開始予定日', duration: '予定期間', people: '名', hours: '時間',
    REMOTE: 'リモート', ONSITE: '出社', HYBRID: 'ハイブリッド',
    ENTRY: '初級', INTERMEDIATE: '中級', EXPERT: 'エキスパート',
  },
  zhcn: {
    responsibilities: '工作内容', requirements: '任职要求', deliverables: '交付成果',
    acceptance: '验收标准', benefits: '福利', milestones: '分阶段付款计划',
    milestone: '阶段', share: '比例', amount: '预计金额', days: '工期', dayUnit: '天',
    questions: '申请筛选问题', required: '必填', attachments: '附件',
    code: '职位编号', workMode: '工作方式', location: '地点', level: '经验要求', hires: '招聘人数',
    weekly: '每周工时', start: '预计开始', duration: '预计工期', people: '人', hours: '小时',
    REMOTE: '远程', ONSITE: '驻场', HYBRID: '混合',
    ENTRY: '入门', INTERMEDIATE: '中级', EXPERT: '专家',
  },
};

export function useJobLabels() {
  const { language } = useLanguage();
  return L[(language as Lang) in L ? (language as Lang) : 'vi'];
}

/** Tách khối nội dung nhiều dòng (gạch đầu dòng •, ・, -) thành danh sách. */
function lines(text?: string | null): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[•・\-*]\s*/, '').trim())
    .filter(Boolean);
}

function Section({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section className="rounded-2xl border border-border bg-card p-6">
      <h2 className="mb-3 text-[22px] font-bold leading-8">{title}</h2>
      <ul className="max-w-[72ch] list-disc space-y-2 pl-5 marker:text-primary">
        {items.map((item, i) => (
          <li key={i} className="pl-1 text-base leading-[26px] text-foreground/90">
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Các mục nội dung chi tiết đặt trong cột chính của trang. */
export function JobDetailSections({ job }: { job: JobDetailExtraFields }) {
  const t = useJobLabels();
  const { t: label } = useLanguage();
  const ms = job.milestones ?? [];
  const total = planTotal(ms);
  const qs = job.screeningQuestions ?? [];
  const files = job.attachments ?? [];
  return (
    <>
      <Section title={t.responsibilities} items={lines(job.responsibilities)} />
      <Section title={t.requirements} items={lines(job.requirements)} />
      <Section title={t.deliverables} items={lines(job.deliverables)} />
      <Section title={t.acceptance} items={lines(job.acceptanceCriteria)} />
      <Section title={t.benefits} items={lines(job.benefits)} />

      {ms.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-3.5 sm:p-6">
          <h2 className="mb-3 text-[22px] font-bold leading-8">{t.milestones}</h2>
          <div className="rounded-lg border border-border bg-card [overflow-wrap:anywhere]">
            <table className="w-full text-sm max-sm:[&_td]:px-2 max-sm:[&_th]:px-2">
              <thead className="bg-muted/60 text-left text-[13px] text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-semibold">{t.milestone}</th>
                  <th scope="col" className="hidden px-4 py-2.5 text-right font-semibold sm:table-cell">{t.share}</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-semibold">{t.amount}</th>
                  <th scope="col" className="hidden px-4 py-2.5 text-right font-semibold sm:table-cell">{t.days}</th>
                </tr>
              </thead>
              <tbody>
                {ms.map((m, i) => (
                  <tr key={m.id} className="border-t border-border">
                    <td className="px-4 py-3 text-foreground">
                      <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                        {i + 1}
                      </span>
                      {m.title}
                      <span className="mt-1 block pl-8 text-[13px] text-muted-foreground sm:hidden">
                        {[m.percent != null ? `${m.percent}%` : '', m.durationDays != null ? `${m.durationDays} ${t.dayUnit}` : '']
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </td>
                    <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">{m.percent != null ? `${m.percent}%` : '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-foreground">
                      {m.amount != null ? formatVndExact(m.amount) : '—'}
                    </td>
                    <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">
                      {m.durationDays != null ? `${m.durationDays} ${t.dayUnit}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              {total !== null && (
                <tfoot className="border-t border-border bg-muted/50 font-semibold">
                  <tr>
                    <th scope="row" className="px-4 py-3 text-left">{label('jobPlan.planTotal')}</th>
                    <td className="hidden px-4 text-right sm:table-cell">{ms.every(m => m.percent != null) && '100%'}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-nest-text">{formatVndExact(total)}</td>
                    <td className="hidden sm:table-cell" />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
      )}

      {qs.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-3 text-[22px] font-bold leading-8">{t.questions}</h2>
          <ol className="max-w-[72ch] list-decimal space-y-2 pl-5 text-base text-foreground/90">
            {qs.map((q) => (
              <li key={q.id}>
                {q.question}
                {q.required && (
                  <span className="ml-2 text-[13px] text-muted-foreground">
                    ({t.required})
                  </span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {files.length > 0 && (
        <section className="rounded-2xl border border-border bg-card p-6">
          <h2 className="mb-3 text-[22px] font-bold leading-8">{t.attachments}</h2>
          <ul className="space-y-1.5 text-sm">
            {files.map((f) => (
              <li key={f.id}>
                <a href={/^https?:\/\//i.test(f.fileUrl ?? "") ? f.fileUrl : undefined} target="_blank" rel="noopener noreferrer" className="font-medium text-primary-text hover:underline">
                  {f.fileName}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Các dòng thông tin thêm cho thẻ "Tổng quan công việc". */
export function JobOverviewRows({ job }: { job: JobDetailExtraFields }) {
  const t = useJobLabels();
  const rows: [string, string | null | undefined][] = [
    [t.code, job.code],
    [t.workMode, job.workMode ? t[job.workMode] : null],
    [t.location, job.location],
    [t.level, job.experienceLevel ? t[job.experienceLevel] : null],
    [t.hires, job.hiresNeeded ? `${job.hiresNeeded} ${t.people}` : null],
    [t.weekly, job.weeklyHours ? `${job.weeklyHours} ${t.hours}` : null],
    [t.start, job.expectedStartDate ? formatDate(job.expectedStartDate) : null],
    [t.duration, job.expectedDurationDays ? `${job.expectedDurationDays} ${t.dayUnit}` : null],
  ];
  return (
    <>
      {rows
        .filter(([, v]) => v)
        .map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-border py-2.5">
            <dt className="shrink-0 whitespace-nowrap text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-right font-medium tabular-nums">{value}</dd>
          </div>
        ))}
    </>
  );
}
