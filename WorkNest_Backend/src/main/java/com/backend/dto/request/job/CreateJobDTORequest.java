package com.backend.dto.request.job;
import jakarta.validation.Valid;
import com.backend.enums.ExperienceLevel;
import com.backend.enums.WorkMode;

import jakarta.validation.constraints.*;
import lombok.*;
import com.backend.enums.StatusJob;
import com.backend.enums.TypePayment;

import java.math.BigDecimal;
import java.util.List;

@Getter
@Setter
@Builder
@NoArgsConstructor  // Jackson 3 cần constructor rỗng để đọc JSON
@AllArgsConstructor
public class CreateJobDTORequest implements JobPlanDTORequest.Details {
    @NotBlank(message = "Title cannot be blank")
    @Size(max = 255, message = "Title must be less than 255 characters")
    private String title;

    @NotBlank(message = "Description cannot be blank")
    private String description;

    @NotBlank(message = "Scope cannot be blank")
    private String scope;

    @NotNull(message = "Hour work cannot be null")
    @Positive(message = "Hour work must be greater than 0")
    private BigDecimal hourWork;

    @NotNull(message = "Duration cannot be null")
    @Positive(message = "Duration must be greater than 0")
    private Long duration;

    @NotNull(message = "Job opportunity cannot be null")
    private Boolean jobOpportunity;

    @NotNull(message = "From price cannot be null")
    @PositiveOrZero(message = "From price must be 0 or greater")
    private BigDecimal fromPrice;

    @NotNull(message = "To price cannot be null")
    @PositiveOrZero(message = "To price must be 0 or greater")
    private BigDecimal toPrice;

    @NotBlank(message = "Type price cannot be blank")
    private String typePrice;

    @NotNull(message = "Type payment cannot be null")
    private TypePayment typePayment;

    @NotNull(message = "Status job cannot be null")
    private StatusJob statusJob;

    @NotNull(message = "Client ID cannot be null")
    @Positive(message = "Client ID must be greater than 0")
    private Long clientId;

    @NotNull(message = "Category ID cannot be null")
    @Positive(message = "Category ID must be greater than 0")
    private Long categoryId;

    @NotNull(message = "Skill ID cannot be null")
    private List<Long> skillId;

    // ---- Chi tiết như thực tế (tùy chọn) ----
    private WorkMode workMode;
    @Size(max = 255, message = "Địa điểm tối đa 255 ký tự")
    private String location;
    private ExperienceLevel experienceLevel;
    @Min(value = 1, message = "Số người cần tuyển tối thiểu 1")
    private Integer hiresNeeded;
    @Min(value = 1, message = "Số giờ mỗi tuần tối thiểu 1")
    @Max(value = 168, message = "Số giờ mỗi tuần tối đa 168")
    private Integer weeklyHours;
    /** Ngày bắt đầu dự kiến yyyy-MM-dd. */
    @Pattern(regexp = "^$|^[0-9]{4}-[0-9]{2}-[0-9]{2}$", message = "Ngày bắt đầu phải có dạng yyyy-MM-dd")
    private String expectedStart;
    @Min(value = 1, message = "Thời lượng dự kiến tối thiểu 1 ngày")
    private Integer expectedDurationDays;
    private String responsibilities;
    private String requirements;
    private String deliverables;
    private String acceptanceCriteria;
    private String benefits;
    @Valid
    @Size(max = JobPlanDTORequest.MAX_MILESTONES, message = "Tối đa 10 mốc")
    private List<JobPlanDTORequest.Milestone> milestonePlan;
    @Valid
    @Size(max = JobPlanDTORequest.MAX_QUESTIONS, message = "Tối đa 10 câu hỏi")
    private List<JobPlanDTORequest.Question> screeningQuestions;
}
