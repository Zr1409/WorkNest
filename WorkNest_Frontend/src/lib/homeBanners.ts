export interface HomeBanner {
  id: number;
  title: string;
  image: string;
  logo?: { src: string; name: string };
}

function imagePath(value: unknown) {
  const path = typeof value === 'string' ? value.trim() : '';
  return /^(https?:\/\/[^/\s]+\/|\/(?!\/))\S+/i.test(path) ? path : '';
}

// Admin chọn ngày theo giờ Việt Nam. Spring gửi LocalDateTime không có múi giờ.
function scheduleTime(value: unknown, end: boolean) {
  if (typeof value !== 'string') return NaN;
  const match = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?))?$/.exec(value);
  if (!match) return NaN;
  const [, date, time = '00:00:00'] = match;
  // Form ngày lưu 00:00 cho cả hai mốc. Cho chạy đến hết ngày kết thúc đã chọn.
  const clock = end && /^00:00(?::00(?:\.0+)?)?$/.test(time) ? '23:59:59.999' : time;
  return Date.parse(date + 'T' + clock + '+07:00');
}

export function activeHomeBanners(data: unknown, now = Date.now()): HomeBanner[] {
  if (!Array.isArray(data)) return [];
  const banners: HomeBanner[] = [];
  for (const row of data) {
    if (row?.status !== true || !Number.isSafeInteger(row.id)) continue;
    if (!(scheduleTime(row.startTime, false) <= now && now <= scheduleTime(row.endTime, true))) continue;
    const image = imagePath(row.image);
    if (!image) continue;
    const banner: HomeBanner = { id: row.id, title: row.title || row.vendor || '', image };
    const logo = imagePath(row.logo);
    if (logo) banner.logo = { src: logo, name: row.vendor || banner.title };
    banners.push(banner);
  }
  return banners;
}

// Hai banner có thể dùng chung ảnh nền hoặc chung một logo. Lọc trùng từng loại riêng.
export function visibleBannerMedia(banners: HomeBanner[], ready: ReadonlySet<string>) {
  const images = new Map<string, HomeBanner>();
  const logos = new Map<string, NonNullable<HomeBanner['logo']>>();
  for (const banner of banners) {
    if (!ready.has(banner.image)) continue;
    if (!images.has(banner.image)) images.set(banner.image, banner);
    const { logo } = banner;
    if (logo && ready.has(logo.src) && !logos.has(logo.src)) logos.set(logo.src, logo);
  }
  return { images: [...images.values()], logos: [...logos.values()] };
}
