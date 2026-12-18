import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  BookMarked,
  ChevronDown,
  LogOut,
  Menu,
  Newspaper,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  IconBriefcase,
  IconCompany,
  IconDashboard,
  IconProfile,
  IconProjects,
  IconSearch,
  IconSettings,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Logo } from '@/components/common/Logo';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { LanguageSwitcher } from '@/components/common/LanguageSwitcher';
import { cn } from '@/lib/utils';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import userService from '@/api/userService';
import NotificationDropdown from './NotificationDropdown';
import MessageDropdown from './MessageDropdown';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { directoriesFor } from '@/routes/access';
import { isActive as isItemActive, workspaceFor } from '@/config/workspaceNav';
import type { NavGroup, NavItem } from '@/config/workspaceNav';

interface NavLinkProps {
  to: string;
  children: React.ReactNode;
  onClick?: () => void;
  /** Trang đang mở thuộc menu Quản lý, nên mục công khai này không sáng. */
  muted?: boolean;
}

const NavLink = ({ to, children, onClick, muted = false }: NavLinkProps) => {
  const location = useLocation();
  const isActive = !muted && (location.pathname === to || location.pathname.startsWith(`${to}/`));

  return (
    <Link
      to={to}
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      data-active={isActive || undefined}
      className={cn(
        'relative inline-flex h-10 items-center whitespace-nowrap rounded-lg px-3 text-[14.5px] font-medium transition-colors duration-150',
        isActive
          ? 'bg-primary-50 font-semibold text-primary-text'
          : 'text-foreground hover:bg-primary-50/70 hover:text-primary-text'
      )}
    >
      <span>{children}</span>
    </Link>
  );
};

/** Mọi trang quản lý của vai trò hiện tại, gom theo nhóm việc (Mega Menu gọn, không vượt 680px). */
const ManageMenu = ({ groups, active }: { groups: NavGroup[]; active?: NavItem }) => {
  const { t } = useLanguage();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          data-active={Boolean(active) || undefined}
          className={cn(
            'group relative inline-flex h-10 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[14.5px] font-medium transition-colors duration-150',
            active
              ? 'bg-primary-50 font-semibold text-primary-text'
              : 'text-foreground hover:bg-primary-50/70 hover:text-primary-text'
          )}
        >
          <span>{t('nav.manage')}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-transform duration-150 group-data-[state=open]:rotate-180" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={10}
        collisionPadding={16}
        className="grid w-[680px] max-w-[calc(100vw-32px)] grid-cols-3 gap-3 rounded-2xl border border-border bg-card p-4 shadow-dropdown"
      >
        {groups.map((group) => (
          <DropdownMenuGroup key={group.label} className="space-y-1">
            <DropdownMenuLabel className="px-2.5 pb-1 pt-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              {t(group.label)}
            </DropdownMenuLabel>
            {group.items.map((item) => {
              const isCurrent = item === active;
              return (
                <DropdownMenuItem key={item.to} asChild className="cursor-pointer rounded-lg p-0 focus:bg-transparent">
                  <Link
                    to={item.to}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors',
                      isCurrent
                        ? 'bg-primary-50 font-semibold text-primary-text'
                        : 'font-medium text-foreground hover:bg-primary-50/70 hover:text-primary-text'
                    )}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary-50 text-foreground">
                      <item.icon size={16} className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="truncate">{t(item.label)}</span>
                  </Link>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

interface NavPerson {
  name: string;
  image: string;
}

const UserMenu = ({ role, person, onLogout }: { role: string | null; person: NavPerson; onLogout: () => void }) => {
  const { t } = useLanguage();
  const workspace = workspaceFor(role);
  const fullName = person.name || t('nav.account');
  const roleName =
    role === 'CLIENT' ? t('nav.roleClient') : role === 'FREELANCER' ? t('nav.roleFreelancer') : role === 'ADMIN' ? t('nav.roleAdmin') : '';
  const initials = fullName
    .split(' ')
    .filter(Boolean)
    .map((word) => Array.from(word)[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={fullName}
          className="group flex min-h-10 cursor-pointer items-center gap-2 rounded-full border border-border bg-card p-1 pl-1.5 pr-2.5 outline-none transition-[border-color,background-color] hover:border-border-strong hover:bg-accent/50"
        >
          <Avatar size="xs">
            {person.image && <AvatarImage src={person.image} alt="" />}
            <AvatarFallback seed={fullName}>{initials}</AvatarFallback>
          </Avatar>
          <span className="hidden max-w-[110px] truncate text-xs font-medium text-foreground 2xl:inline-block">{fullName}</span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground transition-colors group-hover:text-foreground" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="p-2.5 font-normal">
          <p className="break-words font-display text-sm font-semibold text-foreground">{fullName}</p>
          {roleName && <p className="mt-0.5 text-xs text-muted-foreground">{roleName}</p>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {workspace && (
          <>
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link to={workspace.home}>
                <IconDashboard size={18} className="h-[18px] w-[18px] text-foreground/80" />
                <span>{t('nav.myDashboard')}</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link to={workspace.profile}>
                <IconSettings size={18} className="h-[18px] w-[18px] text-foreground/80" />
                <span>{t('settings')}</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem onClick={onLogout} className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive">
          <LogOut className="h-4 w-4" />
          <span className="font-medium">{t('logout')}</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const Navbar = () => {
  const { t } = useLanguage();
  const { isLoggedIn, logout, session, userInfo } = useAuth() as unknown as {
    isLoggedIn: boolean;
    logout: () => void;
    session: { status: string; role: string | null };
    userInfo: { userId?: number } | null;
  };
  const [isOpen, setIsOpen] = useState(false);
  // Khớp mốc xl của Tailwind: chỉ gắn MỘT bộ Tin nhắn/Thông báo (mỗi bộ mở một kết nối WebSocket)
  const isDesktopNav = useMediaQuery('(min-width: 1280px)');
  const [commandOpen, setCommandOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [person, setPerson] = useState<NavPerson>({ name: '', image: '' });
  const location = useLocation();
  const navigate = useNavigate();
  // Vai trò chỉ lấy từ phiên server đã xác nhận, không đọc localStorage
  const role = isLoggedIn && session.status === 'verified' ? session.role : null;
  const workspace = workspaceFor(role);
  const show = directoriesFor(role);
  const managed = workspace?.groups
    .flatMap((group) => group.items)
    .find((item) => isItemActive(item, location.pathname, location.search));
  const userId = isLoggedIn ? userInfo?.userId : undefined;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    userService
      .getUserById(userId)
      .then(({ data }) => {
        if (!active || !data) return;
        setPerson({ name: [data.lastName, data.firstName].filter(Boolean).join(' '), image: data.image || '' });
        // Các màn chat còn đọc khóa này
        localStorage.setItem(
          'userData',
          JSON.stringify({ firstName: data.firstName, lastName: data.lastName, image: data.image })
        );
      })
      .catch((error: unknown) => console.error('Lỗi khi lấy thông tin người dùng:', error));
    return () => {
      active = false;
    };
  }, [userId]);

  useEffect(() => {
    setIsOpen(false);
  }, [location.pathname]);

  const handleLogout = () => {
    logout();
    window.location.href = '/login';
  };

  const MobileNavLink = ({
    to,
    children,
    icon: Icon,
  }: {
    to: string;
    children: React.ReactNode;
    icon?: React.ComponentType<{ className?: string }>;
  }) => {
    const isActive = managed ? managed.to === to : location.pathname === to;

    return (
      <Link
        to={to}
        onClick={() => setIsOpen(false)}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
          isActive
            ? 'bg-primary/10 font-semibold text-primary-text'
            : 'text-foreground/85 hover:bg-accent hover:text-foreground'
        )}
      >
        {Icon && (
          <Icon
            className={cn(
              'h-4 w-4 shrink-0',
              isActive ? 'text-primary-text' : 'text-muted-foreground'
            )}
          />
        )}
        <span>{children}</span>
      </Link>
    );
  };

  return (
    <>
      <nav
        className={cn(
          'sticky top-0 z-50 w-full border-b transition-[background-color,border-color,box-shadow] duration-180',
          scrolled
            ? 'border-border bg-card/95 shadow-sm backdrop-blur-md'
            : 'border-border bg-card'
        )}
      >
        <div className="container">
          <div className="flex h-16 items-center justify-between gap-2 xl:gap-4">
            {/* Left: Logo */}
            <Logo />

            {/* Center: Desktop Navigation Links */}
            <div className="mr-auto hidden items-center gap-0.5 pl-2 xl:flex">
              <NavLink to="/jobs" muted={Boolean(managed)}>{t('jobs')}</NavLink>
              {show.freelancers && <NavLink to="/freelancers" muted={Boolean(managed)}>{t('freelancers')}</NavLink>}
              {show.employers && <NavLink to="/companies" muted={Boolean(managed)}>{t('nav.clients')}</NavLink>}
              <NavLink to="/community" muted={Boolean(managed)}>{t('feed.nav')}</NavLink>
              {workspace && <ManageMenu groups={workspace.groups} active={managed} />}
              {!isLoggedIn && <NavLink to="/blog">{t('guide.nav')}</NavLink>}
              {!isLoggedIn && <NavLink to="/services">{t('landing.employerCta')}</NavLink>}
            </div>

            {/* Right Controls */}
            <div className="hidden items-center gap-1.5 xl:flex">
              {role === 'CLIENT' && (
                <Button size="sm" variant="accent" asChild className="whitespace-nowrap">
                  <Link to="/client/post-job">
                    <Plus aria-hidden="true" />
                    {t('nav.postJob')}
                  </Link>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCommandOpen(true)}
                className="h-10 gap-2 rounded-lg px-3 text-xs text-muted-foreground hover:text-foreground [&_svg]:size-[19px]"
                aria-label={t('nav.quickSearch')}
              >
                <IconSearch size={19} className="h-[19px] w-[19px]" />
                <span className="hidden 2xl:inline">{t('Search')}</span>
                <kbd className="pointer-events-none hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs font-medium text-muted-foreground 2xl:inline-block">
                  ⌘K
                </kbd>
              </Button>

              <LanguageSwitcher />
              <ThemeToggle />

              {isLoggedIn ? (
                <div className="ml-1 flex items-center gap-1.5 border-l border-border/60 pl-2.5">
                  {isDesktopNav && (
                    <>
                      <MessageDropdown />
                      <NotificationDropdown />
                    </>
                  )}
                  <UserMenu role={role} person={person} onLogout={handleLogout} />
                </div>
              ) : (
                <div className="ml-1 flex items-center gap-2 border-l border-border/60 pl-2.5">
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/login">{t('login')}</Link>
                  </Button>
                  <Button size="sm" asChild>
                    <Link to="/register">{t('register')}</Link>
                  </Button>
                </div>
              )}
            </div>

            {/* Mobile controls */}
            <div className="flex items-center gap-1 xl:hidden">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setCommandOpen(true)}
                aria-label={t('nav.quickSearch')}
                className={cn('text-muted-foreground [&_svg]:size-[22px]', isLoggedIn && 'hidden sm:inline-flex')}
              >
                <IconSearch size={22} className="h-[22px] w-[22px]" />
              </Button>
              {/* Đã đăng nhập thì header hẹp không đủ chỗ: tìm nhanh và đổi nền chuyển vào menu */}
              <span className={cn(isLoggedIn && 'hidden sm:inline-flex')}>
                <ThemeToggle />
              </span>
              {isLoggedIn && !isDesktopNav && (
                <>
                  <MessageDropdown />
                  <NotificationDropdown />
                </>
              )}
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(true)}
                aria-label={t("nav.openMenu")}
              >
                <Menu className="h-5 w-5" />
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Mobile Navigation Sheet */}
      <Sheet open={isOpen} onOpenChange={setIsOpen}>
        <SheetContent
          side="right"
          className="flex w-[86vw] max-w-sm flex-col justify-between p-0"
        >
          <div className="overflow-y-auto p-5">
            <SheetHeader className="border-b border-border/60 pb-4 text-left">
              <SheetTitle asChild>
                <div>
                  <Logo onClick={() => setIsOpen(false)} />
                </div>
              </SheetTitle>
            </SheetHeader>

            <div className="sheet-stagger mt-4 flex flex-col space-y-1">
              {role === 'CLIENT' && (
                <Button variant="accent" asChild className="mb-2 w-full">
                  <Link to="/client/post-job" onClick={() => setIsOpen(false)}>
                    <Plus aria-hidden="true" />
                    {t('nav.postJob')}
                  </Link>
                </Button>
              )}
              <MobileNavLink to="/">{t('home')}</MobileNavLink>
              <MobileNavLink to="/jobs" icon={IconBriefcase}>
                {t('jobs')}
              </MobileNavLink>
              {show.freelancers && (
                <MobileNavLink to="/freelancers" icon={IconProfile}>
                  {t('freelancers')}
                </MobileNavLink>
              )}
              {show.employers && (
                <MobileNavLink to="/companies" icon={IconCompany}>
                  {t('nav.clients')}
                </MobileNavLink>
              )}
              <MobileNavLink to="/community" icon={Newspaper}>
                {t('feed.nav')}
              </MobileNavLink>

              {isLoggedIn && (
                <div className="mb-3 flex items-center gap-3 rounded-xl border border-border bg-background/70 p-3">
                  <Avatar size="sm">
                    {person.image && <AvatarImage src={person.image} alt="" />}
                    <AvatarFallback seed={person.name || 'W'}>
                      {(person.name || 'WN').slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-semibold text-foreground">
                      {person.name || t('nav.account')}
                    </p>
                    {role && (
                      <p className="truncate text-xs text-muted-foreground">
                        {role === 'CLIENT' ? t('nav.roleClient') : role === 'FREELANCER' ? t('nav.roleFreelancer') : t('nav.roleAdmin')}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {workspace && (
                <div className="my-2 space-y-1.5 border-y border-border py-2.5">
                  <MobileNavLink to={workspace.home} icon={IconDashboard}>
                    {t('nav.myDashboard')}
                  </MobileNavLink>
                  {workspace.groups.map((group) => (
                    <details key={group.label} open className="group/acc rounded-lg">
                      <summary className="flex cursor-pointer list-none items-center justify-between px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground [&::-webkit-details-marker]:hidden">
                        <span>{t(group.label)}</span>
                        <ChevronDown className="h-3.5 w-3.5 transition-transform group-open/acc:rotate-180" aria-hidden="true" />
                      </summary>
                      <div className="acc-body space-y-0.5 pb-1">
                        {group.items.map((item) => (
                          <MobileNavLink key={item.to} to={item.to} icon={item.icon}>
                            {t(item.label)}
                          </MobileNavLink>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              )}

              {!isLoggedIn && (
                <>
                  <MobileNavLink to="/blog" icon={BookMarked}>
                    {t('guide.nav')}
                  </MobileNavLink>
                  <MobileNavLink to="/services" icon={IconProjects}>
                    {t('landing.employerCta')}
                  </MobileNavLink>
                </>
              )}
              <MobileNavLink to="/pricing" icon={Sparkles}>
                {t('pricing')}
              </MobileNavLink>
              <MobileNavLink to="/about">{t('about')}</MobileNavLink>
              <MobileNavLink to="/contact">{t('contact')}</MobileNavLink>
            </div>
          </div>

          <div className="border-t border-border/60 bg-muted/30 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-overline text-muted-foreground">
                {t('nav.language')}
              </span>
              <LanguageSwitcher compact={false} />
            </div>
            {isLoggedIn && (
              <div className="flex items-center justify-between sm:hidden">
                <Button
                  type="button"
                  variant="ghost"
                  className="gap-2 px-0"
                  onClick={() => {
                    setIsOpen(false);
                    setCommandOpen(true);
                  }}
                >
                  <IconSearch size={16} className="h-4 w-4" />
                  {t('nav.quickSearch')}
                </Button>
                <ThemeToggle />
              </div>
            )}

            {isLoggedIn ? (
              <Button
                variant="outline"
                className="w-full justify-center text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleLogout}
              >
                <LogOut className="h-4 w-4" />
                {t('logout')}
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Button
                  variant="outline"
                  asChild
                  onClick={() => setIsOpen(false)}
                >
                  <Link to="/login">{t('login')}</Link>
                </Button>
                <Button
                  variant="default"
                  asChild
                  onClick={() => setIsOpen(false)}
                >
                  <Link to="/register">{t('register')}</Link>
                </Button>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Quick Command Palette (⌘K) */}
      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <CommandInput placeholder={t('nav.quickSearch')} />
        <CommandList>
          <CommandEmpty>{t("nav.searchEmpty")}</CommandEmpty>
          <CommandGroup heading={t("nav.explore")}>
            <CommandItem
              onSelect={() => {
                setCommandOpen(false);
                navigate('/jobs');
              }}
            >
              <IconBriefcase size={18} className="mr-2 h-[18px] w-[18px] text-foreground/85" />
              <span>{t('jobs')}</span>
            </CommandItem>
            {show.freelancers && (
            <CommandItem
              onSelect={() => {
                setCommandOpen(false);
                navigate('/freelancers');
              }}
            >
              <IconProfile size={18} className="mr-2 h-[18px] w-[18px] text-foreground/85" />
              <span>{t('freelancers')}</span>
            </CommandItem>
            )}
            {show.employers && (
            <CommandItem
              onSelect={() => {
                setCommandOpen(false);
                navigate('/companies');
              }}
            >
              <IconCompany size={18} className="mr-2 h-[18px] w-[18px] text-foreground/85" />
              <span>{t('nav.clients')}</span>
            </CommandItem>
            )}
            <CommandItem
              onSelect={() => {
                setCommandOpen(false);
                navigate('/community');
              }}
            >
              <Newspaper className="mr-2 h-4 w-4 text-primary-text" />
              <span>{t('feed.nav')}</span>
            </CommandItem>
            <CommandItem
              onSelect={() => {
                setCommandOpen(false);
                navigate('/pricing');
              }}
            >
              <Sparkles className="mr-2 h-4 w-4 text-primary-text" />
              <span>{t('pricing')}</span>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
};

export default Navbar;
