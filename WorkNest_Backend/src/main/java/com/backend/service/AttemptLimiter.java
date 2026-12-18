package com.backend.service;

import com.backend.exception.BadRequestException;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

/**
 * Đếm số lần trong cửa sổ trượt theo khóa (email, IP...). Dùng chung cho {@link OtpGuard} và
 * {@link LoginAttemptGuard}.
 *
 * <p>Lưu trong bộ nhớ: đúng cho MỘT instance. Chạy nhiều instance phải chuyển sang kho dùng chung (Redis).
 * Số khóa bị chặn trên {@link #MAX_KEYS}; khi vượt sẽ dọn các khóa đã hết cửa sổ.
 */
final class AttemptLimiter {

    private static final int MAX_KEYS = 10_000;

    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();
    private final LongSupplier clock;
    private final long windowMillis;

    AttemptLimiter(LongSupplier clock, long windowMillis) {
        this.clock = clock;
        this.windowMillis = windowMillis;
    }

    /** Ghi một lần nếu còn dưới {@code limit}; trả false (không ghi) khi đã đủ. Nguyên tử theo khóa. */
    boolean tryAcquire(String key, int limit) {
        long now = clock.getAsLong();
        cleanupIfLarge(now);
        boolean[] allowed = {false};
        hits.compute(key, (k, times) -> {
            Deque<Long> q = prune(times == null ? new ArrayDeque<>() : times, now);
            if (q.size() < limit) {
                q.addLast(now);
                allowed[0] = true;
            }
            return q;
        });
        return allowed[0];
    }

    /** Ghi một lần, không giới hạn. */
    void add(String key) {
        long now = clock.getAsLong();
        cleanupIfLarge(now);
        hits.compute(key, (k, times) -> {
            Deque<Long> q = prune(times == null ? new ArrayDeque<>() : times, now);
            q.addLast(now);
            return q;
        });
    }

    /** Số lần còn trong cửa sổ. */
    int count(String key) {
        long now = clock.getAsLong();
        Deque<Long> q = hits.computeIfPresent(key, (k, times) -> prune(times, now));
        return q == null ? 0 : q.size();
    }

    void reset(String key) {
        hits.remove(key);
    }

    private Deque<Long> prune(Deque<Long> q, long now) {
        while (!q.isEmpty() && now - q.peekFirst() >= windowMillis) q.pollFirst();
        return q;
    }

    private void cleanupIfLarge(long now) {
        if (hits.size() > MAX_KEYS) {
            hits.entrySet().removeIf(e -> {
                Long last = e.getValue().peekLast();
                return last == null || now - last >= windowMillis;
            });
        }
    }

    /**
     * Chuẩn hóa email làm khóa. Collation MySQL bỏ qua hoa thường, khoảng trắng cuối và dấu:
     * gộp cùng kiểu để không lách giới hạn bằng cách viết khác.
     */
    static String emailKey(String email) {
        if (email == null || email.isBlank()) throw new BadRequestException("error.request.invalid");
        return java.text.Normalizer.normalize(email.strip(), java.text.Normalizer.Form.NFKD)
                .replaceAll("[\\p{M}\\p{Cf}\\p{Cc}]", "").toLowerCase(Locale.ROOT);
    }
}
