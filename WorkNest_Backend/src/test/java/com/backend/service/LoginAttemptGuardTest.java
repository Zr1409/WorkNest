package com.backend.service;

import com.backend.exception.AuthenticationException;
import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

/** Giới hạn đăng nhập sai theo email+IP và theo IP. */
class LoginAttemptGuardTest {

    private final AtomicLong now = new AtomicLong(1_000_000L);
    private final LoginAttemptGuard guard = new LoginAttemptGuard(now::get);

    private void wrongPassword(String email, String ip) {
        guard.beforeAttempt(email, ip);
        guard.failed(ip);
    }

    @Test
    void blocksEmailIpPairAfterLimitButNotOtherIp() {
        for (int i = 0; i < LoginAttemptGuard.MAX_PER_EMAIL_IP; i++) wrongPassword("a@example.com", "1.1.1.1");
        AuthenticationException e = assertThrows(AuthenticationException.class,
                () -> guard.beforeAttempt("A@Example.com ", "1.1.1.1"));
        assertEquals("auth.tooManyAttempts", e.getMessage());
        // Người khác không khóa được tài khoản của nạn nhân từ IP khác
        assertDoesNotThrow(() -> guard.beforeAttempt("a@example.com", "2.2.2.2"));
    }

    @Test
    void successResetsPairCounter() {
        for (int i = 0; i < LoginAttemptGuard.MAX_PER_EMAIL_IP - 1; i++) wrongPassword("a@example.com", "1.1.1.1");
        guard.beforeAttempt("a@example.com", "1.1.1.1");
        guard.succeeded("a@example.com", "1.1.1.1");
        for (int i = 0; i < LoginAttemptGuard.MAX_PER_EMAIL_IP; i++) {
            assertDoesNotThrow(() -> guard.beforeAttempt("a@example.com", "1.1.1.1"));
        }
    }

    @Test
    void oneIpGuessingManyEmailsIsBlocked() {
        for (int i = 0; i < LoginAttemptGuard.MAX_FAILURES_PER_IP; i++) wrongPassword("u" + i + "@example.com", "9.9.9.9");
        assertThrows(AuthenticationException.class, () -> guard.beforeAttempt("new@example.com", "9.9.9.9"));
        assertDoesNotThrow(() -> guard.beforeAttempt("new@example.com", "8.8.8.8"));
    }

    @Test
    void windowExpires() {
        for (int i = 0; i < LoginAttemptGuard.MAX_PER_EMAIL_IP; i++) wrongPassword("a@example.com", "1.1.1.1");
        now.addAndGet(LoginAttemptGuard.WINDOW_MILLIS);
        assertDoesNotThrow(() -> guard.beforeAttempt("a@example.com", "1.1.1.1"));
    }
}
