package com.backend.config.WebSocket;


import lombok.RequiredArgsConstructor;
import com.backend.service.chat.ChatService;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionConnectedEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.util.Map;

@Component
@RequiredArgsConstructor
public class WebSocketEventHandler {

    private final ChatService chatService;

    //    @EventListener
//    public void handleWebSocketConnectListener(SessionConnectedEvent event) {
//        StompHeaderAccessor headerAccessor = StompHeaderAccessor.wrap(event.getMessage());
//        Long userId = (Long) headerAccessor.getSessionAttributes().get("userId");
//        System.out.println("userId" + userId);
//        if (userId != null) {
//            chatService.userConnected(userId);
//        }
//    }
    @EventListener
    public void handleWebSocketConnectListener(SessionConnectedEvent event) {
        StompHeaderAccessor headerAccessor = StompHeaderAccessor.wrap(event.getMessage());
        Map<String, Object> sessionAttributes = headerAccessor.getSessionAttributes();
        // CONNECTED (CONNECT_ACK) có thể không mang thuộc tính phiên: lấy từ frame CONNECT gốc
        if (sessionAttributes == null
                && headerAccessor.getHeader(SimpMessageHeaderAccessor.CONNECT_MESSAGE_HEADER) instanceof Message<?> connect) {
            sessionAttributes = SimpMessageHeaderAccessor.getSessionAttributes(connect.getHeaders());
        }
        Long userId = null;
        if (sessionAttributes != null) {
            userId = (Long) sessionAttributes.get("userId");
        }
        if (userId != null) {
            chatService.userConnected(userId, headerAccessor.getSessionId());
        }
    }

    @EventListener
    public void handleWebSocketDisconnectListener(SessionDisconnectEvent event) {
        StompHeaderAccessor headerAccessor = StompHeaderAccessor.wrap(event.getMessage());
        Map<String, Object> attrs = headerAccessor.getSessionAttributes();
        Long userId = attrs == null ? null : (Long) attrs.get("userId");
        if (userId != null) {
            chatService.userDisconnected(userId, headerAccessor.getSessionId());
        }
    }
}