package com.backend.config;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.MapperFeature;
import tools.jackson.databind.cfg.DateTimeFeature;

/**
 * Spring Boot 4 dùng Jackson 3, có quy tắc đọc/ghi JSON khác Jackson 2 (ví dụ: không nhận {@code null}
 * cho kiểu số nguyên thủy như {@code double lat} → đăng nhập lỗi khi frontend gửi lat/lng rỗng).
 *
 * <p>Giữ đúng hành vi của bản Spring Boot 3 trước đây (không phụ thuộc application.properties):
 * <ul>
 *   <li>bộ mặc định Jackson 2 ({@code configureForJackson2});</li>
 *   <li>cộng các mặc định Spring Boot vẫn áp dụng: bỏ qua trường lạ trong JSON gửi lên
 *       (form gửi kèm trường chỉ-để-hiển-thị như {@code totalApplicants}), ngày giờ dạng chuỗi ISO,
 *       không tự đưa thuộc tính không gắn @JsonView vào view.</li>
 * </ul>
 */
@Configuration
public class JacksonCompatibilityConfig {

    @Bean
    public JsonMapperBuilderCustomizer jackson2CompatibleDefaults() {
        return builder -> builder
                .configureForJackson2()
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .disable(MapperFeature.DEFAULT_VIEW_INCLUSION)
                .disable(DateTimeFeature.WRITE_DATES_AS_TIMESTAMPS)
                .disable(DateTimeFeature.WRITE_DURATIONS_AS_TIMESTAMPS);
    }
}
