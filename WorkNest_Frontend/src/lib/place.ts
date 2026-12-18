/**
 * So tên địa danh, bỏ qua cấp hành chính ở đầu: "Hồ Chí Minh" = "Thành phố Hồ Chí Minh",
 * "Bình Thạnh" = "Phường Bình Thạnh". API địa chỉ trả tên đầy đủ, dữ liệu đã lưu thì không.
 */
const PREFIX = /^(thành phố|tỉnh|phường|xã|đặc khu|thị trấn|tp\.?)\s+/i;

function core(name?: string | null): string {
  return (name ?? '').normalize('NFC').trim().replace(PREFIX, '').toLowerCase();
}

export function samePlace(a?: string | null, b?: string | null): boolean {
  const left = core(a);
  return left !== '' && left === core(b);
}

/** Ưu tiên khớp nguyên văn, để "Xã X" không bị nhận nhầm thành "Phường X" cùng tên. */
export function findPlace<T extends { name: string }>(list: T[], saved?: string | null): T | undefined {
  if (!saved) return undefined;
  return list.find((item) => item.name === saved) ?? list.find((item) => samePlace(item.name, saved));
}
