/**
 * Ảnh minh họa dùng chung. Nguồn và giấy phép: public/assets/worknest/SOURCES.md.
 * Ảnh stock chỉ minh họa ngành nghề hoặc khu vực, không gán cho công ty hay người dùng thật.
 */
const ROOT = '/assets/worknest';

export const PHOTOS = {
    hero: { path: 'homepage/hero/freelancer-at-studio', width: 960, height: 640, position: '55% 40%', hd: true },
    development: { path: 'jobs/categories/development', width: 960, height: 641, position: '55% 40%' },
    design: { path: 'jobs/categories/design', width: 960, height: 742, position: '50% 55%' },
    marketing: { path: 'jobs/categories/marketing', width: 960, height: 636, position: '40% 50%' },
    writing: { path: 'jobs/categories/writing', width: 960, height: 640, position: '55% 65%' },
    video: { path: 'jobs/categories/video', width: 960, height: 640, position: '45% 40%' },
    mobile: { path: 'jobs/categories/mobile', width: 960, height: 720, position: '50% 50%' },
    data: { path: 'jobs/categories/data', width: 960, height: 640, position: '70% 35%' },
    language: { path: 'jobs/categories/language', width: 960, height: 640, position: '50% 50%' },
    finance: { path: 'jobs/categories/finance', width: 960, height: 638, position: '45% 55%' },
    management: { path: 'jobs/categories/management', width: 960, height: 640, position: '40% 45%' },
    photography: { path: 'jobs/categories/photography', width: 960, height: 640, position: '60% 50%' },
    jobs: { path: 'jobs/banners/job-search', width: 960, height: 640, position: '50% 50%', hd: true },
    companies: { path: 'companies/banners/meeting-room', width: 960, height: 640, position: '50% 45%', hd: true },
    freelancers: { path: 'freelancers/banners/remote-pair', width: 960, height: 640, position: '55% 40%', hd: true },
    employer: { path: 'employers/banners/interview', width: 960, height: 640, position: '50% 40%', hd: true },
    candidate: { path: 'candidates/banners/desk', width: 960, height: 640, position: '60% 50%', hd: true },
    about: { path: 'about/photos/working-together', width: 960, height: 640, position: '50% 40%', hd: true },
    support: { path: 'support/photos/headset', width: 960, height: 640, position: '45% 40%', hd: true },
    seo: { path: 'jobs/categories/seo-content', width: 960, height: 640, position: '50% 45%' },
    customerCare: { path: 'jobs/categories/customer-care', width: 960, height: 640, position: '60% 30%' },
    office: { path: 'jobs/categories/office-admin', width: 960, height: 640, position: '50% 55%' },
    guideApply: { path: 'blog/covers/application', width: 960, height: 640, position: '50% 50%' },
    guideScope: { path: 'blog/covers/project-scope', width: 960, height: 640, position: '50% 45%' },
    guideFeedback: { path: 'blog/covers/feedback', width: 960, height: 640, position: '50% 50%' },
    together: { path: 'homepage/banners/get-started', width: 960, height: 640, position: '50% 45%', hd: true },
} as const;

export type PhotoName = keyof typeof PHOTOS;

type PhotoEntry = { path: string; width: number; height: number; position: string; hd?: boolean };

export function photoSources(name: PhotoName) {
    const { path, width, height, position, hd } = PHOTOS[name] as PhotoEntry;
    // Ảnh banner phủ toàn chiều ngang có thêm bản 1920px (hd) để không mờ trên màn hình lớn
    const large = hd ? `, ${ROOT}/${path}-1920.webp 1920w` : '';
    return {
        src: `${ROOT}/${path}-960.webp`,
        srcSet: `${ROOT}/${path}-480.webp 480w, ${ROOT}/${path}-960.webp 960w${large}`,
        width,
        height,
        position,
    };
}

/** Theo tên lĩnh vực bản tiếng Việt, vì API dịch tên theo ngôn ngữ đang chọn. Không khớp thì không gán ảnh. */
const CATEGORY_RULES: Array<[RegExp, PhotoName]> = [
    [/seo|phát triển nội dung/i, 'seo'],
    [/khách hàng|hỗ trợ/i, 'customerCare'],
    [/nhập liệu|hành chính/i, 'office'],
    [/lập trình|phần mềm/i, 'development'],
    [/di động|mobile/i, 'mobile'],
    [/dữ liệu|phân tích/i, 'data'],
    [/nhiếp ảnh/i, 'photography'],
    [/thiết kế|đồ họa/i, 'design'],
    [/viết|content/i, 'writing'],
    [/dịch thuật|ngôn ngữ|ngoại ngữ/i, 'language'],
    [/marketing|quảng cáo/i, 'marketing'],
    [/tài chính|tư vấn|kế toán/i, 'finance'],
    [/quản lý|điều hành/i, 'management'],
    [/video|phim/i, 'video'],
];

export function photoForCategory(vietnameseTitle?: string): PhotoName | undefined {
    return vietnameseTitle ? CATEGORY_RULES.find(([rule]) => rule.test(vietnameseTitle))?.[1] : undefined;
}

/** Chức danh trong hồ sơ là chữ tự do, thường bằng tiếng Anh. Không khớp thì không gán ảnh. */
const ROLE_RULES: Array<[RegExp, PhotoName]> = [
    [/\bmobile\b|android|\bios\b|flutter/i, 'mobile'],
    [/developer|engineer|devops|lập trình/i, 'development'],
    [/designer|ui\/ux|thiết kế/i, 'design'],
    [/photograph|nhiếp ảnh/i, 'photography'],
    [/video/i, 'video'],
    [/translat|dịch/i, 'language'],
    [/writer|editor|content|viết/i, 'writing'],
    [/\bseo\b/i, 'seo'],
    [/market/i, 'marketing'],
    [/data|analyst|phân tích/i, 'data'],
    [/manager|quản lý/i, 'management'],
    [/recruit|\bhr\b|tuyển dụng/i, 'employer'],
];

export function photoForRole(title?: string): PhotoName | undefined {
    return title ? ROLE_RULES.find(([rule]) => rule.test(title))?.[1] : undefined;
}
