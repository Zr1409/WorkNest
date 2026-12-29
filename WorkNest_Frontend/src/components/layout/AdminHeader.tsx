import React from 'react';
import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { Logo } from '@/components/common/Logo';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TranslationType } from '@/locales/types';

type TKey = keyof TranslationType;
import AdminNotificationDropdown from '@/pages/admin/AdminNotificationDropdown';

interface AdminHeaderProps {
  onToggleSidebar: () => void;
}

const ROUTE_LABELS: Record<string, TKey> = {
  '/': 'admin.nav.dashboard',
  '/accounts': 'admin.nav.accounts',
  '/freelancers': 'admin.nav.freelancers',
  '/employers': 'admin.nav.employers',
  '/posts': 'admin.nav.posts',
  '/pricing': 'admin.nav.pricing',
  '/banners': 'admin.nav.banners',
  '/guides': 'guide.nav',
  '/reports': 'admin.nav.reports',
  '/chatbot': 'admin.nav.chatbot',
  '/schools': 'admin.nav.schools',
  '/degrees': 'admin.nav.degrees',
  '/categories': 'admin.nav.categories',
  '/skills': 'admin.nav.skills',
};

const AdminHeader: React.FC<AdminHeaderProps> = ({ onToggleSidebar }) => {
  const { userInfo } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const currentTitle = t(ROUTE_LABELS[location.pathname] ?? 'admin.console');
  const adminName = userInfo?.email?.split('@')[0] || 'Admin';

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-card px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground lg:hidden"
          onClick={onToggleSidebar}
          aria-label={t('admin.openMenu')}
        >
          <Menu className="h-5 w-5" />
        </Button>

        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <Logo size="sm" />
            <span className="hidden shrink-0 font-display text-sm font-bold text-foreground sm:inline">Admin</span>
            <span className="hidden shrink-0 text-muted-foreground sm:inline">/</span>
            <span className="hidden truncate text-xs font-medium text-muted-foreground sm:inline">
              {currentTitle}
            </span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <LanguageSwitcher />
        <AdminNotificationDropdown />
        <ThemeToggle />

        <div className="mx-1 hidden h-5 w-px bg-border sm:block" />

        <div className="hidden items-center gap-2.5 pl-1 sm:flex">
          <Avatar size="sm">
            <AvatarFallback seed={adminName}>
              {adminName.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="text-left">
            <p className="max-w-[130px] truncate text-xs font-semibold leading-tight text-foreground">
              {adminName}
            </p>
            <span className="text-xs font-medium text-muted-foreground">
              Administrator
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};

export default AdminHeader;
