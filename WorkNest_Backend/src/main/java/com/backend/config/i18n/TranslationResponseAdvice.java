package com.backend.config.i18n;

import com.backend.service.i18n.TranslationDictionary;
import lombok.RequiredArgsConstructor;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.time.temporal.Temporal;
import java.util.Collections;
import java.util.Date;
import java.util.IdentityHashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;

/**
 * Dịch dữ liệu hệ thống trong phản hồi JSON theo header X-Lang.
 *
 * <p>An toàn:
 * <ul>
 *   <li>Chỉ thay các trường có tên trong {@link #FIELDS} và chỉ khi giá trị trùng KHỚP NGUYÊN VĂN một câu gốc
 *       có bản dịch; không có bản dịch thì giữ tiếng Việt.</li>
 *   <li>KHÔNG duyệt/sửa entity JPA (package com.backend.entity) để không ghi bản dịch ngược vào DB.</li>
 *   <li>Chỉ duyệt DTO trong package com.backend, giới hạn độ sâu và chống vòng lặp.</li>
 * </ul>
 */
@RestControllerAdvice
@RequiredArgsConstructor
public class TranslationResponseAdvice implements ResponseBodyAdvice<Object> {

    static final Set<String> FIELDS = Set.of(
            "title", "jobTitle", "description", "jobDescription",
            "categoryName", "categoryTitle", "type",
            "name", "packageName", "typePackageName", "voucherPackageName",
            "responsibilities", "requirements", "deliverables", "acceptanceCriteria", "benefits",
            "question");

    private static final int MAX_DEPTH = 8;

    private final TranslationDictionary dictionary;

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(Object body, MethodParameter returnType, MediaType selectedContentType,
                                  Class<? extends HttpMessageConverter<?>> selectedConverterType,
                                  ServerHttpRequest request, ServerHttpResponse response) {
        String lang = RequestLanguage.current();
        // API trả dữ liệu để SỬA (form sửa tin) phải giữ nguyên văn bản gốc, không dịch,
        // nếu không bản dịch sẽ bị lưu đè lên nội dung gốc.
        if (request.getURI().getPath().contains("/jobs/getByID/")) {
            return body;
        }
        if (body == null || RequestLanguage.DEFAULT.equals(lang) || !dictionary.hasLanguage(lang)
                || selectedContentType == null || !MediaType.APPLICATION_JSON.isCompatibleWith(selectedContentType)) {
            return body;
        }
        visit(body, lang, Collections.newSetFromMap(new IdentityHashMap<>()), 0);
        return body;
    }

    @SuppressWarnings("unchecked")
    private void visit(Object o, String lang, Set<Object> seen, int depth) {
        if (o == null || depth > MAX_DEPTH || isLeaf(o.getClass()) || !seen.add(o)) return;

        if (o instanceof Map<?, ?> map) {
            for (Map.Entry<Object, Object> e : ((Map<Object, Object>) map).entrySet()) {
                if (e.getValue() instanceof String s && e.getKey() instanceof String k && FIELDS.contains(k)) {
                    try {
                        e.setValue(dictionary.translate(lang, s));
                    } catch (UnsupportedOperationException ignored) {
                        // Map bất biến: bỏ qua
                    }
                } else {
                    visit(e.getValue(), lang, seen, depth + 1);
                }
            }
            return;
        }
        if (o instanceof Iterable<?> it) {
            for (Object x : it) visit(x, lang, seen, depth + 1);
            return;
        }
        if (o instanceof Object[] arr) {
            for (Object x : arr) visit(x, lang, seen, depth + 1);
            return;
        }
        Class<?> c = o.getClass();
        String pkg = c.getPackageName();
        if (!pkg.startsWith("com.backend") || pkg.startsWith("com.backend.entity") || c.isRecord()) return;

        for (Class<?> k = c; k != null && k != Object.class; k = k.getSuperclass()) {
            for (Field f : k.getDeclaredFields()) {
                if (Modifier.isStatic(f.getModifiers())) continue;
                try {
                    f.setAccessible(true);
                    Object v = f.get(o);
                    if (v instanceof String s) {
                        if (FIELDS.contains(f.getName()) && !Modifier.isFinal(f.getModifiers())) {
                            String t = dictionary.translate(lang, s);
                            if (!Objects.equals(t, s)) f.set(o, t);
                        }
                    } else if (v != null) {
                        visit(v, lang, seen, depth + 1);
                    }
                } catch (Exception ignored) {
                    // Trường không truy cập được: bỏ qua, giữ nguyên dữ liệu
                }
            }
        }
    }

    private static boolean isLeaf(Class<?> c) {
        return c.isPrimitive() || c.isEnum() || CharSequence.class.isAssignableFrom(c)
                || Number.class.isAssignableFrom(c) || Boolean.class == c || Character.class == c
                || Date.class.isAssignableFrom(c) || Temporal.class.isAssignableFrom(c) || UUID.class == c;
    }
}
