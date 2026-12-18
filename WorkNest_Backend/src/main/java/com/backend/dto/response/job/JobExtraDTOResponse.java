package com.backend.dto.response.job;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/** Các phần phụ của chi tiết tin tuyển dụng: mốc thanh toán, câu hỏi sàng lọc, tệp đính kèm. */
public final class JobExtraDTOResponse {

    private JobExtraDTOResponse() {
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Milestone {
        private Long id;
        private Integer sortOrder;
        private String title;
        private String description;
        private Integer percent;
        private BigDecimal amount;
        private Integer durationDays;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Question {
        private Long id;
        private Integer sortOrder;
        private String question;
        private boolean required;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    public static class Attachment {
        private Long id;
        private String fileName;
        private String fileUrl;
        private String mimeType;
        private Long sizeBytes;
    }
}
