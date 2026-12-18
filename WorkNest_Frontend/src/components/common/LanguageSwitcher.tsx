import { Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useLanguage } from '@/contexts/LanguageContext';
import { cn } from '@/lib/utils';

type Language = 'vi' | 'en' | 'ko' | 'ja' | 'zhcn';

const LANGUAGES: { code: Language; name: string; short: string; flag: string }[] = [
  { code: 'vi', name: 'Tiếng Việt', short: 'VI', flag: 'https://flagcdn.com/w40/vn.png' },
  { code: 'en', name: 'English', short: 'EN', flag: 'https://flagcdn.com/w40/us.png' },
  { code: 'ko', name: '한국어', short: 'KO', flag: 'https://flagcdn.com/w40/kr.png' },
  { code: 'ja', name: '日本語', short: 'JA', flag: 'https://flagcdn.com/w40/jp.png' },
  { code: 'zhcn', name: '简体中文', short: 'ZH', flag: 'https://flagcdn.com/w40/cn.png' },
];

export interface LanguageSwitcherProps {
  className?: string;
  compact?: boolean;
}

export function LanguageSwitcher({
  className,
  compact = true,
}: LanguageSwitcherProps) {
  const { t } = useLanguage();
  const { language, setLanguage } = useLanguage();
  const current =
    LANGUAGES.find((lang) => lang.code === language) ?? LANGUAGES[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size={compact ? 'sm' : 'default'}
          className={cn(
            'gap-1.5 rounded-xl px-2.5 text-muted-foreground hover:text-foreground',
            className
          )}
          aria-label={t("language.current").replace("{name}", current.name)}
        >
          <img
            key={current.code}
            onError={event => { event.currentTarget.hidden = true; }}
            src={current.flag}
            alt={current.name}
            loading="lazy"
            decoding="async"
            className="h-3.5 w-5 rounded-[3px] object-cover"
          />
          <span className="text-xs font-semibold uppercase tracking-wide">
            {current.short}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {LANGUAGES.map((lang) => {
          const isActive = language === lang.code;
          return (
            <DropdownMenuItem
              key={lang.code}
              onClick={() => setLanguage(lang.code)}
              className={cn(
                'flex items-center justify-between gap-2',
                isActive && 'bg-primary/10 font-medium text-primary-text'
              )}
            >
              <span className="flex items-center gap-2">
                <img
                  onError={event => { event.currentTarget.hidden = true; }}
                  src={lang.flag}
                  alt={lang.name}
                  loading="lazy"
                  decoding="async"
                  className="h-3.5 w-5 rounded-[3px] object-cover"
                />
                <span>{lang.name}</span>
              </span>
              <span className="text-xs font-semibold uppercase text-muted-foreground">
                {lang.short}
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export { Globe };
export default LanguageSwitcher;
