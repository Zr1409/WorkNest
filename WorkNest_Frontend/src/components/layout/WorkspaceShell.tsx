import { useState, type ReactNode } from 'react';
import { Link, matchPath } from 'react-router-dom';
import { ChevronRight, Menu, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { IconDashboard } from '@/components/icons';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useWorkspaceRoute } from '@/hooks/useWorkspaceRoute';
import { usePageSidebar } from '@/hooks/usePageSidebar';
import { useLanguage } from '@/contexts/LanguageContext';
import { isActive, type NavItem } from '@/config/workspaceNav';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

const COLLAPSE_KEY = 'worknest.sidebarCollapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

function readSidebarUser(): { name: string; image: string } {
  try {
    const raw = JSON.parse(localStorage.getItem('userData') || '{}') as {
      firstName?: string;
      lastName?: string;
      image?: string;
    };
    const name = [raw.lastName, raw.firstName].filter(Boolean).join(' ').trim();
    return { name, image: raw.image || '' };
  } catch {
    return { name: '', image: '' };
  }
}

function SideLink({
  item,
  active,
  label,
  collapsed,
}: {
  item: NavItem | { to: string; icon: NavItem['icon'] };
  active: boolean;
  label: string;
  collapsed: boolean;
}) {
  const Icon = item.icon;
  const linkNode = (
    <Link
      to={item.to}
      aria-current={active ? 'page' : undefined}
      aria-label={collapsed ? label : undefined}
      className={cn(
        'group relative flex min-h-10 items-center gap-3 rounded-lg text-sm font-medium transition-colors duration-150',
        collapsed ? 'justify-center px-0' : 'px-3',
        active
          ? 'bg-primary-50 font-semibold text-primary-text'
          : 'text-foreground/85 hover:bg-primary-50/60 hover:text-primary-text'
      )}
    >
      {active && !collapsed && (
        <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-primary transition-opacity duration-150" aria-hidden="true" />
      )}
      <Icon
        size={20}
        className={cn(
          'h-5 w-5 shrink-0 transition-transform duration-150 motion-safe:group-hover:scale-105',
          active ? 'text-primary-text' : 'text-foreground/75 group-hover:text-primary-text'
        )}
        aria-hidden="true"
      />
      {!collapsed && <span className="truncate">{label}</span>}
    </Link>
  );

  if (!collapsed) return linkNode;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{linkNode}</TooltipTrigger>
      <TooltipContent side="right" sideOffset={10}>
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Bố cục dashboard dùng chung cho mọi trang khu làm việc:
 * thanh bên cố định (≥1024 px, thu gọn được), breadcrumb, thanh mục cuộn ngang trên điện thoại/tablet.
 */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const ctx = useWorkspaceRoute();
  const sidebarRef = usePageSidebar();
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  if (!ctx) return <>{children}</>;
  const { workspace, pathname, search, role } = ctx;
  const home = { to: workspace.home, icon: IconDashboard };
  const onHome = !!matchPath(workspace.home, pathname);
  const items = workspace.groups.flatMap((group) => group.items);
  const current = items.find((item) => isActive(item, pathname, search));
  const roleName = role === 'CLIENT' ? t('nav.roleClient') : t('nav.roleFreelancer');
  const user = readSidebarUser();
  const displayName = user.name || roleName;
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((w) => Array.from(w)[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const toggle = () => {
    setCollapsed((value) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, value ? '0' : '1');
      } catch {
        /* localStorage bị chặn: chỉ nhớ trong phiên trang */
      }
      return !value;
    });
  };

  return (
    <div className="mx-auto flex w-full max-w-[1440px]">
      <aside
        ref={sidebarRef}
        aria-label={t('nav.manage')}
        className={cn(
          'sticky top-16 hidden min-h-[calc(100dvh-4rem)] shrink-0 self-start flex-col border-r border-border bg-card py-5 transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[72px] px-3' : 'w-64 px-3'
        )}
      >
        <div className={cn('mb-4 flex items-center gap-2 border-b border-border pb-3.5', collapsed ? 'justify-center' : 'justify-between px-1')}>
          {!collapsed && (
            <div className="flex min-w-0 items-center gap-2.5">
              <Avatar size="sm">
                {user.image && <AvatarImage src={user.image} alt="" />}
                <AvatarFallback seed={displayName}>{initials || 'WN'}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-display text-[13.5px] font-semibold leading-tight text-foreground">{displayName}</p>
                <p className="mt-0.5 truncate text-[11px] font-medium text-muted-foreground">{roleName}</p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={toggle}
            aria-label={t(collapsed ? 'nav.expandMenu' : 'nav.collapseMenu')}
            title={t(collapsed ? 'nav.expandMenu' : 'nav.collapseMenu')}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-primary-50 hover:text-primary-text"
          >
            {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
          </button>
        </div>
        <TooltipProvider delayDuration={150}>
          <div className="flex-1">
            <SideLink item={home} active={onHome} label={t('nav.myDashboard')} collapsed={collapsed} />
            {workspace.groups.map((group) => (
              <div key={group.label} className={cn(collapsed ? 'mt-3 border-t border-border pt-3' : 'mt-5')}>
                {!collapsed && (
                  <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">{t(group.label)}</p>
                )}
                <nav aria-label={t(group.label)} className="space-y-0.5">
                  {group.items.map((item) => (
                    <SideLink key={item.to} item={item} active={isActive(item, pathname, search)} label={t(item.label)} collapsed={collapsed} />
                  ))}
                </nav>
              </div>
            ))}
          </div>
        </TooltipProvider>
      </aside>

      <div className="min-w-0 flex-1">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <nav
            aria-label={t('nav.manage')}
            className="sticky top-16 z-30 -mb-px flex items-center gap-3 border-b border-border bg-card/95 px-4 py-2 backdrop-blur lg:hidden"
          >
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={mobileOpen}
              className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              {t('nav.manage')}
            </button>
            <span className="min-w-0 truncate text-sm font-medium text-muted-foreground">
              {t(current?.label ?? 'nav.myDashboard')}
            </span>
          </nav>
          <SheetContent side="left" className="w-[min(88vw,320px)] overflow-y-auto p-4 lg:hidden">
            <SheetHeader className="border-b border-border pb-4 pr-8 text-left">
              <SheetTitle>{t('nav.manage')}</SheetTitle>
              <p className="text-sm text-muted-foreground">{roleName}</p>
            </SheetHeader>
            <nav aria-label={t('nav.manage')} className="mt-4 space-y-5">
              <div>
                <Link
                  to={workspace.home}
                  aria-current={onHome ? 'page' : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                    onHome ? 'bg-primary-50 font-semibold text-primary-text' : 'text-foreground/85 hover:bg-primary-50/60 hover:text-primary-text',
                  )}
                >
                  <IconDashboard size={20} className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {t('nav.myDashboard')}
                </Link>
              </div>
              {workspace.groups.map((group) => (
                <div key={group.label}>
                  <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                    {t(group.label)}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const active = isActive(item, pathname, search);
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                            active
                              ? 'bg-primary-50 font-semibold text-primary-text'
                              : 'text-foreground/85 hover:bg-primary-50/60 hover:text-primary-text',
                          )}
                        >
                          <item.icon size={20} className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{t(item.label)}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
        {!onHome && current && (
          <nav aria-label={t('jobs.breadcrumb')} className="hidden border-b border-border/60 bg-card/50 py-2.5 text-caption text-muted-foreground lg:block">
            <ol className="container flex items-center gap-1.5">
              <li>
                <Link to={workspace.home} className="transition-colors hover:text-primary-text hover:underline">
                  {t('nav.myDashboard')}
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="h-3.5 w-3.5" />
              </li>
              <li aria-current="page" className="font-medium text-foreground">
                {t(current.label)}
              </li>
            </ol>
          </nav>
        )}
        {children}
      </div>
    </div>
  );
}

export default WorkspaceShell;
