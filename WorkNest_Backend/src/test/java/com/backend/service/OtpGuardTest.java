package com.backend.service;

import com.backend.exception.BadRequestException;
import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.*;

/** Hồi quy: chiếm tài khoản bằng cách đoán OTP. */
class OtpGuardTest {

    private final AtomicLong now = new AtomicLong(1_000_000);
    private final OtpGuard guard = new OtpGuard(now::get);

    @Test
    void guessingStopsAfterTheLimit() {
        for (int i = 0; i < OtpGuard.MAX_GUESSES; i++) guard.beforeGuess("a@example.com");
        assertThrows(BadRequestException.class, () -> guard.beforeGuess("a@example.com"));
        assertDoesNotThrow(() -> guard.beforeGuess("b@example.com"));
    }

    @Test
    void spellingVariantsShareOneCounter() {
        for (int i = 0; i < OtpGuard.MAX_GUESSES; i++) guard.beforeGuess("admin@example.com");
        for (String variant : new String[]{"ADMIN@Example.com", "admin@example.com ", "\u00e1dmin@example.com"}) {
            assertThrows(BadRequestException.class, () -> guard.beforeGuess(variant), variant);
        }
    }

    @Test
    void sendingIsLimited() {
        for (int i = 0; i < OtpGuard.MAX_SENDS; i++) guard.beforeSend("a@example.com");
        assertThrows(BadRequestException.class, () -> guard.beforeSend("a@example.com"));
    }

    @Test
    void windowExpires() {
        for (int i = 0; i < OtpGuard.MAX_GUESSES; i++) guard.beforeGuess("a@example.com");
        now.addAndGet(OtpGuard.WINDOW_MILLIS);
        assertDoesNotThrow(() -> guard.beforeGuess("a@example.com"));
    }

    @Test
    void blankEmailIsRefused() {
        assertThrows(BadRequestException.class, () -> guard.beforeGuess(" "));
    }
}
