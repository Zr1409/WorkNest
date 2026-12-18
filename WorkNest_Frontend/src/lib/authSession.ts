/**
 * Phiên đăng nhập phía trình duyệt.
 *
 * - accessToken (1 giờ) gửi kèm mọi request ở header Authorization.
 * - refreshToken (7 ngày) dùng để xin accessToken mới khi backend trả 401.
 * - Nhiều request cùng gặp 401 chỉ gọi refresh MỘT lần (dùng chung promise).
 */
import axios from 'axios';
import config from '@/config';
import { rememberReturnTo } from '@/lib/returnTo';

const ACCESS_KEY = 'authToken';
const REFRESH_KEY = 'refreshToken';
const SESSION_KEYS = [ACCESS_KEY, REFRESH_KEY, 'userInfo', 'adminRole'];

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getAccessToken(): string | null {
  return read(ACCESS_KEY);
}

export function saveTokens(accessToken?: string | null, refreshToken?: string | null): void {
  try {
    if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  } catch {
    /* localStorage bị chặn: phiên chỉ tồn tại trong bộ nhớ của trang */
  }
}

/** Xóa thông tin đăng nhập nhưng giữ cài đặt khác (ngôn ngữ, giao diện...). */
export function clearSession(): void {
  try {
    SESSION_KEYS.forEach((k) => localStorage.removeItem(k));
  } catch {
    /* bỏ qua */
  }
}

/**
 * Báo backend thu hồi token khi người dùng chủ động đăng xuất (POST /v1/auth/logout).
 * Không chờ, không báo lỗi: mất mạng hay token đã hết hạn thì phiên cục bộ vẫn được xóa như cũ.
 * Dùng axios trần để không kích hoạt refresh/thông báo của interceptor chung.
 */
export function revokeSession(): void {
  const token = read(ACCESS_KEY);
  if (!token) return;
  axios
    .post(`${config.current.API_URL}/v1/auth/logout`, null, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: config.current.TIMEOUT,
    })
    .catch(() => undefined);
}

let refreshing: Promise<string | null> | null = null;

/** Xin accessToken mới. Trả null nếu không có refreshToken hoặc refresh thất bại. */
export function refreshAccessToken(): Promise<string | null> {
  const refreshToken = read(REFRESH_KEY);
  if (!refreshToken) return Promise.resolve(null);
  if (!refreshing) {
    refreshing = axios
      .post(`${config.current.API_URL}/v1/auth/refresh-token`, null, {
        params: { refreshToken },
        timeout: config.current.TIMEOUT,
      })
      .then((res) => {
        const token: string | undefined = res.data?.data?.accessToken;
        if (!token) return null;
        saveTokens(token);
        return token;
      })
      .catch(() => null)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

/** Hết phiên: xóa thông tin đăng nhập và về trang đăng nhập (giữ trang hiện tại để quay lại). */
export function endSession(): void {
  clearSession();
  if (!window.location.pathname.startsWith('/login')) {
    rememberReturnTo();
    window.location.href = '/login?expired=1';
  }
}
