package com.backend.entity.child.account.client;

import com.backend.entity.AbstractEntity;
import com.backend.entity.child.account.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
/** Lịch sử thay đổi lịch hẹn. */
@Entity
@Table(name = "appointment_history")
@Getter
@Setter
@NoArgsConstructor
public class AppointmentHistory extends AbstractEntity<Long> {
    public enum Action { CREATED, UPDATED, RESCHEDULED, CONFIRMED, DECLINED, CANCELLED, COMPLETED }

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "appointment_id", nullable = false)
    private Appointment appointment;

    @Enumerated(EnumType.STRING)
    @Column(name = "action", nullable = false)
    private Action action;

    @Column(name = "old_start_time")
    private LocalDateTime oldStartTime;

    @Column(name = "new_start_time")
    private LocalDateTime newStartTime;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "changed_by")
    private User changedBy;

    @Column(name = "note", length = 500)
    private String note;

    @org.hibernate.annotations.CreationTimestamp

    @Column(name = "changed_at", nullable = false, updatable = false)
    private LocalDateTime changedAt;
}
