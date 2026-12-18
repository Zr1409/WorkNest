import { createElement, type ComponentType } from 'react';
import { matchPath } from 'react-router-dom';
import { Plus } from 'lucide-react';
import {
  IconApplications,
  IconAppointment,
  IconBriefcase,
  IconBudget,
  IconCompany,
  IconCv,
  IconMessages,
  IconNotification,
  IconPortfolio,
  IconProfile,
  IconProjects,
  IconReport,
  IconReview,
  IconSaved,
  IconSecurity,
  IconWallet,
  type WnIconProps,
} from '@/components/icons';
import type { TranslationType } from '@/locales/types';

/** Wrapper cho Lucide Plus để tương thích cùng chữ ký props với WorkNestIcons. */
const IconPostJob: ComponentType<WnIconProps> = ({ size = 20, strokeWidth = 1.75, className, 'aria-hidden': ariaHidden }) =>
  createElement(Plus, { width: size, height: size, strokeWidth, className, 'aria-hidden': ariaHidden });

export interface NavItem {
  to: string;
  label: keyof TranslationType;
  icon: ComponentType<WnIconProps>;
  /** Các đường dẫn khác cũng làm sáng mục này. */
  also?: string[];
}

export interface NavGroup {
  label: keyof TranslationType;
  items: NavItem[];
}

const FREELANCER: NavGroup[] = [
  {
    label: 'workspace.work',
    items: [
      { to: '/applications', label: 'workspace.applications', icon: IconApplications, also: ['/client/applied-jobs'] },
      { to: '/jobs/saved', label: 'nav.savedJobs', icon: IconSaved },
      { to: '/projects', label: 'nav.projects', icon: IconProjects, also: ['/projects/:id'] },
    ],
  },
  {
    label: 'workspace.contact',
    items: [
      { to: '/messaging', label: 'nav.messages', icon: IconMessages },
      { to: '/freelancer/appointment', label: 'nav.appointments', icon: IconAppointment },
      { to: '/notifications', label: 'nav.notifications', icon: IconNotification },
    ],
  },
  {
    label: 'workspace.account',
    items: [
      { to: '/settingsfreelancer', label: 'workspace.profile', icon: IconProfile },
      { to: '/settingsfreelancer?tab=portfolio', label: 'workspace.portfolio', icon: IconPortfolio },
      { to: '/settingsfreelancer?tab=cv', label: 'cv.heading', icon: IconCv },
      { to: '/reviews', label: 'nav.reviews', icon: IconReview },
      { to: '/wallet', label: 'nav.myWallet', icon: IconWallet },
      { to: '/reports-freelancer', label: 'nav.reports', icon: IconReport },
      { to: '/settingsfreelancer?tab=security', label: 'clientProfile.tabSecurity', icon: IconSecurity },
    ],
  },
];

const CLIENT: NavGroup[] = [
  {
    label: 'workspace.hiring',
    items: [
      { to: '/client/post-job', label: 'nav.postJob', icon: IconPostJob },
      {
        to: '/client/posted-jobs',
        label: 'nav.managePosts',
        icon: IconBriefcase,
        also: ['/client/applicants/:id', '/reports-job/:id'],
      },
      { to: '/projects', label: 'nav.projects', icon: IconProjects, also: ['/projects/:id'] },
    ],
  },
  {
    label: 'workspace.contact',
    items: [
      { to: '/messaging', label: 'nav.messages', icon: IconMessages },
      { to: '/client/appointment', label: 'nav.appointments', icon: IconAppointment, also: ['/appointment/:id'] },
      { to: '/notifications', label: 'nav.notifications', icon: IconNotification },
    ],
  },
  {
    label: 'workspace.account',
    items: [
      { to: '/client/profile', label: 'forms.clientProfileTitle', icon: IconCompany },
      { to: '/client/orders', label: 'orders.title', icon: IconBudget },
      { to: '/reviews', label: 'nav.reviews', icon: IconReview },
      { to: '/wallet', label: 'nav.myWallet', icon: IconWallet },
    ],
  },
];

const splitPath = (to: string) => {
  const [path, query] = to.split('?');
  return { path, tab: new URLSearchParams(query).get('tab') };
};

export function isActive(item: NavItem, pathname: string, search: string) {
  if (item.also?.some((pattern) => matchPath(pattern, pathname))) return true;
  const { path, tab } = splitPath(item.to);
  if (!matchPath(path, pathname)) return false;
  if (path !== '/settingsfreelancer') return true;
  const current = new URLSearchParams(search).get('tab');
  // Tab kinh nghiệm và học vấn thuộc mục "Hồ sơ của tôi".
  return tab ? current === tab : !['portfolio', 'cv', 'security'].includes(current ?? '');
}

/** Mục quản lý của một vai trò. Chỉ là điều hướng; quyền do API kiểm tra. */
export function workspaceFor(role: string | null): { home: string; profile: string; groups: NavGroup[] } | null {
  if (role === 'CLIENT') return { home: '/client/dashboard', profile: '/client/profile', groups: CLIENT };
  if (role === 'FREELANCER') return { home: '/freelancer/dashboard', profile: '/settingsfreelancer', groups: FREELANCER };
  return null;
}
