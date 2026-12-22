package com.backend.service.chat;

import com.backend.dto.chat.ChatDto;
import com.backend.dto.chat.WebRTCDto.SignalRequest;
import com.backend.entity.child.account.ChatMessage;
import com.backend.entity.child.account.User;
import com.backend.exception.BadRequestException;
import com.backend.repository.ChatMessageRepository;
import com.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Tin nhắn rỗng hoặc quá dài bị từ chối trước khi lưu/gửi. */
class ChatServiceValidationTest {

    ChatMessageRepository messages = mock(ChatMessageRepository.class);
    UserRepository users = mock(UserRepository.class);
    SimpMessagingTemplate template = mock(SimpMessagingTemplate.class);
    ChatService service = new ChatService(messages, users, template);

    private ChatDto.MessageRequest request(String content) {
        ChatDto.MessageRequest r = new ChatDto.MessageRequest();
        r.setSenderId(1L);
        r.setReceiverId(2L);
        r.setContent(content);
        return r;
    }

    @Test
    void rejectsBlankAndTooLongMessages() {
        assertEquals("chat.emptyMessage",
                assertThrows(BadRequestException.class, () -> service.sendMessage(request("   "))).getMessage());
        assertThrows(BadRequestException.class, () -> service.sendMessage(request(null)));
        assertEquals("chat.messageTooLong", assertThrows(BadRequestException.class,
                () -> service.sendMessage(request("x".repeat(ChatService.MAX_MESSAGE_LENGTH + 1)))).getMessage());
        verifyNoInteractions(messages, template);
    }

    @Test
    void acceptsMessageAtLimit() {
        User a = new User();
        a.setId(1L);
        User b = new User();
        b.setId(2L);
        when(users.findById(1L)).thenReturn(Optional.of(a));
        when(users.findById(2L)).thenReturn(Optional.of(b));
        when(messages.save(any(ChatMessage.class))).thenAnswer(inv -> inv.getArgument(0));

        assertNotNull(service.sendMessage(request("x".repeat(ChatService.MAX_MESSAGE_LENGTH))));
        verify(template).convertAndSend(eq("/queue/messages/2"), any(Object.class));
    }

    @Test
    void callEntryIsDeliveredToBothPartiesOnceAndCannotBeTypedByUser() {
        User caller = new User();
        caller.setId(1L);
        User callee = new User();
        callee.setId(2L);
        when(users.findById(1L)).thenReturn(Optional.of(caller));
        when(users.findById(2L)).thenReturn(Optional.of(callee));
        service.handleSignal(new SignalRequest(1L, 2L, "offer", "m=audio 9 RTP", null));
        service.handleSignal(new SignalRequest(2L, 1L, "end-call", null, null));
        service.handleSignal(new SignalRequest(1L, 2L, "end-call", null, null));
        verify(messages, times(1)).save(argThat(entry -> entry.getSender() == caller
                && entry.getReceiver() == callee && entry.getContent().equals("[[worknest:call:v1:audio:declined:0]]")));
        verify(template).convertAndSend(eq("/queue/messages/1"), any(Object.class));
        verify(template).convertAndSend(eq("/queue/messages/2"), any(Object.class));
        assertThrows(BadRequestException.class, () -> service.sendMessage(request("[[worknest:call:v1:audio:ended:9]]")));
    }

    @Test
    void recvOnlyVideoIsVoiceAndNoAnswerIsNotACompletedCall() {
        var calls = new CallHistory(java.time.Clock.systemUTC());
        calls.signal(new SignalRequest(1L, 2L, "offer", "m=audio 9 RTP\na=sendrecv\nm=video 9 RTP\na=recvonly", null));
        assertNull(calls.signal(new SignalRequest(1L, 3L, "end-call", null, null)));
        assertEquals("[[worknest:call:v1:audio:unanswered:0]]",
                calls.signal(new SignalRequest(1L, 2L, "end-call", null, null)).content());
    }

    @Test
    void videoDurationStartsAtAnswerAndSurvivesRenegotiation() {
        var clock = mock(java.time.Clock.class);
        var start = java.time.Instant.EPOCH;
        when(clock.instant()).thenReturn(start, start.plusSeconds(8), start.plusSeconds(10),
                start.plusSeconds(11), start.plusSeconds(23));
        var calls = new CallHistory(clock);
        calls.signal(new SignalRequest(1L, 2L, "offer", "m=video 9 RTP\r\na=sendrecv", null));
        calls.signal(new SignalRequest(2L, 1L, "answer", "answer", null));
        calls.signal(new SignalRequest(1L, 2L, "offer", "restart", null));
        calls.signal(new SignalRequest(2L, 1L, "answer", "answer", null));
        var result = calls.signal(new SignalRequest(2L, 1L, "end-call", null, null));
        assertEquals(1L, result.caller());
        assertEquals("[[worknest:call:v1:video:ended:15]]", result.content());
    }

    private static <T> T eq(T value) {
        return org.mockito.ArgumentMatchers.eq(value);
    }
}
