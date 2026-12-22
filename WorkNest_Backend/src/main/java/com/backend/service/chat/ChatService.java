package com.backend.service.chat;

import lombok.RequiredArgsConstructor;
import com.backend.dto.chat.ChatDto;
import com.backend.dto.chat.WebRTCDto;
import com.backend.entity.child.account.ChatMessage;
import com.backend.entity.child.account.User;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.repository.ChatMessageRepository;
import com.backend.repository.UserRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Set;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ChatService {

    /** Độ dài tối đa một tin nhắn (ký tự). Cột TEXT chứa được, giới hạn để tránh tin rác/payload lớn. */
    static final int MAX_MESSAGE_LENGTH = 5000;

    private final ChatMessageRepository chatMessageRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    /**
     * Người online theo phiên WebSocket (một người có thể mở nhiều kết nối: chat + thông báo, nhiều tab).
     * Bản cũ dùng ArrayList bị nhiều luồng sửa cùng lúc → ArrayIndexOutOfBoundsException.
     */
    private final Map<Long, Set<String>> onlineSessions = new ConcurrentHashMap<>();

    private final CallHistory calls = new CallHistory(java.time.Clock.systemUTC());

    @org.springframework.scheduling.annotation.Scheduled(fixedDelay = 60000)
    public void expireCalls() {
        calls.expire();
    }

    // WebRTC signaling handling
    public WebRTCDto.SignalResponse handleSignal(WebRTCDto.SignalRequest request) {
        User sender = userRepository.findById(request.getSenderId())
                .orElseThrow(() -> new NotFoundException("Sender not found with ID: " + request.getSenderId()));

        User receiver = userRepository.findById(request.getReceiverId())
                .orElseThrow(() -> new NotFoundException("Receiver not found with ID: " + request.getReceiverId()));

        // Create response with sender details
        WebRTCDto.SignalResponse response = new WebRTCDto.SignalResponse(
                sender.getId(),
                com.backend.utils.PersonName.of(sender),
                sender.getImage(),
                receiver.getId(),
                request.getType(),
                request.getSdp(),
                request.getCandidate(),
                LocalDateTime.now().toString()
        );

        CallHistory.Result result = calls.signal(request);
        messagingTemplate.convertAndSend("/queue/call/" + receiver.getId(), response);

        if (result != null) {
            boolean callerEnded = sender.getId().equals(result.caller());
            User caller = callerEnded ? sender : receiver;
            User callee = callerEnded ? receiver : sender;
            ChatMessage entry = new ChatMessage();
            entry.setSender(caller);
            entry.setReceiver(callee);
            entry.setSentAt(LocalDateTime.now());
            entry.setContent(result.content());
            entry.setRead(false);
            // save của Spring Data hoàn tất trước khi phát lịch sử về cả hai thiết bị.
            chatMessageRepository.save(entry);
            ChatDto.MessageResponse message = convertToDto(entry);
            messagingTemplate.convertAndSend("/queue/messages/" + caller.getId(), message);
            messagingTemplate.convertAndSend("/queue/messages/" + callee.getId(), message);
        }

        return response;
    }

    /** Gọi khi một phiên WebSocket đã xác thực kết nối. */
    public void userConnected(Long userId, String sessionId) {
        onlineSessions.computeIfAbsent(userId, k -> ConcurrentHashMap.newKeySet()).add(sessionId);
        messagingTemplate.convertAndSend("/topic/status", userId);
    }

    /** Gọi khi phiên WebSocket đóng; chỉ báo offline khi người đó không còn phiên nào. */
    public void userDisconnected(Long userId, String sessionId) {
        boolean[] wentOffline = {false};
        onlineSessions.computeIfPresent(userId, (k, sessions) -> {
            sessions.remove(sessionId);
            if (sessions.isEmpty()) {
                wentOffline[0] = true;
                return null;
            }
            return sessions;
        });
        if (wentOffline[0]) {
            messagingTemplate.convertAndSend("/topic/status", -userId); // số âm = offline
        }
    }

    /** /app/chat.connect: phát lại trạng thái online (phiên đã được ghi nhận khi CONNECT). */
    public void announceOnline(Long userId) {
        messagingTemplate.convertAndSend("/topic/status", userId);
    }

    public boolean isUserOnline(Long userId) {
        Set<String> sessions = onlineSessions.get(userId);
        return sessions != null && !sessions.isEmpty();
    }

    @Transactional
    public ChatDto.MessageResponse sendMessage(ChatDto.MessageRequest request) {
        String content = request.getContent();
        if (content == null || content.isBlank()) {
            throw new BadRequestException("chat.emptyMessage");
        }
        if (content.length() > MAX_MESSAGE_LENGTH) {
            throw new BadRequestException("chat.messageTooLong");
        }
        if (request.getReceiverId() == null || content.startsWith(CallHistory.PREFIX)) {
            throw new BadRequestException("error.request.invalid");
        }
        User sender = userRepository.findById(request.getSenderId())
                .orElseThrow(() -> new NotFoundException("Sender not found with ID: " + request.getSenderId()));

        User receiver = userRepository.findById(request.getReceiverId())
                .orElseThrow(() -> new NotFoundException("Receiver not found with ID: " + request.getReceiverId()));

        ChatMessage message = new ChatMessage();
        message.setSender(sender);
        message.setReceiver(receiver);
        message.setContent(request.getContent());
        message.setSentAt(LocalDateTime.now());
        message.setRead(false);

        chatMessageRepository.save(message);

        // Create response DTO
        ChatDto.MessageResponse response = convertToDto(message);

        // Send to specific user's queue
        messagingTemplate.convertAndSend("/queue/messages/" + receiver.getId(), response);

        return response;
    }

    @Transactional(readOnly = true)
    public List<ChatDto.MessageResponse> getConversation(Long user1Id, Long user2Id) {
        return chatMessageRepository.findMessagesBetweenUsers(user1Id, user2Id)
                .stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public void markAsRead(Long receiverId, Long senderId) {
        chatMessageRepository.markMessagesAsRead(receiverId, senderId);

        // Notify sender that messages were read
        messagingTemplate.convertAndSend("/queue/read-receipts/" + senderId,
                (Object) Map.of("receiverId", receiverId, "senderId", senderId));
    }

    @Transactional(readOnly = true)
    public List<ChatDto.ConversationSummary> getRecentConversations(Long userId) {
        List<Long> contactIds = chatMessageRepository.findRecentContactIds(userId);

        return contactIds.stream().map(contactId -> {
            User contact = userRepository.findById(contactId)
                    .orElseThrow(() -> new NotFoundException("User not found with ID: " + contactId));

            // Get last message
            List<ChatMessage> messages = chatMessageRepository
                    .findMessagesBetweenUsers(userId, contactId);

            ChatMessage lastMessage = messages.isEmpty() ? null : messages.get(messages.size() - 1);

            // Count unread messages
            int unreadCount = (int) messages.stream()
                    .filter(m -> m.getReceiver().getId().equals(userId) && !m.isRead())
                    .count();

            return new ChatDto.ConversationSummary(
                    contact.getId(),
                    com.backend.utils.PersonName.of(contact),
                    contact.getImage(),
                    lastMessage != null ? lastMessage.getContent() : "",
                    lastMessage != null ? lastMessage.getSentAt() : LocalDateTime.now(),
                    unreadCount,
                    isUserOnline(contactId),
                    isUserOnline(contactId) ? null : "Offline"
            );
        }).collect(Collectors.toList());
    }

    private ChatDto.MessageResponse convertToDto(ChatMessage message) {
        return new ChatDto.MessageResponse(
                message.getId(),
                message.getSender().getId(),
                com.backend.utils.PersonName.of(message.getSender()),
                message.getSender().getImage(),
                message.getReceiver().getId(),
                message.getContent(),
                message.getSentAt(),
                message.isRead()
        );
    }

    public WebRTCDto.SignalResponse handleIceCandidates(WebRTCDto.SignalRequest request) {
        User sender = userRepository.findById(request.getSenderId())
                .orElseThrow(() -> new NotFoundException("Sender not found with ID: " + request.getSenderId()));

        User receiver = userRepository.findById(request.getReceiverId())
                .orElseThrow(() -> new NotFoundException("Receiver not found with ID: " + request.getReceiverId()));

        WebRTCDto.SignalResponse response = new WebRTCDto.SignalResponse(
                sender.getId(),
                com.backend.utils.PersonName.of(sender),
                sender.getImage(),
                receiver.getId(),
                request.getType(),
                request.getSdp(),
                request.getCandidate(),  // Có thể là một array thay vì một candidate
                LocalDateTime.now().toString()
        );

        // Gửi đến người nhận
        messagingTemplate.convertAndSend("/queue/call/" + receiver.getId(), response);
        return response;
    }
}