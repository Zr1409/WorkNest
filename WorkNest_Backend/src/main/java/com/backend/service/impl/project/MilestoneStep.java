package com.backend.service.impl.project;

import com.backend.entity.child.project.WorkProjectMilestone;
import com.backend.entity.child.project.WorkProjectTask;

import java.time.LocalDateTime;
import java.util.Locale;

/** Hai tên dành riêng trong từng mốc, tương thích với các công việc mẫu đã lưu. */
enum MilestoneStep {
    EXECUTION("Thực hiện"), REVIEW("Rà soát");

    private final String label;

    MilestoneStep(String label) {
        this.label = label;
    }

    private String title(WorkProjectMilestone milestone) {
        String title = label + ": " + milestone.getTitle().toLowerCase(Locale.ROOT);
        return title.codePointCount(0, title.length()) <= 255 ? title : label;
    }

    static MilestoneStep of(WorkProjectTask task) {
        if (task.getMilestone() == null) return null;
        for (var step : values()) {
            if (step.title(task.getMilestone()).equalsIgnoreCase(task.getTitle())) return step;
        }
        return null;
    }

    WorkProjectTask create(WorkProjectMilestone milestone) {
        var project = milestone.getWorkProject();
        var task = new WorkProjectTask();
        task.setWorkProject(project);
        task.setMilestone(milestone);
        task.setTitle(title(milestone));
        task.setDueDate(milestone.getDueDate());
        task.setAssignee(this == REVIEW ? project.getClient().getUser() : project.getFreelancer().getUser());
        task.setSortOrder(2 * milestone.getSortOrder() - (this == EXECUTION ? 1 : 0));
        return task;
    }

    void sync(WorkProjectTask task, LocalDateTime time) {
        WorkProjectTask.Status next = switch (task.getMilestone().getStatus()) {
            case APPROVED -> WorkProjectTask.Status.DONE;
            case SUBMITTED -> this == REVIEW ? WorkProjectTask.Status.IN_REVIEW : WorkProjectTask.Status.DONE;
            case IN_PROGRESS -> this == REVIEW ? WorkProjectTask.Status.TODO : WorkProjectTask.Status.IN_PROGRESS;
            case REJECTED, PENDING -> WorkProjectTask.Status.TODO;
        };
        if (task.getStatus() == next) return;
        task.setStatus(next);
        task.setCompletedAt(next == WorkProjectTask.Status.DONE ? time : null);
    }
}
