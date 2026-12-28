import { useState } from 'react';
import {
  ArrowLeft, ArrowUpRight, BriefcaseBusiness, ChartNoAxesColumn, ChevronLeft, ChevronRight,
  CircleHelp, ClipboardCheck, FileUser, Headphones, KeyRound, Layers, LogIn, Search,
  ScanFace, Send, SquarePen, TrendingUp, UserPlus, Users, Wallet, type LucideIcon,
} from 'lucide-react';
import type { SuggestedIntent } from '@/api/chatbotService';
import { useLanguage } from '@/contexts/LanguageContext';

const topicIcons: Record<string, LucideIcon> = {
  job_by_skills: BriefcaseBusiness, job_count_by_skill: Search,
  job_count_by_category: ChartNoAxesColumn, trending_skills: TrendingUp,
  popular_categories: Layers, freelancer_lookup: Users, profile_jobs: FileUser,
  account_signup: UserPlus, google_login: LogIn, password_help: KeyRound,
  face_help: ScanFace, wallet_help: Wallet, apply_help: Send, post_help: SquarePen,
  delivery_help: ClipboardCheck, support_help: Headphones,
};
const pageSize = 6;
const control = 'inline-flex h-9 min-w-9 shrink-0 items-center justify-center gap-1 rounded-lg text-sm font-medium text-primary-text hover:bg-primary/10 disabled:opacity-35 focus-visible:ring-2 focus-visible:ring-primary';
const option = 'min-w-0 whitespace-normal rounded-xl border border-border bg-card px-3 py-3 text-left text-sm font-medium leading-5 [overflow-wrap:anywhere] transition-colors hover:border-primary/60 hover:bg-primary/5 hover:text-primary-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary';

interface Props {
  topics: SuggestedIntent[];
  questions: Record<string, string[]>;
  onAsk: (question: string) => void;
}

export function ChatbotSuggestions({ topics, questions, onAsk }: Props) {
  const { t } = useLanguage();
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<SuggestedIntent | null>(null);
  const pages = Math.ceil(topics.length / pageSize);
  const start = page * pageSize;

  if (selected) {
    return (
      <section className="flex h-full min-w-0 flex-col">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3 py-1.5">
          <button type="button" className={control} onClick={() => setSelected(null)}>
            <ArrowLeft size={16} aria-hidden /> {t('chatbot.back')}
          </button>
          <span className="text-xs text-muted-foreground">{t('chatbot.suggestedQuestions')}</span>
        </div>
        <div className="chatbot-scroll min-h-0 overflow-y-auto p-4">
          <h4 className="mb-3 font-semibold [overflow-wrap:anywhere]">{selected.friendlyDescription}</h4>
          <div className="grid grid-cols-1 gap-2">
            {questions[selected.id].map((question, index) => (
              <button key={index} type="button" className={option + ' flex w-full items-center justify-between gap-2'}
                onClick={() => onAsk(question)}>
                <span className="min-w-0">{question}</span>
                <ArrowUpRight aria-hidden className="h-4 w-4 shrink-0 text-primary" />
              </button>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="chatbot-scroll h-full overflow-y-auto p-4">
      <p className="text-[15px] leading-relaxed">{t('chatbot.welcome')}</p>
      {pages > 0 && (
        <div className="mb-2 mt-3 flex items-center justify-between gap-1">
          <h4 className="text-sm font-semibold">{t('chatbot.askAbout')}</h4>
          {pages > 1 && (
            <div className="flex shrink-0 items-center gap-0.5">
              <button type="button" className={control} aria-label={t('pagination.prev')}
                disabled={!page} onClick={() => setPage(page - 1)}><ChevronLeft size={18} /></button>
              <span aria-live="polite" className="text-xs tabular-nums text-muted-foreground">{page+1} / {pages}</span>
              <button type="button" className={control} aria-label={t('pagination.next')}
                disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}><ChevronRight size={18} /></button>
            </div>
          )}
        </div>
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,8.5rem),1fr))] gap-2">
        {topics.slice(start, start + pageSize).map((topic) => {
          const Icon = topicIcons[topic.name] ?? CircleHelp;
          return (
            <button key={topic.id} type="button" onClick={() => setSelected(topic)}
              className={option + ' flex flex-col items-start gap-2'}>
              <Icon className="h-5 w-5 shrink-0 text-primary" aria-hidden />
              <span className="max-w-full">{topic.friendlyDescription}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
