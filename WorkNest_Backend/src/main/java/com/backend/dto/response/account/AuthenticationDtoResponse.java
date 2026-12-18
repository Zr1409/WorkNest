package com.backend.dto.response.account;

import lombok.*;
import com.backend.enums.RoleUser;

@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class AuthenticationDtoResponse {
    private Long userId;
    private RoleUser role;
    private Long freelancerId;
    private Long clientId;
    private String accessToken;
    private double lat;
    private double lng;
    private String email;
    private boolean mfaEnabled;
    private Long expiresIn;
    /** Token dài hạn (7 ngày) dùng để xin access token mới qua /auth/refresh-token. */
    private String refreshToken;
}
