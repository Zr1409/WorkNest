package com.backend.service.chat;

import com.backend.dto.chat.WebRTCDto;
import com.backend.entity.child.account.ChatMessage;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Một cuộc gọi giữa hai người tại một thời điểm. Không giữ SDP, ICE hay nội dung âm thanh/hình ảnh. */
final class CallHistory {
    static final String PREFIX = "[[worknest:call:v1:";
    private final Map<String, Session> sessions = new ConcurrentHashMap<>();
    private final Clock clock;

    CallHistory(Clock clock) {
        this.clock = clock;
    }

    record Result(long caller, String content) {}

    private record Session(long caller, String media, Instant offered, Instant answered) {
        boolean expired(Instant now) {
            return answered == null ? offered.plusSeconds(180).isBefore(now)
                    : answered.plus(Duration.ofHours(24)).isBefore(now);
        }
    }

    Result signal(WebRTCDto.SignalRequest request) {
        long sender = request.getSenderId();
        long receiver = request.getReceiverId();
        if (sender == receiver) return null;
        String key = ChatMessage.generateConversationId(sender, receiver);
        Instant now = clock.instant();
        String sdp = request.getSdp();
        switch (request.getType()) {
            case "offer" -> {
                if (sdp == null || sdp.isBlank()) return null;
                sessions.compute(key, (ignored, current) -> {
                    // Chia sẻ màn hình và ICE restart cũng phát offer.
                    if (current != null && !current.expired(now)) return current;
                    return new Session(sender, sendsVideo(sdp) ? "video" : "audio", now, null);
                });
            }
            case "answer" -> {
                if (sdp == null || sdp.isBlank()) return null;
                sessions.computeIfPresent(key, (ignored, current) -> {
                    if (current.expired(now)) return null;
                    if (sender == current.caller || current.answered != null) return current;
                    return new Session(current.caller, current.media, current.offered, now);
                });
            }
            case "end-call" -> {
                // remove nguyên tử để hai bên cùng gác máy chỉ sinh một tin.
                Session session = sessions.remove(key);
                if (session == null || session.expired(now)) return null;
                String outcome = session.answered != null ? "ended"
                        : sender == session.caller ? "unanswered" : "declined";
                long seconds = session.answered == null ? 0 : Math.max(0, Duration.between(session.answered, now).toSeconds());
                return new Result(session.caller, PREFIX + session.media + ":" + outcome + ":" + seconds + "]]");
            }
            default -> { }
        }
        return null;
    }

    private static boolean sendsVideo(String sdp) {
        // offerToReceiveVideo có thể tạo m=video recvonly ngay cả khi gọi thoại.
        boolean video = false;
        for (String line : sdp.lines().toList()) {
            if (line.startsWith("m=")) video = line.startsWith("m=video ") && !line.startsWith("m=video 0 ");
            if (video && ("a=sendrecv".equals(line) || "a=sendonly".equals(line))) return true;
        }
        return false;
    }

    void expire() {
        Instant now = clock.instant();
        sessions.values().removeIf(session -> session.expired(now));
    }
}
