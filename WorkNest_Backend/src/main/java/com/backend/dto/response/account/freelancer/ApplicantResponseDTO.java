package com.backend.dto.response.account.freelancer;

import lombok.*;
import com.backend.enums.StatusFreelancerJob;

import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@AllArgsConstructor
public class ApplicantResponseDTO {
    private Long id;
    private String firstName;
    private String lastName;
    private String email;
    private String image;
    private String position;
    private LocalDateTime appliedDate;
    private StatusFreelancerJob status;
    private double rating;
    private Long freelancerId;
    private Long jobId;
    private String jobTitle;
    private Long appointmentId;
    private long cvId;
    private String cvURL;
    private Double clientReviewRating;
    private String clientReviewNote;

    /** Câu trả lời câu hỏi sàng lọc của ứng viên (theo thứ tự câu hỏi). */
    private java.util.List<ScreeningAnswerView> screeningAnswers;

    @Getter
    @AllArgsConstructor
    public static class ScreeningAnswerView {
        private Long questionId;
        private String question;
        private Boolean required;
        private String answer;
    }
}
