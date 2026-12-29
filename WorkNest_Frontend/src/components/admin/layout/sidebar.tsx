import { useState } from 'react';
import { usePageSidebar } from '@/hooks/usePageSidebar';
import { Link, useLocation } from 'react-router-dom';
import {
  Award,
  BookOpen,
  ChevronDown,
  GraduationCap,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  School,
} from 'lucide-react';
import {
  IconApplicants,
  IconBriefcase,
  IconCategory,
  IconCompany,
  IconDashboard,
  IconMessages,
  IconPortfolio,
  IconProfile,
  IconReport,
  IconSettings,
} from '@/components/icons';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { Button } from '@/components/ui/button';
import { ChatbotTrainingBadge } from '@/components/admin/ChatbotTrainingBadge';
import { useLanguage } from '@/contexts/LanguageContext';
import type { TranslationType } from '@/locales/types';

type TKey = keyof TranslationType;
import { cn } from '@/lib/utils';

interface MenuItem {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  subItems?: {
    title: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

const menuGroups: { groupLabel: string; items: MenuItem[] }[] = [
  {
    groupLabel: '',
    items: [
      {
        title: 'admin.nav.dashboard',
        icon: IconDashboard,
        href: '/',
      },
    ],
  },
  {
    groupLabel: 'admin.group.users',
    items: [
      {
        title: 'admin.nav.accounts',
        icon: IconProfile,
        href: '/accounts',
      },
      {
        title: 'admin.nav.freelancers',
        icon: IconApplicants,
        href: '/freelancers',
      },
      {
        title: 'admin.nav.employers',
        icon: IconCompany,
        href: '/employers',
      },
    ],
  },
  {
    groupLabel: 'admin.group.operations',
    items: [
      {
        title: 'admin.nav.posts',
        icon: IconBriefcase,
        href: '/posts',
      },
      {
        title: 'admin.nav.pricing',
        icon: Package,
        href: '/pricing',
      },
      {
        title: 'admin.nav.banners',
        icon: IconPortfolio,
        href: '/banners',
      },
      {
        title: 'guide.nav',
        icon: BookOpen,
        href: '/guides',
      },
      {
        title: 'admin.nav.reports',
        icon: IconReport,
        href: '/reports',
      },
      {
        title: 'admin.nav.chatbot',
        icon: IconMessages,
        href: '/chatbot',
      },
    ],
  },
  {
    groupLabel: 'admin.group.data',
    items: [
      {
        title: 'admin.nav.catalog',
        icon: IconSettings,
        subItems: [
          {
            title: 'admin.nav.schools',
            href: '/schools',
            icon: School,
          },
          {
            title: 'admin.nav.degrees',
            href: '/degrees',
            icon: GraduationCap,
          },
          {
            title: 'admin.nav.categories',
            href: '/categories',
            icon: IconCategory,
          },
          {
            title: 'admin.nav.skills',
            href: '/skills',
            icon: Award,
          },
        ],
      },
    ],
  },
];

export interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
}

export function Sidebar({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: SidebarProps) {
  const location = useLocation();
  const sidebarRef = usePageSidebar();
  const { t } = useLanguage();
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(
    'admin.nav.catalog'
  );

  const toggleLabel = collapsed ? t('admin.expandSidebar') : t('admin.collapseSidebar');

  const toggleSubmenu = (title: string) => {
    setOpenSubmenu(openSubmenu === title ? null : title);
  };

  return (
    <TooltipProvider delayDuration={150}>
      <div ref={onNavigate ? undefined : sidebarRef} className={cn(
        'flex flex-col bg-card',
        onNavigate ? 'h-full' : 'sticky top-16 min-h-[calc(100dvh-4rem)]'
      )}>
        <div
          className={cn(
            'flex-1 py-4 space-y-5',
            onNavigate && 'overflow-y-auto',
            collapsed ? 'px-2.5' : 'px-3.5'
          )}
        >
          {menuGroups.map((group, groupIdx) => (
            <div key={groupIdx} className="space-y-1.5">
              {!collapsed && group.groupLabel && (
                <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  {t(group.groupLabel as TKey)}
                </p>
              )}
              <div className="space-y-1">
                {group.items.map((item) => {
                  if (item.subItems) {
                    if (collapsed) {
                      return item.subItems.map((subItem) => {
                        const isSubActive = location.pathname === subItem.href;
                        return (
                          <Tooltip key={subItem.href}>
                            <TooltipTrigger asChild>
                              <Link
                                to={subItem.href}
                                aria-current={isSubActive ? 'page' : undefined}
                                onClick={onNavigate}
                                className={cn(
                                  'relative flex h-10 w-full items-center justify-center rounded-lg transition-colors',
                                  isSubActive
                                    ? 'bg-primary-50 font-semibold text-primary-text'
                                    : 'text-foreground/80 hover:bg-primary-50/60 hover:text-primary-text'
                                )}
                              >
                                {isSubActive && (
                                  <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary" />
                                )}
                                <subItem.icon className="h-4 w-4" />
                                <span className="sr-only">{t(subItem.title as TKey)}</span>
                              </Link>
                            </TooltipTrigger>
                            <TooltipContent side="right">
                              {t(subItem.title as TKey)}
                            </TooltipContent>
                          </Tooltip>
                        );
                      });
                    }

                    const isAnyChildActive = item.subItems.some(
                      (sub) => location.pathname === sub.href
                    );
                    const isOpen = openSubmenu === item.title;

                    return (
                      <div key={item.title} className="space-y-1">
                        <button
                          type="button"
                          onClick={() => toggleSubmenu(item.title)}
                          aria-expanded={isOpen}
                          className={cn(
                            'flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm font-medium outline-none transition-colors',
                            isAnyChildActive
                              ? 'bg-primary-50 font-semibold text-primary-text'
                              : 'text-foreground/80 hover:bg-primary-50/60 hover:text-primary-text'
                          )}
                        >
                          <div className="flex items-center gap-2.5">
                            <item.icon className="h-4 w-4" />
                            <span>{t(item.title as TKey)}</span>
                          </div>
                          <ChevronDown
                            className={cn(
                              'h-3.5 w-3.5 text-muted-foreground transition-transform duration-180',
                              isOpen && 'rotate-180'
                            )}
                          />
                        </button>

                        {isOpen && (
                          <div className="ml-4 space-y-1 border-l border-border py-1 pl-4 pr-1">
                            {item.subItems.map((subItem) => {
                              const isSubActive =
                                location.pathname === subItem.href;
                              return (
                                <Link
                                  key={subItem.href}
                                  to={subItem.href}
                                  aria-current={isSubActive ? 'page' : undefined}
                                  onClick={onNavigate}
                                  className={cn(
                                    'relative flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors',
                                    isSubActive
                                      ? 'bg-primary-50 font-semibold text-primary-text'
                                      : 'text-foreground/80 hover:bg-primary-50/60 hover:text-primary-text'
                                  )}
                                >
                                  {isSubActive && (
                                    <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-primary" />
                                  )}
                                  <subItem.icon className="h-3.5 w-3.5 opacity-80" />
                                  <span>{t(subItem.title as TKey)}</span>
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  const isActive = location.pathname === item.href;

                  const link = collapsed ? (
                    <Tooltip key={item.href}>
                      <TooltipTrigger asChild>
                        <Link
                          to={item.href!}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={onNavigate}
                          className={cn(
                            'relative flex h-10 w-full items-center justify-center rounded-lg transition-colors',
                            isActive
                              ? 'bg-primary-50 font-semibold text-primary-text'
                              : 'text-foreground/80 hover:bg-primary-50/60 hover:text-primary-text'
                          )}
                        >
                          {isActive && (
                            <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary" />
                          )}
                          <item.icon className="h-4 w-4" />
                          <span className="sr-only">{t(item.title as TKey)}</span>
                          {item.href === '/chatbot' && <ChatbotTrainingBadge placement="collapsed" />}
                        </Link>
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        {t(item.title as TKey)}
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    <Link
                      key={item.href}
                      to={item.href!}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={onNavigate}
                      className={cn(
                        'relative flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary font-semibold text-primary-foreground'
                          : 'text-secondary-600 hover:bg-accent hover:text-primary-text'
                      )}
                    >
                      {isActive && (
                        <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary-foreground" />
                      )}
                      <item.icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive
                            ? 'text-primary-foreground'
                            : 'text-muted-foreground'
                        )}
                      />
                      <span className="truncate">{t(item.title as TKey)}</span>
                      {item.href === '/chatbot' && <ChatbotTrainingBadge placement="sidebar" />}
                    </Link>
                  );

                  if (item.href !== '/' || !onToggleCollapse) return link;

                  return (
                    <div key={item.href} className={cn('flex items-center gap-1', collapsed && 'flex-col-reverse')}>
                      {link}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 shrink-0 text-muted-foreground hover:text-primary-text"
                            onClick={onToggleCollapse}
                            aria-label={toggleLabel}
                            aria-expanded={!collapsed}
                          >
                            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="right">{toggleLabel}</TooltipContent>
                      </Tooltip>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
}

export default Sidebar;
