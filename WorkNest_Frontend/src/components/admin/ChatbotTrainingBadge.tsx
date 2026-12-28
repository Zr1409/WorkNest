import { useContext } from 'react';
import { Badge } from '@/components/ui/badge';
import { useLanguage } from '@/contexts/LanguageContext';
import { AdminChatbotStats } from '@/hooks/useAdminChatbotStats';
import { cn } from '@/lib/utils';

type Placement = 'sidebar' | 'collapsed' | 'tab';

export function ChatbotTrainingBadge({ placement }: { placement: Placement }) {
  const { stats } = useContext(AdminChatbotStats);
  const { t } = useLanguage();
  const count = stats?.unrecognizedQueries ?? 0;
  if (count <= 0) return null;

  const compact = placement === 'collapsed';
  const label = `${t('cb.unprocessed')} (${count})`;
  return (
    <Badge
      title={label}
      className={cn(
        'h-5 min-w-5 shrink-0 whitespace-nowrap rounded-full bg-red-600 px-1.5 py-0 text-xs font-bold leading-none tabular-nums text-white ring-1 ring-white/80 hover:bg-red-600',
        placement === 'sidebar' && 'ml-auto',
        compact && 'absolute -right-1 -top-1 h-4 min-w-4 px-1 text-[10px]',
      )}
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden="true">{compact && count > 99 ? '99+' : count}</span>
    </Badge>
  );
}
