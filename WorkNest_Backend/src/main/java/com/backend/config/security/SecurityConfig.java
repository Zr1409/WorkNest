package com.backend.config.security;

import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.oauth2.server.resource.web.BearerTokenAuthenticationEntryPoint;
import org.springframework.security.oauth2.server.resource.web.access.BearerTokenAccessDeniedHandler;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.util.matcher.RequestMatcher;

import static org.springframework.http.HttpMethod.*;
import static org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher.pathPattern;

/**
 * Phân quyền API của WorkNest.
 *
 * <p>Nguyên tắc: mặc định mọi /api/** cần đăng nhập. Chỉ mở công khai những API trang công khai cần
 * (trang chủ, danh sách/chi tiết việc làm, hồ sơ freelancer, bảng giá, đăng nhập/đăng ký/quên mật khẩu).
 * API quản trị chỉ ADMIN. Một số thao tác nghiệp vụ giới hạn theo vai trò (CLIENT / FREELANCER).
 *
 * <p>Thứ tự khai báo quan trọng: quy tắc cụ thể (ADMIN, vai trò) đặt TRƯỚC quy tắc công khai rộng.
 * Bảng quyền theo endpoint: docs/API_CONTRACT.md.
 *
 * <p>Kiểm tra "dữ liệu có thuộc về người gọi không" (ví dụ client chỉ xem ứng viên việc của mình)
 * nằm ở {@code OwnershipGuard} (gọi ở controller/service) và trong WorkProjectServiceImpl.
 */
@Configuration
@EnableWebSecurity
@RequiredArgsConstructor
public class SecurityConfig {

    private static final String ADMIN = "ADMIN";
    private static final String CLIENT = "CLIENT";
    private static final String FREELANCER = "FREELANCER";

    private final CustomJwtDecoder jwtDecoder;
    private final CustomJwtAuthenticationConverter jwtAuthenticationConverter;
    private final OAuth2LoginSuccessHandler oAuth2LoginSuccessHandler;

    /** Không cần đăng nhập, mọi phương thức: đăng nhập, đăng ký, quên mật khẩu, chọn vai trò sau Google. */
    private static final String[] PUBLIC_ANY = {
            "/api/v1/auth/login",
            "/api/v1/auth/refresh-token",
            "/api/v1/auth/introspect",
            "/api/v1/auth/verify-mfa",
            "/api/v1/auth/oauth2/exchange",
            "/api/v1/account/register",
            "/api/v1/account/send-otp",
            "/api/v1/account/verify-code",
            "/api/v1/account/reset-password",
            "/api/v1/account/choose-role",
            "/api/chatbot/message",
            "/api/v1/payments/momo-ipn",    // MoMo POST server-to-server; xác thực bằng chữ ký HMAC-SHA256
    };

    /** Không cần đăng nhập, chỉ GET: dữ liệu hiển thị ở trang công khai. */
    private static final String[] PUBLIC_GET = {
            "/api/v1/jobs",
            "/api/v1/jobs/top-6",
            "/api/v1/jobs/detail-job/*",
            "/api/v1/jobs/skills",
            "/api/v1/jobs/skills/*",
            "/api/v1/jobs/freelancer-job/details/*",
            "/api/v1/categories",
            "/api/v1/categories/*",
            "/api/v1/banners",
            "/api/v1/banners/logos",
            "/api/v1/banners/*",
            "/api/v1/freelancers",
            "/api/v1/freelancers/detail",
            "/api/v1/freelancers/info",
            "/api/v1/freelancers/*",
            "/api/v1/educations/freelancer/*",
            "/api/v1/experiences/*",
            "/api/v1/freelancer-skills/freelancer/*",
            "/api/v1/projects/freelancer/*",
            "/api/v1/projects/*",
            "/api/v1/degrees", "/api/v1/degrees/*",
            "/api/v1/majors", "/api/v1/majors/*",
            "/api/v1/schools", "/api/v1/schools/*",
            "/api/v1/voucher-packages",
            "/api/v1/voucher-packages/all-voucher",
            "/api/v1/voucher-packages/type-package",
            "/api/v1/voucher-packages/*",
            "/api/v1/clients/active",       // trang danh sách khách hàng (ẩn email khi chưa đăng nhập)
            "/api/v1/clients/*/detail",     // hồ sơ khách hàng công khai (ẩn email khi chưa đăng nhập)
            "/api/v1/employer-directory",
            "/api/v1/guides", "/api/v1/guides/*",
            "/api/v1/community/summary", "/api/v1/community/comments", // chỉ đọc; ghi cần đăng nhập
            "/api/v1/community/posts", "/api/v1/community/posts/*",   // đọc bài đăng; đăng/sửa/xóa cần đăng nhập
            "/api/chatbot/suggestions",
            "/api/chatbot/suggestions/**",
            "/api/v1/payments/vnpay-ipn",   // VNPay gọi server-to-server; xác thực bằng chữ ký HMAC
    };

    /** Chỉ quản trị viên (mọi phương thức). */
    private static final String[] ADMIN_ANY = {
            "/api/v1/admin/guides", "/api/v1/admin/guides/**",
            "/api/v1/account/admin", "/api/v1/account/admin/**",
            "/api/v1/account/get-all",
            "/api/v1/jobs/admin", "/api/v1/jobs/admin/**",
            "/api/v1/freelancers/admin",
            "/api/v1/revenues/**",
            "/api/chatbot/intent", "/api/chatbot/intent/**", "/api/chatbot/intents",
            "/api/chatbot/response/**", "/api/chatbot/settings", "/api/chatbot/statistics",
            "/api/chatbot/test-query", "/api/chatbot/training/**",
            "/api/notifications/send",
            "/api/v1/bank-accounts", "/api/v1/bank-accounts/**",
            "/api/v1/e-wallets", "/api/v1/e-wallets/**",
            "/api/v1/jobSkills", "/api/v1/jobSkills/**",
            "/api/v1/voucher-packages/update-by-name",
            "/api/statistics/home",         // có doanh thu
            "/api/v1/account/locations",    // vị trí người dùng
            "/api/images/delete", "/api/images/get", // thao tác theo URL bất kỳ trên kho ảnh chung
    };

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http.csrf(AbstractHttpConfigurer::disable);
        // CORS ở tầng Security (cấu hình trong CorsConfig) để cả lỗi 401/403 cũng có header CORS
        http.cors(Customizer.withDefaults());

        http.authorizeHttpRequests(auth -> auth
                // ---- Hạ tầng: tài liệu API, WebSocket, đăng nhập Google, ảnh tải lên ----
                .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**").permitAll()
                .requestMatchers("/ws/**", "/oauth2/**", "/login/oauth2/**", "/uploads/**", "/error").permitAll()
                .requestMatchers(GET, "/actuator/health", "/actuator/health/**", "/actuator/info").permitAll()
                .requestMatchers(OPTIONS, "/**").permitAll()

                // ---- Quản trị ----
                .requestMatchers(ADMIN_ANY).hasRole(ADMIN)
                .requestMatchers(GET, "/api/v1/clients", "/api/users", "/api/v1/reported-jobs", "/api/v1/payments").hasRole(ADMIN)
                .requestMatchers(POST, "/api/v1/payments").hasRole(ADMIN)
                .requestMatchers(DELETE, "/api/v1/payments/*").hasRole(ADMIN)
                .requestMatchers(PUT, "/api/v1/reported-jobs/*").hasRole(ADMIN)
                .requestMatchers(DELETE, "/api/v1/reported-jobs/*", "/api/v1/clients/*", "/api/v1/freelancers/*").hasRole(ADMIN)
                // Danh sách toàn hệ thống và bản ghi tài khoản (email, giao dịch, vị trí)
                .requestMatchers(GET, "/api/v1/account/get-nearby", "/api/v1/account/{id:[0-9]+}",
                        "/api/v1/companies", "/api/v1/educations", "/api/v1/experiences",
                        "/api/v1/freelancer-skills", "/api/v1/projects").hasRole(ADMIN)
                // Hồ sơ client/freelancer do luồng đăng ký tạo, người dùng không tự tạo cho user_id bất kỳ
                .requestMatchers(POST, "/api/v1/clients", "/api/v1/freelancers",
                        "/api/v1/freelancers/createFreelancer").hasRole(ADMIN)
                // Danh mục dùng chung: ai đăng nhập cũng THÊM được (ô gợi ý tự tạo mục mới),
                // nhưng SỬA/XÓA chỉ ADMIN
                .requestMatchers(writes(new String[]{
                        "/api/v1/categories/*", "/api/v1/jobs/skills/*", "/api/v1/degrees/*",
                        "/api/v1/majors/*", "/api/v1/schools/*"}, PUT, DELETE)).hasRole(ADMIN)
                .requestMatchers(writes(new String[]{"/api/v1/banners", "/api/v1/banners/*"}, POST, PUT, DELETE)).hasRole(ADMIN)
                .requestMatchers(writes(new String[]{"/api/v1/voucher-packages", "/api/v1/voucher-packages/*"}, POST, PUT, DELETE)).hasRole(ADMIN)

                // ---- Nghiệp vụ của Client (ADMIN được phép để hỗ trợ) ----
                .requestMatchers(POST, "/api/v1/jobs/createJob", "/api/v1/jobs/approve", "/api/v1/jobs/reject",
                        "/api/v1/jobs/notify_by_email", "/api/v1/jobs/*/freelance/review",
                        "/api/v1/appointments/client", "/api/v1/clients/soldpackages").hasAnyRole(CLIENT, ADMIN)
                .requestMatchers(PUT, "/api/v1/jobs/update/*", "/api/v1/clients/updatePrice").hasAnyRole(CLIENT, ADMIN)
                .requestMatchers(GET, "/api/v1/jobs/close-job/*", "/api/v1/jobs/applicants/*",
                        "/api/v1/jobs/PostedJobs/*").hasAnyRole(CLIENT, ADMIN)

                // ---- Nghiệp vụ của Freelancer ----
                .requestMatchers(POST, "/api/v1/jobs/apply", "/api/v1/jobs/unapply", "/api/v1/jobs/save",
                        "/api/v1/jobs/unsave", "/api/v1/jobs/*/client/review",
                        "/api/v1/freelancers/updateHourlyRate").hasAnyRole(FREELANCER, ADMIN)
                .requestMatchers(GET, "/api/v1/jobs/ApplyJobs/*", "/api/v1/jobs/SavedJobs/*",
                        "/api/v1/jobs/recommended/*").hasAnyRole(FREELANCER, ADMIN)

                // ---- Công khai ----
                .requestMatchers(PUBLIC_ANY).permitAll()
                .requestMatchers(GET, PUBLIC_GET).permitAll()

                // ---- Còn lại: cần đăng nhập ----
                .requestMatchers("/api/**").authenticated()
                .anyRequest().permitAll()
        );

        // API trả 401/403 dạng chuẩn (không chuyển hướng sang trang đăng nhập Google)
        http.exceptionHandling(ex -> ex
                .defaultAuthenticationEntryPointFor(new BearerTokenAuthenticationEntryPoint(), pathPattern("/api/**"))
                .defaultAccessDeniedHandlerFor(new BearerTokenAccessDeniedHandler(), pathPattern("/api/**")));

        http.oauth2Login(oauth2 -> oauth2.successHandler(oAuth2LoginSuccessHandler))
                .oauth2ResourceServer(configurer -> configurer
                        .jwt(jwtConfigurer -> jwtConfigurer
                                .decoder(jwtDecoder)
                                .jwtAuthenticationConverter(jwtAuthenticationConverter.converter())));
        return http.build();
    }

    /** Ghép các đường dẫn với các phương thức ghi thành một bộ so khớp. */
    private static RequestMatcher writes(String[] paths, org.springframework.http.HttpMethod... methods) {
        java.util.List<RequestMatcher> list = new java.util.ArrayList<>();
        for (org.springframework.http.HttpMethod m : methods) {
            for (String p : paths) {
                list.add(pathPattern(m, p));
            }
        }
        return new org.springframework.security.web.util.matcher.OrRequestMatcher(list);
    }
}
