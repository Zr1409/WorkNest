import { Link } from 'react-router-dom';
import { ArrowRight, Laptop, MapPin } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { ChatMascot } from '@/components/common/ChatMascot';
import { parseChatbotReply, type SuggestedJob } from '@/lib/chatbotReply';

const modeLabels = {
  REMOTE: 'jobPlan.remote',
  HYBRID: 'jobPlan.hybrid',
  ONSITE: 'jobPlan.onsite',
} as const;

function JobSuggestion({ job, onNavigate }: { job: SuggestedJob; onNavigate?: () => void }) {
  const { t } = useLanguage();
  const ModeIcon = job.mode === 'REMOTE' ? Laptop : MapPin;
  return (
    <Link
      to={job.path}
      onClick={(event) => {
        if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          onNavigate?.();
        }
      }}
      className="group flex min-w-0 flex-col gap-1 rounded-xl border border-border bg-card px-3.5 py-2.5 text-left shadow-sm transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      <span className="font-semibold leading-snug text-foreground group-hover:text-primary-text">{job.title}</span>
      <span className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">{job.price}</span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className="inline-flex min-w-0 items-center gap-1 text-muted-foreground">
          <ModeIcon aria-hidden className="h-3.5 w-3.5 shrink-0" />
          <span>{t(modeLabels[job.mode])}{job.location && ' · ' + job.location}</span>
        </span>
        {job.skills.map((skill, i) => (
          <span key={i} className="max-w-full rounded-md bg-primary/10 px-2 py-0.5 font-medium text-primary-text">
            {skill}
          </span>
        ))}
      </span>
      <span className="mt-0.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border/70 pt-1.5 text-xs">
        <span className="text-muted-foreground">{job.code}</span>
        <span className="inline-flex items-center gap-1 font-semibold text-primary-text group-hover:underline">
          {t('jobCard.viewDetail')} <ArrowRight aria-hidden className="h-3.5 w-3.5" />
        </span>
      </span>
    </Link>
  );
}

export function ChatbotReply({ text, onNavigate }: { text: string; onNavigate?: () => void }) {
  const { t } = useLanguage();
  const [first, ...rest] = parseChatbotReply(text);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 text-[15px] leading-relaxed [overflow-wrap:anywhere]">
      <div className="flex min-w-0 items-start gap-2">
        <span role="img" aria-label={t('chatbot.pill')}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white shadow-sm ring-1 ring-primary/15">
          <ChatMascot animated={false} className="h-6 w-6" />
        </span>
        {typeof first === 'string'
          ? <p className="min-w-0 whitespace-pre-wrap pt-1">{first}</p>
          : first && <JobSuggestion job={first} onNavigate={onNavigate} />}
      </div>
      {rest.map((item, i) => typeof item === 'string'
        ? <p key={i} className="whitespace-pre-wrap">{item}</p>
        : <JobSuggestion key={i} job={item} onNavigate={onNavigate} />
      )}
    </div>
  );
}
