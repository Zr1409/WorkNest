package com.backend.controller.account;

import com.nimbusds.jose.JOSEException;
import lombok.RequiredArgsConstructor;
import com.backend.dto.ResponseObject;
import com.backend.dto.request.account.AuthenticationDTORequest;
import com.backend.dto.request.account.IntrospectDTORequest;
import com.backend.dto.request.account.MfaLoginVerificationRequest;
import com.backend.dto.response.account.AuthenticationDtoResponse;
import com.backend.dto.response.account.IntrospectDtoResponse;
import com.backend.dto.response.account.MfaChallengeResponse;
import com.backend.dto.response.account.RefreshTokenDTOResponse;
import com.backend.service.impl.account.AuthenticationServiceImpl;
import org.springframework.web.bind.annotation.*;
import com.backend.config.security.OAuthHandoffService;
import com.backend.exception.AuthenticationException;
import java.util.Map;

import jakarta.validation.Valid;
import java.text.ParseException;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthenticationServiceImpl authenticationService;
    private final OAuthHandoffService oAuthHandoffService;
    private final com.backend.service.CurrentUserService currentUserService;

    /** Ai đang đăng nhập và vai trò thật trong DB. Không trả token. */
    @GetMapping("/me")
    public ResponseObject<AuthenticationDtoResponse> me() {
        return ResponseObject.<AuthenticationDtoResponse>builder()
                .message("Current session")
                .status(200)
                .data(authenticationService.session(currentUserService.requireCurrentUser()))
                .build();
    }

    /**
     * Đăng xuất mọi thiết bị: thu hồi mọi access/refresh token đã cấp cho tài khoản đang đăng nhập.
     * Cần Bearer token hợp lệ; gọi lại khi đã đăng xuất sẽ nhận 401 (token đã bị thu hồi).
     */
    @PostMapping("/logout")
    public ResponseObject<Void> logout() {
        authenticationService.logout(currentUserService.requireCurrentUser().account());
        return ResponseObject.<Void>builder()
                .message("Logout successful")
                .status(200)
                .build();
    }

    @PostMapping("/login")
    public ResponseObject<?> authenticate(@Valid @RequestBody AuthenticationDTORequest request) throws JOSEException {
        Object response = authenticationService.authenticate(request);

        if (response instanceof MfaChallengeResponse) {
            // Yêu cầu xác thực 2FA
            return ResponseObject.builder()
                    .message("Requires 2FA verification")
                    .status(200)
                    .data(response)
                    .build();
        } else {
            return ResponseObject.builder()
                    .message("Login successful")
                    .status(200)
                    .data(response)
                    .build();
        }
    }
    @PostMapping("/verify-mfa")
    public ResponseObject<AuthenticationDtoResponse> verifyMfaAndLogin(@Valid @RequestBody MfaLoginVerificationRequest request) throws JOSEException {
        AuthenticationDtoResponse response = authenticationService.verifyMfaAndLogin(request);

        return ResponseObject.<AuthenticationDtoResponse>builder()
                .message("Login successful")
                .status(200)
                .data(response)
                .build();
    }
    /**
     * Đổi mã dùng một lần (do OAuth2LoginSuccessHandler cấp, sống 60 giây) lấy kết quả đăng nhập Google/GitHub:
     * token như /login, hoặc yêu cầu nhập mã 2FA (requiresMfa = true) nếu tài khoản đã bật 2FA.
     */
    @PostMapping("/oauth2/exchange")
    public ResponseObject<?> exchangeOAuthCode(@RequestBody Map<String, String> body) {
        Object result = oAuthHandoffService.consumeLoginCode(body == null ? null : body.get("code"))
                .orElseThrow(() -> new AuthenticationException("auth.oauth.invalidCode"));
        return ResponseObject.builder()
                .message(result instanceof MfaChallengeResponse ? "Requires 2FA verification" : "Login successful")
                .status(200)
                .data(result)
                .build();
    }

    @PostMapping("/refresh-token")
    public ResponseObject<RefreshTokenDTOResponse> refreshToken(@RequestParam String refreshToken) throws JOSEException, ParseException {
        RefreshTokenDTOResponse response = authenticationService.refreshToken(refreshToken);
        return ResponseObject.<RefreshTokenDTOResponse>builder()
                .message("Refresh token successful")
                .status(200)
                .data(response)
                .build();
    }

    @PostMapping("/introspect")
    public ResponseObject<IntrospectDtoResponse> introspect(@RequestBody IntrospectDTORequest accessToken) throws JOSEException, ParseException {
        IntrospectDtoResponse response = authenticationService.introspect(accessToken);
        return ResponseObject.<IntrospectDtoResponse>builder()
                .message("Introspect token successful")
                .status(200)
                .data(response)
                .build();
    }
}
