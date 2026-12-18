/**
 * Log chẩn đoán cho chat / gọi video. Mặc định im lặng (kể cả khi dev) để console sạch;
 * bật khi cần bằng: localStorage.setItem('debug', 'chat') rồi tải lại trang.
 */
let enabled = false;
try {
  enabled = localStorage.getItem('debug') === 'chat';
} catch {
  /* localStorage bị chặn */
}

export function debugLog(...args: unknown[]): void {
  if (enabled) console.debug(...args);
}
