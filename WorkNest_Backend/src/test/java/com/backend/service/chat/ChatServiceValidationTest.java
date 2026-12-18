package com.backend.service.chat;

import com.backend.dto.chat.ChatDto;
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

    private static <T> T eq(T value) {
        return org.mockito.ArgumentMatchers.eq(value);
    }
}
