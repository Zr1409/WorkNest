package com.backend.controller.notify;

import com.backend.service.OwnershipGuard;

import com.backend.entity.child.notify.Notification;
import lombok.RequiredArgsConstructor;
import com.backend.service.impl.notify.NotifyService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotifyController {
    private final OwnershipGuard ownershipGuard;


    private final NotifyService notificationService;

    @PostMapping("/send")
    public ResponseEntity<Void> sendNotification(String message, String url
    ) {
        notificationService.sendNotification(3L, message, url);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/{userId}")
    public ResponseEntity<List<Notification>> getNotifications(@PathVariable Long userId) {
        ownershipGuard.user(userId); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        return ResponseEntity.ok(notificationService.getUserNotifications(userId));
    }

    @PostMapping("/read/{notificationId}")
    public ResponseEntity<Void> markAsRead(@PathVariable Long notificationId) {
        ownershipGuard.notification(notificationId); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        notificationService.markAsRead(notificationId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/read-all/{userId}")
    public ResponseEntity<Void> markAllAsRead(@PathVariable Long userId) {
        ownershipGuard.user(userId); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        notificationService.markAllAsRead(userId);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/unread-count/{userId}")
    public ResponseEntity<Long> getUnreadCount(@PathVariable Long userId) {
        ownershipGuard.user(userId); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        return ResponseEntity.ok(notificationService.countUnreadNotifications(userId));
    }
}