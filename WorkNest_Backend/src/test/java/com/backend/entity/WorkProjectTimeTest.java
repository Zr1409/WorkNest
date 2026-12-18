package com.backend.entity;

import com.backend.entity.child.project.WorkProject;
import com.backend.enums.WorkProjectStatus;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

/** Kiểm tra tính thời gian dự án (không cần DB/Spring). */
class WorkProjectTimeTest {

    private static final LocalDateTime T0 = LocalDateTime.of(2026, 11, 1, 9, 0);

    private WorkProject running() {
        WorkProject p = new WorkProject();
        p.setStatus(WorkProjectStatus.IN_PROGRESS);
        p.setStartDate(T0);
        p.setPlannedEndDate(T0.plusDays(10));
        return p;
    }

    @Test
    void elapsedExcludesFinishedPauses() {
        WorkProject p = running();
        p.setTotalPausedSeconds(Duration.ofDays(2).getSeconds());
        assertEquals(Duration.ofDays(3), p.elapsedWorkingDuration(T0.plusDays(5)));
    }

    @Test
    void elapsedExcludesOngoingPause() {
        WorkProject p = running();
        p.setStatus(WorkProjectStatus.PAUSED);
        p.setPausedAt(T0.plusDays(4));
        assertEquals(Duration.ofDays(4), p.elapsedWorkingDuration(T0.plusDays(6)));
    }

    @Test
    void remainingFreezesWhilePaused() {
        WorkProject p = running();
        p.setStatus(WorkProjectStatus.PAUSED);
        p.setPausedAt(T0.plusDays(4));
        assertEquals(Duration.ofDays(6), p.remainingDuration(T0.plusDays(20)));
        assertFalse(p.isOverdue(T0.plusDays(20)), "Dự án tạm dừng không bị tính là quá hạn");
    }

    @Test
    void overdueWhenRunningPastDeadline() {
        WorkProject p = running();
        assertTrue(p.isOverdue(T0.plusDays(11)));
        assertFalse(p.isOverdue(T0.plusDays(9)));
    }

    @Test
    void terminalProjectHasNoRemaining() {
        WorkProject p = running();
        p.setStatus(WorkProjectStatus.COMPLETED);
        p.setActualEndDate(T0.plusDays(8));
        assertNull(p.remainingDuration(T0.plusDays(20)));
        assertEquals(Duration.ofDays(8), p.elapsedWorkingDuration(T0.plusDays(20)));
    }

    @Test
    void notStartedHasNoElapsed() {
        WorkProject p = new WorkProject();
        assertEquals(Duration.ZERO, p.elapsedWorkingDuration(T0));
    }

    @Test
    void transitionRules() {
        assertTrue(WorkProjectStatus.NOT_STARTED.canTransitionTo(WorkProjectStatus.IN_PROGRESS));
        assertTrue(WorkProjectStatus.IN_PROGRESS.canTransitionTo(WorkProjectStatus.PAUSED));
        assertTrue(WorkProjectStatus.PAUSED.canTransitionTo(WorkProjectStatus.IN_PROGRESS));
        assertTrue(WorkProjectStatus.PENDING_ACCEPTANCE.canTransitionTo(WorkProjectStatus.COMPLETED));
        assertFalse(WorkProjectStatus.IN_PROGRESS.canTransitionTo(WorkProjectStatus.COMPLETED),
                "Không được hoàn thành khi chưa qua nghiệm thu");
        assertFalse(WorkProjectStatus.PAUSED.canTransitionTo(WorkProjectStatus.PENDING_ACCEPTANCE));
        assertFalse(WorkProjectStatus.COMPLETED.canTransitionTo(WorkProjectStatus.IN_PROGRESS));
        assertFalse(WorkProjectStatus.PAUSED.isActive(), "Tạm dừng không tính là đang hoạt động");
    }
}
