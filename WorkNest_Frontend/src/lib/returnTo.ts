/*
 * Nhớ trang việc làm hoặc trang làm việc đang mở khi bị chuyển sang đăng nhập, để đưa họ quay lại sau khi
 * đăng nhập XONG (gồm cả 2FA và bước khuôn mặt). Không thay đổi hay rút ngắn bước xác thực nào.
 */
const KEY = 'worknest.returnTo';
const TTL_MS = 30 * 60 * 1000;
// Chỉ nhận đường dẫn nội bộ của khu việc làm, không cho chuyển hướng ra ngoài
const ALLOWED =
  /^\/(?:$|\?|jobs(?:$|\?|\/(?:\d+|saved)(?:$|\?))|(?:applications|saved-jobs|community|projects|notifications|wallet|messaging|settingsfreelancer|reports-freelancer|pricing)(?:$|\?)|(?:freelancer|client)\/(?:dashboard|appointment|post-job|posted-jobs|profile|orders|applied-jobs)(?:$|\?)|(?:companies|projects|appointment|reports-job|client\/applicants|client\/jobs)\/\d+(?:$|\?))/;

export function rememberReturnTo(path: string = window.location.pathname + window.location.search): void {
  if (!ALLOWED.test(path)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, at: Date.now() }));
  } catch {
    /* bộ nhớ bị chặn: đăng nhập xong về trang chủ như cũ */
  }
}

export function takeReturnTo(fallback = '/'): string {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return fallback;
    sessionStorage.removeItem(KEY);
    const { path, at } = JSON.parse(raw) as { path: string; at: number };
    return Date.now() - at < TTL_MS && ALLOWED.test(path) ? path : fallback;
  } catch {
    return fallback;
  }
}
