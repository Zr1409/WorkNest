import { Moon, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useTheme } from '@/components/theme-provider';
import { cn } from '@/lib/utils';
import { useLanguage } from "@/contexts/LanguageContext";

export interface ThemeToggleProps {
  className?: string;
}

export function ThemeToggle({ className }: ThemeToggleProps) {
  const { t } = useLanguage();
  const { theme, setTheme } = useTheme();

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className={cn('relative rounded-xl text-muted-foreground hover:text-foreground [&_svg]:size-[22px]', className)}
      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
      aria-label={t("theme.toggleAria")}
    >
      <Sun className="h-[22px] w-[22px] rotate-0 scale-100 opacity-100 transition-[transform,opacity] dark:-rotate-90 dark:scale-90 dark:opacity-0" />
      <Moon className="absolute h-[22px] w-[22px] rotate-90 scale-90 opacity-0 transition-[transform,opacity] dark:rotate-0 dark:scale-100 dark:opacity-100" />
      <span className="sr-only">{t("theme.toggle")}</span>
    </Button>
  );
}
export default ThemeToggle;
