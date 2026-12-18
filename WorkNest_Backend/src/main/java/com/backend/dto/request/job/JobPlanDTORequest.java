package com.backend.dto.request.job;

import com.backend.enums.ExperienceLevel;
import com.backend.enums.WorkMode;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

/**
 * Phần "chi tiết như thực tế" của một tin tuyển dụng, dùng chung cho đăng mới và cập nhật.
 * Mọi trường đều tùy chọn để tin cũ (chỉ có các trường cơ bản) vẫn lưu được.
 */
public final class JobPlanDTORequest {

    private JobPlanDTORequest() {
    }

    /** Getter chung mà CreateJobDTORequest và JobDetailDTORequest cùng có. */
    public interface Details {
        WorkMode getWorkMode();

        String getLocation();

        ExperienceLevel getExperienceLevel();

        Integer getHiresNeeded();

        Integer getWeeklyHours();

        /** Ngày bắt đầu dự kiến, dạng yyyy-MM-dd. */
        String getExpectedStart();

        Integer getExpectedDurationDays();

        String getResponsibilities();

        String getRequirements();

        String getDeliverables();

        String getAcceptanceCriteria();

        String getBenefits();

        List<Milestone> getMilestonePlan();

        List<Question> getScreeningQuestions();
    }

    /** Một mốc thanh toán/bàn giao dự kiến. */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Milestone {
        @NotBlank(message = "Tên mốc không được để trống")
        @Size(max = 255)
        private String title;

        private String description;

        @Min(value = 0, message = "Tỷ lệ mốc từ 0 đến 100")
        @Max(value = 100, message = "Tỷ lệ mốc từ 0 đến 100")
        private Integer percent;

        @PositiveOrZero(message = "Số tiền mốc không được âm")
        private BigDecimal amount;

        @Min(value = 1, message = "Thời lượng mốc tối thiểu 1 ngày")
        private Integer durationDays;
    }

    /** Một câu hỏi sàng lọc ứng viên. */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Question {
        @NotBlank(message = "Câu hỏi không được để trống")
        @Size(max = 1000)
        private String question;

        private Boolean required = Boolean.TRUE;
    }

    public static final int MAX_MILESTONES = 10;
    public static final int MAX_QUESTIONS = 10;
}
