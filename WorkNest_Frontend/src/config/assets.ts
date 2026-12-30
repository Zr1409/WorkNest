/**
 * Ảnh minh họa dùng chung. Nguồn và giấy phép: public/assets/worknest/SOURCES.md.
 * Ảnh stock chỉ minh họa ngành nghề hoặc khu vực, không gán cho công ty hay người dùng thật.
 */
const ROOT = '/assets/worknest';

export const PHOTOS = {
    code: { path: 'fields/code', width: 960, height: 1200, position: '48% 46%' },
    laptop: { path: 'fields/laptop', width: 960, height: 640, position: '50% 95%' },
    computer: { path: 'fields/computer', width: 960, height: 1280, position: '57% 54%' },
    studio: { path: 'fields/studio', width: 960, height: 1440, position: '50% 30%' },
    bride: { path: 'fields/bride', width: 960, height: 1440, position: '36% 30%' },
    flowers: { path: 'fields/flowers', width: 960, height: 641, position: '38% 50%' },
    controller: { path: 'fields/controller', width: 960, height: 641, position: '50% 85%' },
    timeline: { path: 'fields/timeline', width: 960, height: 1200, position: '50% 38%' },
    audio: { path: 'fields/audio', width: 960, height: 640, position: '50% 47%' },
    palette: { path: 'fields/palette', width: 960, height: 960, position: '50% 74%' },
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

/** Ưu tiên công việc cụ thể trước nhóm ngành. Ví dụ, chỉnh ảnh cưới có thể nằm trong nhóm video. */
const ROLE_RULES: Array<[RegExp, PhotoName]> = [
    [/nhạc|âm thanh|music|audio|podcast/i, 'audio'],
    [/video|phim|quay dựng|cinema/i, 'video'],
    [/ảnh cưới|đám cưới|wedding|bridal/i, 'bride'],
    [/photograph|nhiếp ảnh|chụp ảnh|chỉnh sửa ảnh|retouch/i, 'photography'],
    [/\b(game|gaming|unity)\b|trò chơi/i, 'controller'],
    [/phân tích nghiệp vụ|quản lý dự án|product manager|project management|business (analyst|consulting)/i, 'management'],
    [/tuyển dụng|nhân sự|recruit|\bhr\b/i, 'employer'],
    [/\bseo\b/i, 'seo'],
    [/marketing|quảng cáo|social media/i, 'marketing'],
    [/biên dịch|phiên dịch|dịch thuật|dịch sách|translat|interpreter/i, 'language'],
    [/writer|editor|content|viết|biên tập sách/i, 'writing'],
    [/financial|fintech|thanh toán|payment|kế toán/i, 'finance'],
    [/data|analytics|dữ liệu|phân tích/i, 'data'],
    [/backend|front[- ]?end|devops|bảo mật|cybersecurity|lập trình/i, 'development'],
    [/\b(ui|ux|mobile|android|ios|flutter)\b|giao diện|wireframe|di động/i, 'mobile'],
    [/thiết kế|đồ họa|design|illustrat|logo/i, 'design'],
    [/developer|engineer|software|phần mềm|saas|hệ thống|product development|system admin|cntt|chatbot/i, 'development'],
    [/travel|du lịch|đặt phòng/i, 'guideScope'],
    [/e-?commerce|retail|thương mại điện tử/i, 'jobs'],
    [/giảng dạy|tutor|teacher|giáo dục/i, 'guideApply'],
    [/consulting|tư vấn|điều hành|manager/i, 'management'],
];

// Ảnh chính, ảnh cận cảnh và ảnh bổ sung cho bìa doanh nghiệp.
type WorkPhotos = readonly [PhotoName, PhotoName, PhotoName];
const FIELD_PHOTOS: Partial<Record<PhotoName, WorkPhotos>> = {
    development: ['code', 'guideApply', 'laptop'],
    design: ['design', 'palette', 'mobile'],
    marketing: ['marketing', 'seo', 'about'],
    seo: ['seo', 'writing', 'marketing'],
    writing: ['writing', 'language', 'candidate'],
    language: ['language', 'guideApply', 'writing'],
    video: ['timeline', 'video', 'audio'],
    photography: ['studio', 'photography', 'palette'],
    bride: ['bride', 'studio', 'flowers'],
    mobile: ['mobile', 'computer', 'code'],
    controller: ['controller', 'code', 'computer'],
    audio: ['audio', 'timeline', 'writing'],
    data: ['data', 'code', 'management'],
    finance: ['finance', 'guideApply', 'data'],
    management: ['management', 'guideApply', 'companies'],
    employer: ['employer', 'guideApply', 'companies'],
    customerCare: ['support', 'office', 'companies'],
    guideScope: ['guideScope', 'guideFeedback', 'jobs'],
    guideApply: ['guideApply', 'language', 'candidate'],
    companies: ['companies', 'office', 'together'],
    jobs: ['jobs', 'writing', 'seo'],
};

export function workPhotos(title?: string, category?: string, fallback: PhotoName = 'jobs'): WorkPhotos {
    const field = ROLE_RULES.find(([rule]) => title && rule.test(title))?.[1]
        ?? photoForCategory(category ?? title)
        ?? fallback;
    return FIELD_PHOTOS[field] ?? [field, 'guideApply', 'companies'];
}
