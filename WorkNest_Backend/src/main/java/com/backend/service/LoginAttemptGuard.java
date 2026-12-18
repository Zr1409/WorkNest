package com.backend.service;

import com.backend.exception.AuthenticationException;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.util.function.LongSupplier;

/**
 * Chống dò mật khẩu ở {@code POST /api/v1/auth/login}.
 *
 * <ul>
 *   <li>Theo cặp email + IP: tối đa {@link #MAX_PER_EMAIL_IP} lần thử / 15 phút. Đếm TRƯỚC khi so mật khẩu
 *       nên gửi song song không lách được; đăng nhập đúng thì xóa bộ đếm của cặp đó.</li>
 *   <li>Theo IP: tối đa {@link #MAX_FAILURES_PER_IP} lần SAI / 15 phút (một IP dò nhiều email).</li>
 * </ul>
 * Khóa theo cặp email + IP (không chỉ email) để kẻ khác không thể chủ động khóa đăng nhập của nạn nhân.
 * Vượt giới hạn: {@code AuthenticationException("auth.tooManyAttempts")} — cùng dạng lỗi với sai mật khẩu
 * nên frontend hiển thị như cũ. Trong bộ nhớ: chỉ đúng với một instance.
 */
@Component
public class LoginAttemptGuard {

    static final int MAX_PER_EMAIL_IP = 10;
    static final int MAX_FAILURES_PER_IP = 50;
    static final long WINDOW_MILLIS = 15 * 60 * 1000;

    private final AttemptLimiter limiter;

    public LoginAttemptGuard() {
        this(System::currentTimeMillis);
    }

    LoginAttemptGuard(LongSupplier clock) {
        this.limiter = new AttemptLimiter(clock, WINDOW_MILLIS);
    }

    /** Gọi trước khi kiểm tra mật khẩu. */
    public void beforeAttempt(String email) {
        beforeAttempt(email, clientIp());
    }

    void beforeAttempt(String email, String ip) {
        if (limiter.count("ip:" + ip) >= MAX_FAILURES_PER_IP
                || !limiter.tryAcquire(pairKey(email, ip), MAX_PER_EMAIL_IP)) {
            throw new AuthenticationException("auth.tooManyAttempts");
        }
    }

    public void failed() {
        failed(clientIp());
    }

    void failed(String ip) {
        limiter.add("ip:" + ip);
    }

    public void succeeded(String email) {
        succeeded(email, clientIp());
    }

    void succeeded(String email, String ip) {
        limiter.reset(pairKey(email, ip));
    }

    private static String pairKey(String email, String ip) {
        return "login:" + AttemptLimiter.emailKey(email) + "|" + ip;
    }

    /** IP người gọi (đã qua {@code server.forward-headers-strategy=native} nếu sau proxy tin cậy). */
    private static String clientIp() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs) {
            HttpServletRequest request = attrs.getRequest();
            if (request.getRemoteAddr() != null) return request.getRemoteAddr();
        }
        return "unknown";
    }
}
