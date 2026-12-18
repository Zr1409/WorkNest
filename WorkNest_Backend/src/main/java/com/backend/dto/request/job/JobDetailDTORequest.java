package com.backend.dto.request.job;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.Valid;
import com.backend.enums.ExperienceLevel;
import com.backend.enums.WorkMode;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import com.backend.enums.StatusJob;
import com.backend.enums.TypePayment;

import java.math.BigDecimal;
import java.util.List;


@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class JobDetailDTORequest implements JobPlanDTORequest.Details {
    private String title;
    private String description;
    private String scope;
    private BigDecimal hourWork;
    private Long duration;
    private Boolean jobOpportunity;
    private BigDecimal fromPrice;
    private BigDecimal toPrice;
    private String typePrice;
    private TypePayment typePayment;
    private StatusJob statusJob;
    private Long clientId;
    private Long categoryId;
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
