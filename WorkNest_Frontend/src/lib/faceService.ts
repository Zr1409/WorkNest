// Render Free có thể cần khoảng một phút để đánh thức dịch vụ sau thời gian nhàn rỗi.
export const FACE_LOOKUP_TIMEOUT_MS = 75_000;

/** Chỉ cho đăng ký mới khi dịch vụ xác nhận rõ tài khoản chưa có mẫu. */
export async function checkFaceRegistered(origin: string, email: string, signal: AbortSignal): Promise<boolean> {
  const query = new URLSearchParams({ userId: email });
  const lookup = () => fetch(`${origin}/api/check-face-registered?${query}`, {
    signal,
    headers: { Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' },
  });
  let res = await lookup();
  // Chỉ thử lại một lần với lỗi gateway khi khởi động. Hai lần dùng chung hạn chờ.
  if ((res.status === 502 || res.status === 504) && !signal.aborted) {
    res = await lookup();
  }
  if (!res.ok) throw new Error(`check-face-registered ${res.status}`);
  const data = await res.json();
  if (data?.success !== true || typeof data.registered !== 'boolean') {
    throw new TypeError('check-face-registered: invalid response');
  }
  return data.registered;
}
