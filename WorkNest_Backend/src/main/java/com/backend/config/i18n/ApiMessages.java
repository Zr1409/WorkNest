package com.backend.config.i18n;

import org.springframework.context.support.ResourceBundleMessageSource;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Dịch thông điệp lỗi API theo ngôn ngữ của request (header X-Lang: vi, en, ko, ja, zhcn).
 *
 * <p>Exception mang MÃ thông điệp (ví dụ {@code wallet.insufficient}); {@link #resolve} tra trong
 * {@code i18n/messages*.properties}. Thông điệp cũ (câu tiếng Việt viết thẳng) không khớp dạng mã nên
 * được trả nguyên văn — chuyển dần sang mã mà không làm hỏng chỗ nào.
 */
@Component
public class ApiMessages {

    /** Dạng mã: chữ thường, các đoạn nối bằng dấu chấm, ví dụ auth.mfa.invalidCode. */
    private static final Pattern CODE = Pattern.compile("^[a-z]+(\\.[a-zA-Z]+)+$");

    private final ResourceBundleMessageSource source = new ResourceBundleMessageSource();

    public ApiMessages() {
        source.setBasename("i18n/messages");
        source.setDefaultEncoding(StandardCharsets.UTF_8.name());
        // Không rơi về ngôn ngữ của máy chủ: thiếu bản dịch thì dùng messages.properties (tiếng Việt)
        source.setFallbackToSystemLocale(false);
    }

    public static Locale toLocale(String lang) {
        return switch (RequestLanguage.normalize(lang)) {
            case "en" -> Locale.ENGLISH;
            case "ko" -> Locale.KOREAN;
            case "ja" -> Locale.JAPANESE;
            case "zhcn" -> Locale.SIMPLIFIED_CHINESE;
            default -> Locale.forLanguageTag("vi");
        };
    }

    /** Dịch theo ngôn ngữ của request hiện tại. */
    public String resolve(String codeOrText) {
        return resolve(codeOrText, toLocale(RequestLanguage.current()));
    }

    public String resolve(String codeOrText, Locale locale) {
        if (codeOrText == null || !CODE.matcher(codeOrText).matches()) {
            return codeOrText;
        }
        return source.getMessage(codeOrText, null, codeOrText, locale);
    }
}
