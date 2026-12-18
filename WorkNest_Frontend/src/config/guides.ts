import type { PhotoName } from '@/config/assets';
import type { TranslationType } from '@/locales/types';

type Key = keyof TranslationType;

export type GuideAudience = 'freelancer' | 'client' | 'all';

export const AUDIENCE_LABEL: Record<GuideAudience, Key> = {
    freelancer: 'blog.forFreelancer',
    client: 'blog.forClient',
    all: 'blog.forAll',
};

export interface Guide {
    slug: string;
    photo: PhotoName;
    /** Bài viết chủ yếu cho ai, dùng cho bộ lọc ở trang Cẩm nang. */
    audience: GuideAudience;
    title: Key;
    lead: Key;
    sections: Array<{ heading: Key; body: Key }>;
}

/**
 * Cẩm nang do WorkNest biên soạn, nằm trong mã nguồn vì chưa có CMS.
 * Không có tác giả, ngày đăng hay lượt xem, vì những dữ liệu đó chưa tồn tại.
 */
export const GUIDES: Guide[] = [
    {
        slug: 'gui-ho-so-ung-tuyen',
        photo: 'guideApply',
        audience: 'freelancer',
        title: 'guide.apply.title',
        lead: 'guide.apply.lead',
        sections: [
            { heading: 'guide.apply.h1', body: 'guide.apply.p1' },
            { heading: 'guide.apply.h2', body: 'guide.apply.p2' },
            { heading: 'guide.apply.h3', body: 'guide.apply.p3' },
        ],
    },
    {
        slug: 'mo-ta-du-an',
        photo: 'guideScope',
        audience: 'client',
        title: 'guide.scope.title',
        lead: 'guide.scope.lead',
        sections: [
            { heading: 'guide.scope.h1', body: 'guide.scope.p1' },
            { heading: 'guide.scope.h2', body: 'guide.scope.p2' },
            { heading: 'guide.scope.h3', body: 'guide.scope.p3' },
        ],
    },
    {
        slug: 'nghiem-thu-theo-moc',
        photo: 'guideFeedback',
        audience: 'all',
        title: 'guide.review.title',
        lead: 'guide.review.lead',
        sections: [
            { heading: 'guide.review.h1', body: 'guide.review.p1' },
            { heading: 'guide.review.h2', body: 'guide.review.p2' },
            { heading: 'guide.review.h3', body: 'guide.review.p3' },
        ],
    },
];

/** Số phút đọc ước tính từ độ dài chữ đã dịch (khoảng 200 từ/phút, tối thiểu 1). */
export function readMinutes(guide: Guide, t: (key: Key) => string): number {
    const text = [guide.lead, ...guide.sections.flatMap((s) => [s.heading, s.body])].map((k) => t(k)).join(' ');
    const words = text.trim().split(/\s+/).length;
    // Tiếng Nhật/Trung không tách từ bằng dấu cách: tính theo ký tự (~500 ký tự/phút).
    const perMinute = words < text.length / 20 ? text.length / 500 : words / 200;
    return Math.max(1, Math.round(perMinute));
}
