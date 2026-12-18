package com.backend.config.i18n;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestAttributes;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.Locale;
import java.util.Set;

/**
 * Ngôn ngữ dữ liệu của request hiện tại, lấy từ header {@code X-Lang} do frontend gửi
 * (vi, en, ko, ja, zhcn). Không dùng Accept-Language vì trình duyệt tự gửi theo cài đặt máy,
 * có thể khác ngôn ngữ người dùng chọn trên web. Mặc định: vi (dữ liệu gốc).
 */
public final class RequestLanguage {

    public static final String HEADER = "X-Lang";
    public static final String DEFAULT = "vi";
    public static final Set<String> SUPPORTED = Set.of("vi", "en", "ko", "ja", "zhcn");

    private RequestLanguage() {
    }

    public static String current() {
        RequestAttributes attrs = RequestContextHolder.getRequestAttributes();
        if (!(attrs instanceof ServletRequestAttributes sra)) return DEFAULT;
        HttpServletRequest req = sra.getRequest();
        return normalize(req.getHeader(HEADER));
    }

    /** Chuẩn hóa: "en-US" -> en, "zh-CN"/"zh" -> zhcn; giá trị lạ -> vi. */
    public static String normalize(String raw) {
        if (raw == null || raw.isBlank()) return DEFAULT;
        String v = raw.trim().toLowerCase(Locale.ROOT).replace('_', '-');
        if (v.startsWith("zh")) return "zhcn";
        String base = v.contains("-") ? v.substring(0, v.indexOf('-')) : v;
        return SUPPORTED.contains(base) ? base : DEFAULT;
    }
}
