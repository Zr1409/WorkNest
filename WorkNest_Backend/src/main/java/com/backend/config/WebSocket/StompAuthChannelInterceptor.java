package com.backend.config.WebSocket;

import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.enums.StatusAccount;
import com.backend.repository.AccountRepository;
import com.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Xác thực và phân quyền STOMP (chat, cuộc gọi, thông báo realtime).
 *
 * <ul>
 *   <li>CONNECT phải có header {@code Authorization: Bearer <access token>}; lưu {@code userId}
 *       (users.id) của người gọi vào session.</li>
 *   <li>SUBSCRIBE chỉ được vào hàng đợi mang id của chính mình, cộng các kênh công khai.</li>
 *   <li>SEND chỉ được tới {@code /app/**}; không cho gửi thẳng vào broker (giả mạo tin nhắn).</li>
 * </ul>
 * Danh tính người gửi trong payload được {@code ChatController} thay bằng {@link #USER_ID}.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    public static final String USER_ID = "userId";

    private static final Set<String> PUBLIC_TOPICS = Set.of("/topic/status", "/topic/notifications");

    /** Hàng đợi cá nhân: nhóm 1 là id người nhận. */
    private static final Pattern PERSONAL_QUEUE = Pattern.compile(
            "^(?:/queue/(?:messages|read-receipts|call)/(\\d+)|/user/(\\d+)/queue/notifications)$");

    private final JwtDecoder jwtDecoder;
    private final AccountRepository accountRepository;
    private final UserRepository userRepository;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }
        StompCommand command = accessor.getCommand();
        switch (command) {
            case CONNECT -> authenticate(accessor);
            case SUBSCRIBE -> authorizeSubscribe(accessor);
            case SEND -> authorizeSend(accessor);
            default -> { }
        }
        return message;
    }

    private void authenticate(StompHeaderAccessor accessor) {
        String header = accessor.getFirstNativeHeader("Authorization");
        if (header == null || !header.regionMatches(true, 0, "Bearer ", 0, 7)) {
            throw new MessageDeliveryException("Thiếu access token");
        }
        Jwt jwt;
        try {
            jwt = jwtDecoder.decode(header.substring(7).trim());
        } catch (JwtException | IllegalArgumentException e) {
            throw new MessageDeliveryException("Access token không hợp lệ hoặc đã hết hạn");
        }
        Account account = accountRepository.findByEmail(jwt.getSubject())
                .orElseThrow(() -> new MessageDeliveryException("Tài khoản không tồn tại"));
        if (account.getStatus() == StatusAccount.LOCKED) {
            throw new MessageDeliveryException("Tài khoản đã bị khóa");
        }
        User user = userRepository.findByAccount_Id(account.getId());
        if (user == null) {
            throw new MessageDeliveryException("Tài khoản chưa có hồ sơ người dùng");
        }
        Map<String, Object> session = accessor.getSessionAttributes();
        if (session == null) {
            throw new MessageDeliveryException("Không có phiên WebSocket");
        }
        session.put(USER_ID, user.getId());
    }

    private Long sessionUserId(StompHeaderAccessor accessor) {
        Map<String, Object> session = accessor.getSessionAttributes();
        Object id = session == null ? null : session.get(USER_ID);
        if (!(id instanceof Long userId)) {
            throw new MessageDeliveryException("Chưa xác thực WebSocket");
        }
        return userId;
    }

    private void authorizeSubscribe(StompHeaderAccessor accessor) {
        Long userId = sessionUserId(accessor);
        String destination = accessor.getDestination();
        if (destination == null) {
            throw new MessageDeliveryException("Thiếu đích subscribe");
        }
        if (PUBLIC_TOPICS.contains(destination)) {
            return;
        }
        Matcher m = PERSONAL_QUEUE.matcher(destination);
        if (m.matches()) {
            String owner = m.group(1) != null ? m.group(1) : m.group(2);
            if (String.valueOf(userId).equals(owner)) {
                return;
            }
        }
        log.warn("Chặn subscribe {} của user {}", destination, userId);
        throw new MessageDeliveryException("Không được phép subscribe " + destination);
    }

    private void authorizeSend(StompHeaderAccessor accessor) {
        sessionUserId(accessor);
        String destination = accessor.getDestination();
        if (destination == null || !destination.startsWith("/app/")) {
            throw new MessageDeliveryException("Chỉ được gửi tới /app/**");
        }
    }
}
