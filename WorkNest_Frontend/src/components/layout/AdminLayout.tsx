import { ReactNode, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Sidebar } from '../admin/layout/sidebar';
import AdminHeader from './AdminHeader';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { PageTransition } from '@/components/common/PageTransition';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import { SkipLink } from '@/components/layout/SkipLink';
import { AdminChatbotStats, useAdminChatbotStats } from '@/hooks/useAdminChatbotStats';

interface AdminLayoutProps {
  children: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const location = useLocation();
  const { t } = useLanguage();
  const chatbotStats = useAdminChatbotStats();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <SkipLink />
      <AdminHeader onToggleSidebar={() => setMobileOpen(true)} />

      <AdminChatbotStats.Provider value={chatbotStats}>
        <div className="flex min-w-0 flex-1">
          {/* Desktop Collapsible Sidebar (264px <-> 72px) */}
          <aside
            aria-label={t('admin.menuTitle')}
            className={cn(
              'hidden shrink-0 border-r border-border bg-card transition-[width] duration-200 ease-out lg:sticky lg:top-16 lg:block lg:h-[calc(100dvh-64px)]',
              collapsed ? 'lg:w-[72px]' : 'lg:w-64'
            )}
          >
            <Sidebar
              collapsed={collapsed}
              onToggleCollapse={() => setCollapsed((prev) => !prev)}
            />
          </aside>

          {/* Mobile Sheet Sidebar */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" className="w-[min(88vw,320px)] border-border bg-card p-0">
              <SheetHeader className="sr-only">
                <SheetTitle>{t('admin.menuTitle')}</SheetTitle>
              </SheetHeader>
              <Sidebar onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </Sheet>

          {/* Main Content Area */}
          <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 overflow-y-auto p-4 focus:outline-none sm:p-6 lg:p-8">
            <div className="mx-auto max-w-[1600px] space-y-6">
              <PageTransition key={location.pathname}>{children}</PageTransition>
            </div>
          </main>
        </div>
      </AdminChatbotStats.Provider>
    </div>
  );
}
