package com.backend.service;

import com.backend.dto.GuideDto.*;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.repository.GuideRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class GuideService {
    private static final Set<String> LANGS = Set.of("vi", "en", "ko", "ja", "zhcn");
    private static final Set<String> AUDIENCES = Set.of("all", "freelancer", "client");
    private static final Set<String> COVERS = Set.of("guideApply", "guideScope", "guideFeedback");
    private final GuideRepository repository;

    public List<Summary> published(String lang, Integer limit) {
        if (limit != null && (limit < 1 || limit > 100)) throw invalid();
        return repository.list(language(lang), false, limit == null ? Integer.MAX_VALUE : limit);
    }

    public Article article(String slug, String lang) {
        return repository.published(slug, language(lang)).orElseThrow(GuideService::missing);
    }

    public List<Summary> adminList() {
        return repository.list("vi", true, Integer.MAX_VALUE);
    }

    public Edit editor(String slug) {
        return repository.edit(slug).orElseThrow(GuideService::missing);
    }

    @Transactional
    public String create(Edit edit) {
        validate(edit);
        String slug = slug(edit.translations().get("vi").title());
        repository.insert(slug, edit);
        saveTranslations(slug, edit);
        return slug;
    }

    @Transactional
    public String update(String slug, Edit edit) {
        validate(edit);
        if (edit.version() == null || edit.version() < 0) throw invalid();
        if (!repository.update(slug, edit)) {
            if (repository.edit(slug).isEmpty()) throw missing();
            throw new ObjectOptimisticLockingFailureException("guide_articles", slug);
        }
        saveTranslations(slug, edit);
        return slug;
    }

    private void saveTranslations(String slug, Edit edit) {
        edit.translations().forEach((lang, content) ->
                repository.saveContent(slug, lang, content, minutes(content)));
    }

    private static void validate(Edit edit) {
        if (edit == null || edit.published() == null || edit.audience() == null
                || !AUDIENCES.contains(edit.audience()) || !validCover(edit.cover())
                || edit.translations() == null || !edit.translations().containsKey("vi")
                || !LANGS.containsAll(edit.translations().keySet())) throw invalid();
        for (Content content : edit.translations().values()) {
            if (content == null || !valid(content.title(), 180) || !valid(content.lead(), 500)
                    || content.sections() == null || content.sections().isEmpty()
                    || content.sections().size() > 30) throw invalid();
            int total = 0;
            for (Section section : content.sections()) {
                if (section == null || !valid(section.heading(), 160) || !valid(section.body(), 10000)) throw invalid();
                total += section.body().length();
            }
            if (total > 60000) throw invalid();
        }
    }

    private static boolean validCover(String cover) {
        return valid(cover, 1000) && (COVERS.contains(cover)
                || cover.matches("https://res\\.cloudinary\\.com/[\\w-]+/image/upload/[\\w./%-]+"));
    }

    private static boolean valid(String value, int max) {
        return value != null && value.length() <= max && !value.isBlank();
    }

    static String slug(String title) {
        String base = Normalizer.normalize(title.toLowerCase(Locale.ROOT).replace('đ', 'd'), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "").replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        if (base.isEmpty()) base = "cam-nang";
        if (base.length() > 47) base = base.substring(0, 47).replaceAll("-$", "");
        // Bảng tin dùng khóa guide:<slug>, tối đa 60 ký tự cho slug.
        return base + "-" + UUID.randomUUID().toString().substring(24);
    }

    static int minutes(Content content) {
        StringBuilder text = new StringBuilder(content.lead());
        content.sections().forEach(s -> text.append(' ').append(s.heading()).append(' ').append(s.body()));
        int words = text.toString().strip().split("\\s+").length;
        return Math.max(1, Math.round(words < text.length() / 20f ? text.length() / 500f : words / 200f));
    }

    private static String language(String lang) {
        return lang != null && LANGS.contains(lang) ? lang : "vi";
    }

    private static NotFoundException missing() {
        return new NotFoundException("community.notFound");
    }

    private static BadRequestException invalid() {
        return new BadRequestException("error.request.invalid");
    }
}
