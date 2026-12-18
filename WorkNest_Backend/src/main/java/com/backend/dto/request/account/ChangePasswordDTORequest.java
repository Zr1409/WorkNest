package com.backend.dto.request.account;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

@Data
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class ChangePasswordDTORequest {

    // Không bắt buộc: backend lấy email từ token đăng nhập
    @Email
    private String email;
    // Được để trống khi tài khoản Google đặt mật khẩu lần đầu (AccountServiceImpl.changePassword xử lý)
    private String currentPassword;

    @NotBlank(message = "New password is required")
    @Size(min = 6, message = "Password must be at least 6 characters")
    private String newPassword;
}
