package com.backend.dto.response.account.freelancer;

import com.backend.entity.child.account.freelancer.Freelancer;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Tham chiếu gọn tới freelancer trong các DTO con (học vấn, kinh nghiệm...).
 * Trước đây các DTO này nhúng nguyên entity Freelancer → API công khai lộ cả
 * user.account.password (mã băm), email và số điện thoại.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class FreelancerRefDTO {
    private Long id;

    public static FreelancerRefDTO of(Freelancer freelancer) {
        return freelancer == null ? null : new FreelancerRefDTO(freelancer.getId());
    }
}
