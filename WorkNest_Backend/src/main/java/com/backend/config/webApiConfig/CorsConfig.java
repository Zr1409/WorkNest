package com.backend.config.webApiConfig;
import java.util.List;import org.springframework.web.cors.UrlBasedCorsConfigurationSource;import org.springframework.web.cors.CorsConfigurationSource;import org.springframework.web.cors.CorsConfiguration;import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * CORS cho /api/** và /ws/**.
 *
 * Khai báo dạng {@link CorsConfigurationSource} để Spring Security áp dụng ngay ở tầng filter
 * (SecurityConfig: http.cors). Nhờ vậy cả phản hồi lỗi 401/403 do Security trả về cũng có header CORS,
 * frontend đọc được mã 401 để tự xin token mới (trước đây trình duyệt chỉ thấy "lỗi mạng").
 */
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    /** Production phải đặt WORKNEST_ALLOWED_ORIGINS, ví dụ https://worknest.vn */
    @Bean
    public CorsConfigurationSource corsConfigurationSource(
            @org.springframework.beans.factory.annotation.Value("${worknest.allowed-origins:*}") List<String> origins) {
        if (origins.contains("*")) {
            // Chỉ chấp nhận khi phát triển. API xác thực bằng header Bearer (không cookie) nên rủi ro thấp,
            // nhưng production phải liệt kê đúng domain frontend.
            org.slf4j.LoggerFactory.getLogger(CorsConfig.class)
                    .warn("CORS đang mở cho mọi nguồn (*). Đặt WORKNEST_ALLOWED_ORIGINS khi triển khai thật.");
        }
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOriginPatterns(origins);
        cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cors.setAllowedHeaders(List.of("*"));
        cors.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", cors);
        return source;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/uploads/images/**")
                .addResourceLocations("file:./uploads/images/");
    }
}
