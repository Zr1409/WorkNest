/** Chỉ cho đăng ký mới khi dịch vụ xác nhận rõ tài khoản chưa có mẫu. */
export async function checkFaceRegistered(origin: string, email: string, signal: AbortSignal): Promise<boolean> {
  const query = new URLSearchParams({ userId: email });
  const res = await fetch(`${origin}/api/check-face-registered?${query}`, {
    signal,
    headers: { Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' },
  });
  if (!res.ok) throw new Error(`check-face-registered ${res.status}`);
  const data = await res.json();
  if (data?.success !== true || typeof data.registered !== 'boolean') {
    throw new TypeError('check-face-registered: invalid response');
  }
  return data.registered;
}
