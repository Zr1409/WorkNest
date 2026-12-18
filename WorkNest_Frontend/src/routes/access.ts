import { matchPath } from 'react-router-dom';

export type Role = 'ADMIN' | 'CLIENT' | 'FREELANCER';

const ANY: Role[] = ['ADMIN', 'CLIENT', 'FREELANCER'];

/*
 * Trang nào cần đăng nhập. Đây là trải nghiệm, không phải bảo mật:
 * API vẫn tự kiểm tra vai trò và quyền sở hữu.
 */
const RULES: Array<[path: string, roles: Role[]]> = [
  ['/freelancer/dashboard', ['FREELANCER']],
  ['/freelancer/appointment', ['FREELANCER']],
  ['/freelancer/applied-jobs', ['FREELANCER']],
  ['/client/applied-jobs', ['FREELANCER']], // đường dẫn cũ của trang đơn ứng tuyển
  ['/applications', ['FREELANCER']],
  ['/jobs/saved', ['FREELANCER']],
  ['/saved-jobs', ['FREELANCER']],
  ['/settingsfreelancer', ['FREELANCER']],
  ['/reports-freelancer', ['FREELANCER']],
  ['/client/dashboard', ['CLIENT']],
  ['/client/post-job', ['CLIENT']],
  ['/client/profile', ['CLIENT']],
  ['/client/posted-jobs', ['CLIENT']],
  ['/client/appointment', ['CLIENT']],
  ['/client/orders', ['CLIENT']],
  ['/client/jobs/:id', ['CLIENT']],
  ['/client/applicants/:id', ['CLIENT']],
  ['/appointment/:id', ['CLIENT']],
  ['/reports-job/:id', ['CLIENT']],
  ['/projects', ANY],
  ['/projects/:id', ANY],
  ['/messaging', ANY],
  ['/notifications', ANY],
  ['/wallet', ['CLIENT', 'FREELANCER']],
  ['/reviews', ['CLIENT', 'FREELANCER']],
];

export function rolesFor(pathname: string): Role[] | undefined {
  return RULES.find(([path]) => matchPath(path, pathname))?.[1];
}

/*
 * Danh bạ theo vai trò: bên thuê không xem danh sách nhà tuyển dụng, freelancer không xem
 * danh sách freelancer. Khách xem được cả hai. Trang chi tiết vẫn mở được từ tin, dự án, tin nhắn.
 */
export function directoriesFor(role: string | null): { employers: boolean; freelancers: boolean } {
  return { employers: role !== 'CLIENT', freelancers: role !== 'FREELANCER' };
}

/** Trang danh bạ không dành cho vai trò này thì chuyển sang danh bạ phù hợp. */
export function directoryRedirect(pathname: string, role: string | null): string | undefined {
  const show = directoriesFor(role);
  if (!show.freelancers && matchPath('/freelancers', pathname)) return '/jobs';
  const employerList = ['/companies', '/companies/brands', '/companies/brands/:slug', '/clients'];
  if (!show.employers && employerList.some((path) => matchPath(path, pathname))) return '/freelancers';
  return undefined;
}
