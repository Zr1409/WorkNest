package com.backend.config.WebSocket;

import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.enums.StatusAccount;
import com.backend.repository.AccountRepository;
import com.backend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class StompAuthChannelInterceptorTest {

    JwtDecoder decoder = mock(JwtDecoder.class);
    AccountRepository accounts = mock(AccountRepository.class);
    UserRepository users = mock(UserRepository.class);
    StompAuthChannelInterceptor interceptor = new StompAuthChannelInterceptor(decoder, accounts, users);
    Map<String, Object> session;

    @BeforeEach
    void setUp() {
        session = new HashMap<>();
        Jwt jwt = Jwt.withTokenValue("good").header("alg", "HS512").subject("a@worknest.vn")
                .issuedAt(Instant.now()).expiresAt(Instant.now().plusSeconds(60)).build();
        when(decoder.decode("good")).thenReturn(jwt);
        when(decoder.decode("bad")).thenThrow(new BadJwtException("bad"));
        Account account = new Account();
        account.setId(3L);
        account.setStatus(StatusAccount.ACTIVE);
        when(accounts.findByEmail("a@worknest.vn")).thenReturn(Optional.of(account));
        User user = new User();
        user.setId(42L);
        when(users.findByAccount_Id(3L)).thenReturn(user);
    }

    private Message<byte[]> frame(StompCommand cmd, String destination, String auth) {
        StompHeaderAccessor acc = StompHeaderAccessor.create(cmd);
        acc.setSessionAttributes(session);
        acc.setSessionId("s1");
        if (destination != null) acc.setDestination(destination);
        if (auth != null) acc.setNativeHeader("Authorization", auth);
        acc.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], acc.getMessageHeaders());
    }

    @Test
    void connectWithoutOrWithBadTokenIsRejected() {
        assertThrows(MessageDeliveryException.class, () -> interceptor.preSend(frame(StompCommand.CONNECT, null, null), null));
        assertThrows(MessageDeliveryException.class, () -> interceptor.preSend(frame(StompCommand.CONNECT, null, "Bearer bad"), null));
        assertFalse(session.containsKey(StompAuthChannelInterceptor.USER_ID));
    }

    @Test
    void connectStoresUserIdAndOwnQueuesAreAllowed() {
        interceptor.preSend(frame(StompCommand.CONNECT, null, "Bearer good"), null);
        assertEquals(42L, session.get(StompAuthChannelInterceptor.USER_ID));

        for (String d : new String[]{"/queue/messages/42", "/queue/read-receipts/42", "/queue/call/42",
                "/user/42/queue/notifications", "/topic/status"}) {
            assertDoesNotThrow(() -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, d, null), null), d);
        }
    }

    @Test
    void otherUsersQueuesAndUnknownDestinationsAreRejected() {
        interceptor.preSend(frame(StompCommand.CONNECT, null, "Bearer good"), null);
        for (String d : new String[]{"/queue/messages/7", "/queue/call/420", "/user/7/queue/notifications",
                "/queue/messages/42/../7", "/topic/anything"}) {
            assertThrows(MessageDeliveryException.class,
                    () -> interceptor.preSend(frame(StompCommand.SUBSCRIBE, d, null), null), d);
        }
    }

    @Test
    void sendOnlyToAppAndOnlyAfterConnect() {
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.SEND, "/app/chat.send", null), null));
        interceptor.preSend(frame(StompCommand.CONNECT, null, "Bearer good"), null);
        assertDoesNotThrow(() -> interceptor.preSend(frame(StompCommand.SEND, "/app/chat.send", null), null));
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.SEND, "/queue/messages/7", null), null));
    }

    @Test
    void lockedAccountCannotConnect() {
        Account locked = new Account();
        locked.setId(3L);
        locked.setStatus(StatusAccount.LOCKED);
        when(accounts.findByEmail("a@worknest.vn")).thenReturn(Optional.of(locked));
        assertThrows(MessageDeliveryException.class,
                () -> interceptor.preSend(frame(StompCommand.CONNECT, null, "Bearer good"), null));
    }
}
