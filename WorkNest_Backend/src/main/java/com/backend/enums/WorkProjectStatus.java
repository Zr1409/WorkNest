package com.backend.enums;

import java.util.EnumSet;
import java.util.Set;

/**
 * Trạng thái dự án thực tế (bảng work_projects) và các bước chuyển hợp lệ.
 *
 * <pre>
 * NOT_STARTED ──▶ IN_PROGRESS ──▶ PENDING_ACCEPTANCE ──▶ COMPLETED
 *      │              │  ▲               │
 *      │              ▼  │               ▼
 *      │            PAUSED          IN_PROGRESS (yêu cầu sửa)
 *      ▼
 * CANCELLED  (từ mọi trạng thái chưa kết thúc)
 * EXPIRED    (hệ thống đánh dấu khi quá hạn mà chưa bắt đầu)
 * </pre>
 */
public enum WorkProjectStatus {
    NOT_STARTED,
    IN_PROGRESS,
    PAUSED,
    PENDING_ACCEPTANCE,
    COMPLETED,
    CANCELLED,
    EXPIRED;

    /** Trạng thái đã kết thúc, không chuyển tiếp được nữa. */
    public boolean isTerminal() {
        return this == COMPLETED || this == CANCELLED || this == EXPIRED;
    }

    /** Dự án đang tính thời gian thực hiện (tạm dừng KHÔNG được tính là đang hoạt động). */
    public boolean isActive() {
        return this == IN_PROGRESS || this == PENDING_ACCEPTANCE;
    }

    public Set<WorkProjectStatus> allowedNext() {
        return switch (this) {
            case NOT_STARTED -> EnumSet.of(IN_PROGRESS, CANCELLED, EXPIRED);
            case IN_PROGRESS -> EnumSet.of(PAUSED, PENDING_ACCEPTANCE, CANCELLED);
            case PAUSED -> EnumSet.of(IN_PROGRESS, CANCELLED);
            case PENDING_ACCEPTANCE -> EnumSet.of(COMPLETED, IN_PROGRESS, CANCELLED);
            case COMPLETED, CANCELLED, EXPIRED -> EnumSet.noneOf(WorkProjectStatus.class);
        };
    }

    public boolean canTransitionTo(WorkProjectStatus next) {
        return next != null && allowedNext().contains(next);
    }
}
