import { Helmet } from 'react-helmet-async';
import { useLocation } from 'react-router-dom';

interface SEOProps {
    title: string;
    description: string;
    keywords?: string;
    ogImage?: string;
    ogType?: string;
    /** Đường dẫn chính thức (vd. "/jobs/12"). Mặc định: đường dẫn hiện tại, bỏ query. */
    canonicalUrl?: string;
    /** Trang không nên xuất hiện trên công cụ tìm kiếm (đăng nhập, trang cá nhân…). */
    noindex?: boolean;
    jsonLd?: unknown;
}

export const SITE_URL = "https://worknest.io.vn";

const SEO = ({
    title,
    description,
    keywords = "WorkNest, việc làm IT, tuyển dụng lập trình viên, freelancer Việt Nam",
    ogImage = `${SITE_URL}/thumbnail.png`,
    ogType = "website",
    canonicalUrl,
    noindex = false,
    jsonLd = null
}: SEOProps) => {
    const { pathname } = useLocation();
    // Mỗi trang một canonical riêng. Trước đây mọi trang đều trỏ về trang chủ (index.html gắn cứng),
    // khiến công cụ tìm kiếm coi các trang con là bản sao của trang chủ.
    const path = canonicalUrl || pathname;
    const fullUrl = `${SITE_URL}${path === "/" ? "/" : path.replace(/\/+$/, "")}`;
    const desc = description.length > 160 ? `${description.slice(0, 157).trimEnd()}…` : description;

    return (
        <Helmet defer={false}>
            <title>{title}</title>
            <meta name="description" content={desc} />
            <meta name="keywords" content={keywords} />
            {noindex && <meta name="robots" content="noindex, follow" />}

            {/* Open Graph / Facebook */}
            <meta property="og:type" content={ogType} />
            <meta property="og:url" content={fullUrl} />
            <meta property="og:title" content={title} />
            <meta property="og:description" content={desc} />
            <meta property="og:image" content={ogImage} />
            <meta property="og:site_name" content="WorkNest" />

            {/* Twitter */}
            <meta name="twitter:card" content="summary_large_image" />
            <meta name="twitter:url" content={fullUrl} />
            <meta name="twitter:title" content={title} />
            <meta name="twitter:description" content={desc} />
            <meta name="twitter:image" content={ogImage} />

            {/* Canonical. Không khai báo hreflang: 5 ngôn ngữ dùng chung một URL (đổi bằng nút chọn ngôn ngữ),
                nên hreflang trỏ cùng URL không có ý nghĩa với công cụ tìm kiếm. */}
            {!noindex && <link rel="canonical" href={fullUrl} />}

            {/* JSON-LD structured data */}
            {jsonLd !== undefined && jsonLd !== null && (
                <script type="application/ld+json">
                    {JSON.stringify(jsonLd)}
                </script>
            )}
        </Helmet>
    );
};

export default SEO;
