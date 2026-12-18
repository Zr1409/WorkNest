package com.backend.config.security;

import org.springframework.stereotype.Component;

import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Mã dùng một lần để chuyển kết quả đăng nhập Google/GitHub từ backend sang frontend
 * mà KHÔNG đưa token lên URL (URL lộ qua lịch sử trình duyệt, log máy chủ, header Referer).
 *
 * <ul>
 *   <li>Mã đăng nhập (60 giây): frontend đổi lấy token hoặc yêu cầu MFA qua POST /api/v1/auth/oauth2/exchange.</li>
 *   <li>Vé chọn vai trò (30 phút): chứng minh người gọi /api/v1/account/choose-role vừa xác thực email đó qua OAuth.</li>
 * </ul>
 * Mỗi mã chỉ dùng được một lần. Lưu trong bộ nhớ: chạy nhiều instance thì cần chuyển sang kho dùng chung (Redis).
 */
@Component
public class OAuthHandoffService {

    static final Duration LOGIN_CODE_TTL = Duration.ofSeconds(60);
    static final Duration ROLE_TICKET_TTL = Duration.ofMinutes(30);

    private final SecureRandom random = new SecureRandom();
    private final Map<String, Entry<Object>> loginCodes = new ConcurrentHashMap<>();
    private final Map<String, Entry<String>> roleTickets = new ConcurrentHashMap<>();

    private record Entry<T>(T value, long expiresAt) {
        boolean expired(long now) {
            return now > expiresAt;
        }
    }

    /** Kết quả đăng nhập (AuthenticationDtoResponse hoặc MfaChallengeResponse) → mã ngắn hạn. */
    public String issueLoginCode(Object loginResult) {
        return put(loginCodes, loginResult, LOGIN_CODE_TTL);
    }

    public Optional<Object> consumeLoginCode(String code) {
        return take(loginCodes, code);
    }

    /** Email vừa xác thực qua OAuth → vé chọn vai trò. */
    public String issueRoleTicket(String email) {
        return put(roleTickets, email, ROLE_TICKET_TTL);
    }

    public Optional<String> consumeRoleTicket(String ticket) {
        return take(roleTickets, ticket);
    }

    private <T> String put(Map<String, Entry<T>> store, T value, Duration ttl) {
        long now = System.currentTimeMillis();
        store.values().removeIf(e -> e.expired(now)); // dọn mã quá hạn, tránh phình bộ nhớ
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String code = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        store.put(code, new Entry<>(value, now + ttl.toMillis()));
        return code;
    }

    private <T> Optional<T> take(Map<String, Entry<T>> store, String code) {
        if (code == null || code.isBlank()) return Optional.empty();
        Entry<T> e = store.remove(code); // remove = chỉ dùng được một lần, kể cả khi gọi đồng thời
        if (e == null || e.expired(System.currentTimeMillis())) return Optional.empty();
        return Optional.of(e.value());
    }
}
