package com.backend.dto.request.job;

import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
public class FreelancerJobDTORequest {
    private long jobId;
    private long freelancerId;
    private long cvId;

    /** Câu trả lời câu hỏi sàng lọc khi ứng tuyển (tùy chọn; bắt buộc với câu hỏi "required"). */
    private List<ScreeningAnswer> answers;

    @Getter
    @Setter
    @AllArgsConstructor
    @NoArgsConstructor
    public static class ScreeningAnswer {
        private Long questionId;
        private String answer;
    }
}
