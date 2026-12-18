package com.backend.dto.response.job;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import com.backend.enums.StatusJob;
import com.backend.enums.TypePayment;

import java.math.BigDecimal;
import java.util.List;
import com.backend.dto.request.job.JobPlanDTORequest;
import com.backend.enums.ExperienceLevel;
import com.backend.enums.WorkMode;
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class JobDetailDTOResponse {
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
    private Long totalApplicants;

    // ---- Chi tiết như thực tế (để nạp vào form sửa tin; KHÔNG dịch) ----
    private String code;
    private WorkMode workMode;
    private String location;
    private ExperienceLevel experienceLevel;
    private Integer hiresNeeded;
    private Integer weeklyHours;
    /** yyyy-MM-dd */
    private String expectedStart;
    private Integer expectedDurationDays;
    private String responsibilities;
    private String requirements;
    private String deliverables;
    private String acceptanceCriteria;
    private String benefits;
    private List<JobPlanDTORequest.Milestone> milestonePlan;
    private List<JobPlanDTORequest.Question> screeningQuestions;
}
