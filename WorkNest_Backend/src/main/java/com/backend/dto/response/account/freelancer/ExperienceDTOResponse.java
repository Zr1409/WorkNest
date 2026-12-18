package com.backend.dto.response.account.freelancer;

import lombok.*;

import java.time.LocalDate;

@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
public class ExperienceDTOResponse {
    private Long id;
    private String companyName;
    private String position;
    private LocalDate startDate;
    private LocalDate endDate;
    private String description;
    private String status;
    /** Chỉ id (không nhúng entity: tránh lộ tài khoản/mật khẩu qua API công khai). */
    private FreelancerRefDTO freelancer;
}
