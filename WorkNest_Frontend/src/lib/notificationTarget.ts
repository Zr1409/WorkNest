/*
 * Đích của một thông báo. Dữ liệu cũ có những đường dẫn chưa từng là trang của WorkNest;
 * đưa chúng về đúng khu vực thay vì trang 404. Chỉ nhận đường dẫn nội bộ.
 */
export function notificationTarget(url?: string | null): string | null {
  if (!url || url.trim() !== url || /[\r\n\t]/.test(url) || /^[a-z][\w+.-]*:|^\/\/|\\/i.test(url)) return null;
  const path = `/${url.replace(/^\/+/, '')}`;

  let user: { role?: string; clientId?: number; freelancerId?: number } = {};
  try {
    user = JSON.parse(localStorage.getItem('userInfo') || '{}') ?? {};
  } catch {
    user = {};
  }
  const isClient = user.role === 'CLIENT';

  switch (path) {
    case '/jobs/details':
      return isClient ? '/client/posted-jobs' : '/applications';
    case '/jobs/matching':
      return '/jobs';
    case '/interview/details':
    case '/interview/schedule':
      return isClient ? '/client/appointment' : '/freelancer/appointment';
    case '/freelancer/appointment':
      return isClient ? '/client/appointment' : path;
    case '/packages':
      return isClient ? '/client/orders' : '/pricing';
    case '/payments':
      return '/wallet';
    case '/reviews':
      if (isClient) return user.clientId ? `/companies/${user.clientId}` : '/client/dashboard';
      return user.freelancerId ? `/freelancers/${user.freelancerId}?is_review=true` : '/freelancer/dashboard';
    case '/support':
    case '/policy':
      return '/help';
    default:
      return path;
  }
}
