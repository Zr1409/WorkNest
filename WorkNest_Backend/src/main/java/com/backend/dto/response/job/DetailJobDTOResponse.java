package com.backend.dto.response.job;

import lombok.Getter;
import lombok.Setter;
import com.backend.enums.ScopeJob;
import com.backend.enums.StatusJob;

import java.math.BigDecimal;
import java.util.Date;
import java.util.List;

@Getter
@Setter
public class DetailJobDTOResponse {
    private Long id;
    private String title;
    private String companyName;
    private String companyImage;
    private String companyAddress;
    private Long clientId;
    private String firstName;
    private String lastName;
    private String type;
    private BigDecimal hourWork;
    private BigDecimal fromPrice;
    private BigDecimal toPrice;
    private String description;
    private List<String> skillNames;
    private StatusJob status;
    private Long totalApplicants;
    private Long duration;
    private ScopeJob scope;
    private boolean jobOpportunity;
    private Date endDate;
    private long remainingTimeInHours;
    private String remainingTimeFormatted;
    private Date createdAt;
    private String createdTimeFormatted;
    private Long totalViews;

    // ----- Chi tiết bổ sung (V1 2026-11) -----
    private String code;
    private com.backend.enums.WorkMode workMode;
    private String location;
    private com.backend.enums.ExperienceLevel experienceLevel;
    private Integer hiresNeeded;
    private Integer weeklyHours;
    private Date expectedStartDate;
    private Integer expectedDurationDays;
    private String responsibilities;
    private String requirements;
    private String deliverables;
    private String acceptanceCriteria;
    private String benefits;
    private List<JobExtraDTOResponse.Milestone> milestones;
    private List<JobExtraDTOResponse.Question> screeningQuestions;
    private List<JobExtraDTOResponse.Attachment> attachments;
}
