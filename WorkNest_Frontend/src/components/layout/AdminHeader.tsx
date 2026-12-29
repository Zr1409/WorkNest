import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, LogOut, Menu } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
  const { userInfo, logout } = useAuth();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const location = useLocation();
  const currentTitle = t(ROUTE_LABELS[location.pathname] ?? 'admin.console');
  const adminName = userInfo?.email?.split('@')[0] || 'Admin';

  const handleLogout = () => {
    logout();
    localStorage.clear();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-card px-2 sm:px-6">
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
            <Logo size="sm" className="max-[420px]:[&>span:last-child]:hidden" />
            <span className="hidden shrink-0 font-display text-sm font-bold text-foreground sm:inline">Admin</span>
            <span className="hidden shrink-0 text-muted-foreground sm:inline">/</span>
            <span className="hidden truncate text-xs font-medium text-muted-foreground sm:inline">
              {currentTitle}
            </span>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-0.5 sm:gap-2">
        <LanguageSwitcher />
        <AdminNotificationDropdown />
        <ThemeToggle />

        <div className="mx-1 hidden h-5 w-px bg-border sm:block" />

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={`${t('nav.account')} ${adminName}`}
              className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl p-1 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-accent sm:pr-2"
            >
              <Avatar size="sm">
                <AvatarFallback seed={adminName}>
                  {adminName.slice(0, 2).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="hidden text-xs sm:block">
                <span className="block max-w-[130px] truncate font-semibold text-foreground">{adminName}</span>
                <span className="font-medium text-muted-foreground">Administrator</span>
              </span>
              <ChevronDown className="hidden h-4 w-4 text-muted-foreground sm:block" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="break-words">{adminName}</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={handleLogout}
              className="min-h-11 cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              {t('admin.logout')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
};

export default AdminHeader;
