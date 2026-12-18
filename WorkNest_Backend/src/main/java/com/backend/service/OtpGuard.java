package com.backend.service;

import com.backend.exception.BadRequestException;
import org.springframework.stereotype.Component;

import java.util.function.LongSupplier;

/**
 * Chặn đoán mã OTP và chặn gửi mã dồn dập, theo email.
 *
 * <p>Đếm trong bộ nhớ ({@link AttemptLimiter}): đủ cho một instance. Lần thử được đếm TRƯỚC khi so mã,
 * nên gửi song song không lách được giới hạn.
 */
@Component
public class OtpGuard {

    static final int MAX_GUESSES = 10;
    static final int MAX_SENDS = 5;
    static final long WINDOW_MILLIS = 15 * 60 * 1000;

    private final AttemptLimiter limiter;

    public OtpGuard() {
        this(System::currentTimeMillis);
    }

    OtpGuard(LongSupplier clock) {
        this.limiter = new AttemptLimiter(clock, WINDOW_MILLIS);
    }

    public void beforeSend(String email) {
        record("send:" + AttemptLimiter.emailKey(email), MAX_SENDS);
    }

    public void beforeGuess(String email) {
        record("guess:" + AttemptLimiter.emailKey(email), MAX_GUESSES);
    }

    public void succeeded(String email) {
        limiter.reset("guess:" + AttemptLimiter.emailKey(email));
    }

    private void record(String key, int limit) {
        if (!limiter.tryAcquire(key, limit)) throw new BadRequestException("auth.otp.tooMany");
    }
}
