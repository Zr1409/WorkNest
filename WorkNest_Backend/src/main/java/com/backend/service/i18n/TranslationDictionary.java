package com.backend.service.i18n;

import com.backend.repository.CategoryTranslationRepository;
import com.backend.repository.TextTranslationRepository;
import com.backend.repository.VoucherPackageTranslationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.Map;

/**
 * Từ điển "câu gốc tiếng Việt -> bản dịch" theo ngôn ngữ, nạp từ:
 * text_translations, category_translations, voucher_package_translations.
 * Giữ trong bộ nhớ, tự làm mới mỗi 5 phút (dữ liệu dịch ít thay đổi).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TranslationDictionary {

    private final TextTranslationRepository textRepo;
    private final CategoryTranslationRepository categoryRepo;
    private final VoucherPackageTranslationRepository packageRepo;

    private volatile Map<String, Map<String, String>> byLang = Map.of();

    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(fixedDelay = 5 * 60 * 1000L, initialDelay = 5 * 60 * 1000L)
    @Transactional(readOnly = true)
    public void reload() {
        try {
            Map<String, Map<String, String>> next = new HashMap<>();
            textRepo.findAll().forEach(t ->
                    next.computeIfAbsent(t.getLang(), k -> new HashMap<>()).put(t.getSourceText(), t.getTranslatedText()));
            categoryRepo.findAll().forEach(c -> {
                if (c.getCategory() != null && c.getCategory().getCategoryTitle() != null) {
                    next.computeIfAbsent(c.getLang(), k -> new HashMap<>())
                            .put(c.getCategory().getCategoryTitle(), c.getTitle());
                }
            });
            packageRepo.findAll().forEach(p -> {
                if (p.getVoucherPackage() != null && p.getVoucherPackage().getName() != null) {
                    next.computeIfAbsent(p.getLang(), k -> new HashMap<>())
                            .put(p.getVoucherPackage().getName(), p.getName());
                }
            });
            byLang = next;
            log.info("Translation dictionary loaded: {}", next.entrySet().stream()
                    .map(e -> e.getKey() + "=" + e.getValue().size()).toList());
        } catch (Exception e) {
            // Không làm hỏng ứng dụng nếu bảng dịch có vấn đề: dữ liệu vẫn trả bản gốc.
            log.warn("Could not load translation dictionary: {}", e.getMessage());
        }
    }

    /** Bản dịch của {@code source} sang {@code lang}; không có thì trả lại nguyên văn. */
    public String translate(String lang, String source) {
        if (source == null || lang == null || "vi".equals(lang)) return source;
        Map<String, String> m = byLang.get(lang);
        if (m == null) return source;
        return m.getOrDefault(source, source);
    }

    public boolean hasLanguage(String lang) {
        return byLang.containsKey(lang);
    }
}
