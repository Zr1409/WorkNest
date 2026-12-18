import * as React from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';

interface AuthShellProps {
  children: React.ReactNode;
  /** Tiêu đề trên panel thương hiệu bên trái. */
  panelTitle?: string;
  panelText?: string;
  /** Độ rộng tối đa của cột form. */
  formMaxWidth?: 'sm' | 'md' | 'lg';
}

const MAX_W = { sm: 'max-w-[420px]', md: 'max-w-[480px]', lg: 'max-w-[560px]' } as const;

/**
 * Bố cục 2 cột theo WorkNest Design Handoff (Login.png):
 * cột trái nền trắng với ảnh + thông điệp + 3 điểm tin cậy, cột phải nền sáng #F5F7FA chứa form.
 */
export function AuthShell({
  children,
  panelTitle: panelTitleProp,
  panelText: panelTextProp,
  formMaxWidth = 'sm',
}: AuthShellProps) {
  const { t } = useLanguage();
  const panelTitle = panelTitleProp ?? t('authShell.panelTitle');
  const panelText = panelTextProp ?? t('authShell.panelText');

  const highlights = [
    t('authShell.bulletWorkspace'),
    t('authShell.bulletPayment'),
    t('authShell.bulletMessaging'),
  ];

  return (
          <div className="flex min-h-[calc(100vh-4rem)] flex-wrap bg-background lg:min-h-[calc(100vh-72px)] lg:flex-nowrap">
            <aside className="hidden min-w-0 flex-1 basis-[520px] flex-col justify-center gap-8 border-r border-border bg-card px-12 py-12 lg:flex xl:px-16">
              <div className="mx-auto w-full max-w-[480px] space-y-7">
                <img
                  src="/assets/worknest/auth/login-side.webp"
                  alt={t('authShell.imageAlt')}
                  width={612}
                  height={408}
                  className="h-[300px] w-full rounded-2xl border border-border object-cover shadow-xs"
                />
                <div>
                  <h2 className="font-display text-2xl font-bold leading-snug tracking-tight text-foreground xl:text-[28px]">
                    {panelTitle}
                  </h2>
                  <p className="mt-2.5 text-[15px] leading-relaxed text-muted-foreground">
                    {panelText}
                  </p>
                </div>
                <ul className="space-y-3 text-sm text-foreground">
                  {highlights.map((item) => (
                    <li key={item} className="flex items-center gap-3">
                      <span
                        className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary-text dark:bg-primary/15"
                        aria-hidden="true"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
            {/* div thay cho <main>: AuthShell nằm trong MainLayout vốn đã có <main> */}
            <div className="flex min-w-0 flex-1 basis-[520px] items-center justify-center px-4 py-10 sm:px-12 sm:py-12">
              <div className={cn('w-full', MAX_W[formMaxWidth])}>{children}</div>
            </div>
          </div>
          );
}

          export default AuthShell;
