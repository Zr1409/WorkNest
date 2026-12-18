import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';

function CrashScreen() {
  const { t } = useLanguage();

  return (
    <main role="alert" className="flex min-h-dvh items-center bg-ink text-white">
      <div className="container py-16">
        <div
          aria-hidden="true"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-white"
        >
          <RotateCw className="h-7 w-7" />
        </div>
        <h1 className="text-title mt-6">{t('crash.title')}</h1>
        <p className="mt-2 max-w-[56ch] text-ink-soft">{t('crash.desc')}</p>
        <Button variant="accent" className="mt-6" onClick={() => window.location.reload()}>
          {t('crash.reload')}
        </Button>
      </div>
    </main>
  );
}

/** Lỗi khi render hoặc khi tải chunk của một trang hiện màn hình này thay vì trang trắng. */
export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Render error:', error, info.componentStack);
  }

  render() {
    return this.state.failed ? <CrashScreen /> : this.props.children;
  }
}

export default AppErrorBoundary;
