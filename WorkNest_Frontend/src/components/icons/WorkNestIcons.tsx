/**
 * WorkNest icon set — 31 custom brand icons.
 * Grid 24px · stroke 1.75 · round caps · one brand accent element per icon.
 * Usage: <IconBriefcase size={20} />  |  <WnIcon name="briefcase" />
 * Accent: CSS var --wn-icon-accent, or prop accent={false} for monochrome.
 */
import { forwardRef, type ReactNode, type SVGProps } from 'react';

export interface WnIconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  /** Width & height in px. Default 24. */
  size?: number | string;
  /** Base stroke width. Default 1.75 (use 1.5 at >= 32px). */
  strokeWidth?: number;
  /** true: brand accent (default) · false: monochrome · string: custom colour. */
  accent?: boolean | string;
  /** Accessible label. Without it the icon is decorative (aria-hidden). */
  title?: string;
}

const ACCENT_FALLBACK = '#2457C5';
const DOT = 2.25;

function accentColor(accent: WnIconProps['accent']): string {
  if (accent === false) return 'currentColor';
  if (typeof accent === 'string') return accent;
  return `var(--wn-icon-accent, ${ACCENT_FALLBACK})`;
}

type Paint = (a: string) => ReactNode;

function createIcon(displayName: string, paint: Paint) {
  const Icon = forwardRef<SVGSVGElement, WnIconProps>(
    ({ size = 24, strokeWidth = 1.75, accent = true, title, className, ...rest }, ref) => (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={['wn-icon shrink-0', className].filter(Boolean).join(' ')}
        aria-hidden={title ? undefined : true}
        role={title ? 'img' : undefined}
        focusable="false"
        {...rest}
      >
        {title ? <title>{title}</title> : null}
        {paint(accentColor(accent))}
      </svg>
    ),
  );
  Icon.displayName = displayName;
  return Icon;
}

/** Địa điểm */
export const IconLocation = createIcon('IconLocation', (a) => (
  <>
    <path d="M12 21s-6.5-5.4-6.5-10.75a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21z" />
    <circle cx="12" cy="10.25" r="2.1" stroke="none" fill={a} />
  </>
));

/** Công việc */
export const IconBriefcase = createIcon('IconBriefcase', (a) => (
  <>
    <rect x="3" y="7" width="18" height="13" rx="2.5" />
    <path d="M8.75 7V5.5c0-.83.67-1.5 1.5-1.5h3.5c.83 0 1.5.67 1.5 1.5V7" />
    <path d="M3 12.5h6.5M14.5 12.5H21" />
    <rect x="10" y="11" width="4" height="3" rx="0.9" stroke="none" fill={a} />
  </>
));

/** Ngày đăng */
export const IconCalendarPosted = createIcon('IconCalendarPosted', (a) => (
  <>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
    <path d="M8 3v4M16 3v4M3.5 9.75h17" />
    <path d="M12 14.25h.01M15.75 14.25h.01M8.25 17.25h.01M12 17.25h.01" strokeWidth={DOT} />
    <circle cx="8.25" cy="14.25" r="1.35" stroke="none" fill={a} />
  </>
));

/** Lượt xem */
export const IconEye = createIcon('IconEye', (a) => (
  <>
    <path d="M2.75 12S6 5.75 12 5.75 21.25 12 21.25 12 18 18.25 12 18.25 2.75 12 2.75 12z" />
    <circle cx="12" cy="12" r="3" />
    <circle cx="12" cy="12" r="1.15" stroke="none" fill={a} />
  </>
));

/** Hình thức */
export const IconRemote = createIcon('IconRemote', (a) => (
  <>
    <rect x="4.5" y="4.5" width="15" height="11" rx="1.75" />
    <path d="M2.75 19.25h18.5M4.5 15.5l-1.75 3.75M19.5 15.5l1.75 3.75" />
    <path d="M9.6 9.4a3.4 3.4 0 0 1 4.8 0" stroke={a} />
    <circle cx="12" cy="11.9" r="1.05" stroke="none" fill={a} />
  </>
));

/** Cấp độ */
export const IconLevel = createIcon('IconLevel', (a) => (
  <>
    <rect x="10.25" y="9.75" width="3.5" height="10.25" rx="1" />
    <rect x="16.25" y="4.5" width="3.5" height="15.5" rx="1" />
    <rect x="4.25" y="14" width="3.5" height="6" rx="1" stroke="none" fill={a} />
  </>
));

/** Hạn ứng tuyển */
export const IconCalendarDeadline = createIcon('IconCalendarDeadline', (a) => (
  <>
    <path d="M20.5 11V7.5A2.5 2.5 0 0 0 18 5H6a2.5 2.5 0 0 0-2.5 2.5V18A2.5 2.5 0 0 0 6 20.5h5" />
    <path d="M8 3v4M16 3v4M3.5 9.75h17" />
    <circle cx="17" cy="17" r="4.25" />
    <path d="M17 15.1V17l1.35 1" stroke={a} />
  </>
));

/** Thời lượng */
export const IconDuration = createIcon('IconDuration', (a) => (
  <>
    <circle cx="12" cy="13.5" r="7.5" />
    <path d="M9.75 2.75h4.5M12 2.75V6M18.25 6.5l1.25-1.25" />
    <path d="M12 13.5V9.75" stroke={a} />
    <circle cx="12" cy="13.5" r="1.1" stroke="none" fill={a} />
  </>
));

/** Ứng viên */
export const IconApplicants = createIcon('IconApplicants', (a) => (
  <>
    <circle cx="9" cy="8" r="3.25" />
    <path d="M3 19.75a6 6 0 0 1 12 0" />
    <path d="M15.25 4.9a3.25 3.25 0 0 1 0 6.2M17.25 13.9A6 6 0 0 1 21 19.75" stroke={a} />
  </>
));

/** Ngân sách */
export const IconBudget = createIcon('IconBudget', (a) => (
  <>
    <rect x="2.75" y="6" width="18.5" height="12" rx="2.25" />
    <path d="M6.25 12h.01M17.75 12h.01" strokeWidth={DOT} />
    <circle cx="12" cy="12" r="2.5" stroke={a} />
  </>
));

/** Ví tiền */
export const IconWallet = createIcon('IconWallet', (a) => (
  <>
    <rect x="3" y="7.5" width="18" height="12.5" rx="2.5" />
    <path d="M6.25 7.5l8.6-3.2a1.5 1.5 0 0 1 2 1.2l.3 2" />
    <path d="M21 11.25h-3.75a2 2 0 0 0 0 4H21" />
    <circle cx="17.4" cy="13.25" r="1.05" stroke="none" fill={a} />
  </>
));

/** Tiến độ */
export const IconProgress = createIcon('IconProgress', (a) => (
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" stroke={a} />
    <path d="M8.75 12.25 11 14.5l4.25-4.5" />
  </>
));

/** Hạn chót */
export const IconDeadline = createIcon('IconDeadline', (a) => (
  <>
    <circle cx="12" cy="13" r="7.25" />
    <path d="M4.25 6 6.75 3.75M19.75 6l-2.5-2.25M7 19l-1.5 2M17 19l1.5 2" />
    <path d="M12 9.25V13l2.25 1.5" stroke={a} />
  </>
));

/** Bảng làm việc */
export const IconDashboard = createIcon('IconDashboard', (a) => (
  <>
    <rect x="3.5" y="3.5" width="7" height="9.5" rx="1.75" />
    <rect x="3.5" y="16" width="7" height="4.5" rx="1.75" />
    <rect x="13.5" y="11" width="7" height="9.5" rx="1.75" />
    <rect x="13.5" y="3.5" width="7" height="4.5" rx="1.75" stroke={a} />
  </>
));

/** Danh mục */
export const IconCategory = createIcon('IconCategory', (a) => (
  <>
    <rect x="13.25" y="3.5" width="7.25" height="7.25" rx="1.75" />
    <rect x="3.5" y="13.25" width="7.25" height="7.25" rx="1.75" />
    <rect x="13.25" y="13.25" width="7.25" height="7.25" rx="1.75" />
    <circle cx="7.125" cy="7.125" r="3.6" stroke={a} />
  </>
));

/** Đơn ứng tuyển */
export const IconApplications = createIcon('IconApplications', (a) => (
  <>
    <path d="M20.75 3.25 14.5 20.5l-3.75-7.25L3.5 9.5z" />
    <path d="M20.75 3.25 10.75 13.25" stroke={a} />
  </>
));

/** Việc đã lưu */
export const IconSaved = createIcon('IconSaved', () => (
  <>
    <path d="M6 4.75A2.25 2.25 0 0 1 8.25 2.5h7.5A2.25 2.25 0 0 1 18 4.75v16.1a.65.65 0 0 1-1.02.53L12 17.85l-4.98 3.53A.65.65 0 0 1 6 20.85z" />
  </>
));

/** Dự án của tôi / Dự án đã thực hiện */
export const IconProjects = createIcon('IconProjects', (a) => (
  <>
    <path d="M3 7a2 2 0 0 1 2-2h3.9a1 1 0 0 1 .8.4L11 7h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <path d="M9.25 13.75l2 2 3.75-4" stroke={a} />
  </>
));

/** Tin nhắn */
export const IconMessages = createIcon('IconMessages', (a) => (
  <>
    <path d="M20.5 11.5c0 4.14-3.8 7.5-8.5 7.5-1.12 0-2.2-.19-3.18-.55L4 20l1.3-3.55A7.04 7.04 0 0 1 3.5 11.5C3.5 7.36 7.3 4 12 4s8.5 3.36 8.5 7.5z" />
    <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" stroke={a} strokeWidth={DOT} />
  </>
));

/** Lịch hẹn */
export const IconAppointment = createIcon('IconAppointment', (a) => (
  <>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
    <path d="M8 3v4M16 3v4M3.5 9.75h17" />
    <path d="M9 15.1l2 2 4-4" stroke={a} />
  </>
));

/** Thông báo */
export const IconNotification = createIcon('IconNotification', (a) => (
  <>
    <path d="M15.5 4.1A6 6 0 0 0 6 9.25v6L4.5 17.5h15L18 15.25V11" />
    <path d="M10 20.75h4" />
    <circle cx="18.25" cy="5.75" r="2.4" stroke="none" fill={a} />
  </>
));

/** Hồ sơ của tôi */
export const IconProfile = createIcon('IconProfile', (a) => (
  <>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <circle cx="9" cy="10.5" r="2" />
    <path d="M5.75 16.25a3.25 3.25 0 0 1 6.5 0" />
    <path d="M15 10h3.25M15 13.5h2.25" stroke={a} />
  </>
));

/** Dự án đã làm */
export const IconPortfolio = createIcon('IconPortfolio', (a) => (
  <>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <path d="M21 15l-3.6-3.6a1.5 1.5 0 0 0-2.1 0L6.5 20" />
    <circle cx="8.75" cy="9.25" r="1.6" stroke="none" fill={a} />
  </>
));

/** CV đã tải lên */
export const IconCv = createIcon('IconCv', (a) => (
  <>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <circle cx="12" cy="12" r="1.85" stroke={a} />
    <path d="M8.75 17.75a3.4 3.4 0 0 1 6.5 0" stroke={a} />
  </>
));

/** Đánh giá */
export const IconReview = createIcon('IconReview', () => (
  <>
    <path
      d="M12 3.5l2.6 5.28 5.82.85-4.21 4.1 1 5.8L12 16.8l-5.2 2.73 1-5.8-4.22-4.1 5.82-.85z"
      stroke="#D97706"
      fill="#F59E0B"
    />
  </>
));

/** Báo cáo */
export const IconReport = createIcon('IconReport', (a) => (
  <>
    <path d="M5 21V3.75" />
    <path d="M5 4.5h12.25l-2.5 4 2.5 4H5" stroke={a} />
  </>
));

/** Bảo mật */
export const IconSecurity = createIcon('IconSecurity', (a) => (
  <>
    <path d="M12 3l7.5 2.9v5.6c0 4.4-3.15 8.1-7.5 9.5-4.35-1.4-7.5-5.1-7.5-9.5V5.9z" />
    <path d="M9 12l2.1 2.1L15.25 10" stroke={a} />
  </>
));

/** Cài đặt */
export const IconSettings = createIcon('IconSettings', (a) => (
  <>
    <path d="M4 7h8.5M17.5 7H20M4 17h2.5M11.5 17H20" />
    <circle cx="15" cy="7" r="2.25" />
    <circle cx="9" cy="17" r="2.25" stroke={a} />
  </>
));

/** Bên thuê */
export const IconCompany = createIcon('IconCompany', (a) => (
  <>
    <path d="M4.5 20.5V5A1.5 1.5 0 0 1 6 3.5h8A1.5 1.5 0 0 1 15.5 5v15.5" />
    <path d="M15.5 10H18a1.5 1.5 0 0 1 1.5 1.5v9M3 20.5h18" />
    <path d="M8 7.5h.01M12 7.5h.01M8 11h.01M12 11h.01" strokeWidth={DOT} />
    <path d="M8.5 20.5v-4h3v4" stroke={a} />
  </>
));

/** Tìm kiếm */
export const IconSearch = createIcon('IconSearch', (a) => (
  <>
    <circle cx="11" cy="11" r="7.25" />
    <path d="M16.5 16.5 21 21" stroke={a} />
  </>
));

/** Thêm ảnh */
export const IconAddImage = createIcon('IconAddImage', (a) => (
  <>
    <path d="M20.5 12v6.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2H12" />
    <path d="M20.5 15.5l-3.1-3.1a1.5 1.5 0 0 0-2.1 0L6.5 20.5" />
    <path d="M18 3v6M15 6h6" stroke={a} />
  </>
));

export const wnIcons = {
  location: IconLocation,
  briefcase: IconBriefcase,
  'calendar-posted': IconCalendarPosted,
  eye: IconEye,
  remote: IconRemote,
  level: IconLevel,
  'calendar-deadline': IconCalendarDeadline,
  duration: IconDuration,
  applicants: IconApplicants,
  budget: IconBudget,
  wallet: IconWallet,
  progress: IconProgress,
  deadline: IconDeadline,
  dashboard: IconDashboard,
  category: IconCategory,
  applications: IconApplications,
  saved: IconSaved,
  projects: IconProjects,
  messages: IconMessages,
  appointment: IconAppointment,
  notification: IconNotification,
  profile: IconProfile,
  portfolio: IconPortfolio,
  cv: IconCv,
  review: IconReview,
  report: IconReport,
  security: IconSecurity,
  settings: IconSettings,
  company: IconCompany,
  search: IconSearch,
  'add-image': IconAddImage,
} as const;

export type WnIconName = keyof typeof wnIcons;

export function WnIcon({ name, ...props }: WnIconProps & { name: WnIconName }) {
  const Icon = wnIcons[name];
  return <Icon {...props} />;
}
