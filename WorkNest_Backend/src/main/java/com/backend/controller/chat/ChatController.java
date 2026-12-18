package com.backend.controller.chat;

import com.backend.config.WebSocket.StompAuthChannelInterceptor;
import com.backend.exception.UnauthorizedException;

import com.backend.service.OwnershipGuard;
import lombok.RequiredArgsConstructor;
import com.backend.dto.chat.ChatDto;
import com.backend.dto.chat.ReadMessageRequest;
import com.backend.dto.chat.WebRTCDto;
import com.backend.entity.child.account.User;
import com.backend.exception.NotFoundException;
import com.backend.repository.UserRepository;
import com.backend.service.chat.ChatService;
import com.backend.dto.ResponseObject;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/chat")
public class ChatController {
    private final OwnershipGuard ownershipGuard;


    private final ChatService chatService;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @GetMapping("/conversations/{userId}")
    public ResponseObject<List<ChatDto.ConversationSummary>> getConversations(@PathVariable Long userId) {
        ownershipGuard.user(userId); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        List<ChatDto.ConversationSummary> conversations = chatService.getRecentConversations(userId);
        return ResponseObject.<List<ChatDto.ConversationSummary>>builder()
                .message("Successfully retrieved conversations")
                .status(200)
                .data(conversations)
                .build();
    }

    @GetMapping("/messages/{user1Id}/{user2Id}")
    public ResponseObject<List<ChatDto.MessageResponse>> getMessages(
            @PathVariable Long user1Id,
            @PathVariable Long user2Id) {
        ownershipGuard.userIsOneOf(user1Id, user2Id); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        List<ChatDto.MessageResponse> messages = chatService.getConversation(user1Id, user2Id);
        return ResponseObject.<List<ChatDto.MessageResponse>>builder()
                .message("Successfully retrieved messages")
                .status(200)
                .data(messages)
                .build();
    }

    @PostMapping("/messages/read")
    public ResponseObject<Void> markMessagesAsRead(@RequestBody ReadMessageRequest request) {
        ownershipGuard.user(request.getReceiverId()); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        chatService.markAsRead(request.getReceiverId(), request.getSenderId());
        return ResponseObject.<Void>builder()
                .message("Messages marked as read")
                .status(200)
                .build();
    }

    @PostMapping("/call/signal")
    public ResponseObject<WebRTCDto.SignalResponse> sendSignal(@RequestBody WebRTCDto.SignalRequest request) {
        ownershipGuard.user(request.getSenderId()); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        WebRTCDto.SignalResponse response = chatService.handleSignal(request);
        return ResponseObject.<WebRTCDto.SignalResponse>builder()
                .message("Signal processed successfully")
                .status(200)
                .data(response)
                .build();
    }

    /** userId (users.id) do StompAuthChannelInterceptor gắn khi CONNECT — không tin payload. */
    private static Long sessionUserId(SimpMessageHeaderAccessor headerAccessor) {
        Map<String, Object> session = headerAccessor.getSessionAttributes();
        Object id = session == null ? null : session.get(StompAuthChannelInterceptor.USER_ID);
        if (!(id instanceof Long userId)) {
            throw new UnauthorizedException("Chưa xác thực WebSocket", 401);
        }
        return userId;
    }

    @MessageMapping("/chat.connect")
    public void connect(SimpMessageHeaderAccessor headerAccessor) {
        chatService.announceOnline(sessionUserId(headerAccessor));
    }

    @MessageMapping("/chat.disconnect")
    public void disconnect(SimpMessageHeaderAccessor headerAccessor) {
        // Trạng thái offline được xử lý khi phiên đóng (WebSocketEventHandler), tránh báo offline
        // khi người dùng vẫn còn kết nối khác (tab khác, kênh thông báo).
        sessionUserId(headerAccessor);
    }

    @MessageMapping("/chat.send")
    public ChatDto.MessageResponse sendMessage(@Payload ChatDto.MessageRequest messageRequest,
                                               SimpMessageHeaderAccessor headerAccessor) {
        messageRequest.setSenderId(sessionUserId(headerAccessor));
        return chatService.sendMessage(messageRequest);
    }

    @MessageMapping("/chat.read")
    public void readMessage(@Payload ReadMessageRequest request, SimpMessageHeaderAccessor headerAccessor) {
        // Người đọc chính là người nhận tin
        chatService.markAsRead(sessionUserId(headerAccessor), request.getSenderId());
    }

    @MessageMapping("/chat.signal")
    public WebRTCDto.SignalResponse signal(@Payload WebRTCDto.SignalRequest request,
                                           SimpMessageHeaderAccessor headerAccessor) {
        request.setSenderId(sessionUserId(headerAccessor));
        return chatService.handleSignal(request);
    }


    @MessageMapping("/chat.screenShare")
    public void handleScreenShare(@Payload WebRTCDto.ScreenShareRequest request,
                                  SimpMessageHeaderAccessor headerAccessor) {
        Long senderId = sessionUserId(headerAccessor);
        User sender = userRepository.findById(senderId)
                .orElseThrow(() -> new NotFoundException("Sender not found with ID: " + senderId));

        userRepository.findById(request.getReceiverId())
                .orElseThrow(() -> new NotFoundException("Receiver not found with ID: " + request.getReceiverId()));

        WebRTCDto.SignalResponse response = new WebRTCDto.SignalResponse(
                sender.getId(),
                com.backend.utils.PersonName.of(sender),
                sender.getImage(),
                request.getReceiverId(),
                "screen-share",
                null,
                Map.of("isSharing", request.isSharing()),
                LocalDateTime.now().toString()
        );

        messagingTemplate.convertAndSend("/queue/call/" + request.getReceiverId(), response);
    }
}