import config from '@/config';

/**
 * Hỏi dịch vụ nhận diện khuôn mặt (Flask) xem email đã đăng ký khuôn mặt chưa.
 * - true / false: trạng thái đăng ký.
 * - null: không kết nối được dịch vụ (chưa chạy, lỗi mạng, quá thời gian, lỗi 5xx) → nơi gọi bỏ qua bước khuôn mặt.
 * Phản hồi sai định dạng hoặc lỗi 4xx vẫn ném lỗi để hiển thị như trước.
 * Bước khuôn mặt chỉ là xác thực thêm ở giao diện; backend không phụ thuộc vào nó.
 */
export async function checkFaceRegistered(email: string, signal?: AbortSignal): Promise<boolean | null> {
  const query = new URLSearchParams({ userId: email });
  let res: Response;
  try {
    res = await fetch(`${config.current.PY_URL}/api/check-face-registered?${query}`, {
      signal,
      headers: { Accept: 'application/json', 'ngrok-skip-browser-warning': 'true' },
    });
  } catch {
    return null;
  }
  if (res.status >= 500) return null;
  if (!res.ok) throw new Error(`check-face-registered ${res.status}`);
  const data = await res.json();
  if (typeof data?.registered !== 'boolean') throw new TypeError('check-face-registered: invalid response');
  return data.registered;
}
