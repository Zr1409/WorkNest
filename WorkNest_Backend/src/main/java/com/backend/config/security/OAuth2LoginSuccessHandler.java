package com.backend.config.security;

import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import com.backend.dto.response.account.AccountDTOResponse;
import com.backend.entity.child.account.Account;
import com.backend.enums.StatusAccount;
import com.backend.repository.AccountRepository;
import com.backend.service.impl.account.AccountServiceImpl;
import com.backend.service.impl.account.AuthenticationServiceImpl;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Component
@RequiredArgsConstructor
public class OAuth2LoginSuccessHandler extends SimpleUrlAuthenticationSuccessHandler {
    private final AccountRepository accountRepository;
    private final AuthenticationServiceImpl authenticationService;
    private final AccountServiceImpl accountServiceImpl;
    private final OAuthHandoffService oAuthHandoffService;
    @Value("${ui.url}")
    private String urlUI;

    @Override
    public void onAuthenticationSuccess(HttpServletRequest request, HttpServletResponse response,
                                        Authentication authentication) throws IOException, ServletException {
        OAuth2User oauthUser = (OAuth2User) authentication.getPrincipal();

        String registrationId = ((OAuth2AuthenticationToken) SecurityContextHolder.getContext().getAuthentication())
                .getAuthorizedClientRegistrationId();

        String email = extractEmail(registrationId, oauthUser);

        // Google cho biết email đã xác minh hay chưa; chưa thì không được vào tài khoản trùng email
        if (email == null || email.isBlank()
                || "google".equals(registrationId) && !Boolean.parseBoolean(String.valueOf((Object) oauthUser.getAttribute("email_verified")))) {
            response.sendRedirect(urlUI + "/login?error=oauth-no-email");
            return;
        }
        Optional<Account> accountOpt = accountRepository.findByEmail(email);

        if (accountOpt.isPresent()) {
            Account account = accountOpt.get();

            if (account.getStatus() != null && account.getStatus().equals(StatusAccount.LOCKED)) {
                String redirectUrl = urlUI + "/banned-account-callback";
                response.sendRedirect(redirectUrl);
                return;
            }

            if (account.getRole() == null) {
                redirectToChooseRole(response, email);
                return;
            }

            try {
                // Không đưa token lên URL: chỉ gửi mã dùng một lần (60 giây); frontend đổi mã qua POST.
                // Tài khoản bật 2FA nhận về yêu cầu nhập mã thay vì token.
                Object loginResult = authenticationService.loginAfterOAuth(account);
                String code = oAuthHandoffService.issueLoginCode(loginResult);
                response.sendRedirect(urlUI + "/oauth2-callback?code=" + code);
            } catch (Exception e) {
                log.error("OAuth2 login failed for account {}", account.getId(), e);
                response.sendRedirect(urlUI + "/login?error=oauth-failed");
            }
        } else {
            try {
                AccountDTOResponse accountDTOResponse = accountServiceImpl.handleOAuth2Register(oauthUser);
                redirectToChooseRole(response, accountDTOResponse.getEmail());
            } catch (Exception e) {
                log.error("OAuth2 registration failed", e);
                String redirectUrl = urlUI + "/login?error=registration-failed";
                response.sendRedirect(redirectUrl);
            }
        }
    }

    /** Vé chọn vai trò gắn với email vừa được Google/GitHub xác thực (choose-role không còn tin email do client gửi). */
    private void redirectToChooseRole(HttpServletResponse response, String email) throws IOException {
        String ticket = oAuthHandoffService.issueRoleTicket(email);
        response.sendRedirect(urlUI + "/choose-role?ticket=" + ticket
                + "&email=" + URLEncoder.encode(email, StandardCharsets.UTF_8));
    }

    private String extractEmail(String registrationId, OAuth2User oauthUser) {
        String email = null;

        if ("google".equals(registrationId)) {
            email = oauthUser.getAttribute("email");
        } else if ("facebook".equals(registrationId)) {
            email = oauthUser.getAttribute("id") + "@facebook.com";
        } else if ("github".equals(registrationId)) {
            email = oauthUser.getAttribute("email");

            if (email == null) {
                Object emailsObj = oauthUser.getAttribute("emails");

                if (emailsObj instanceof List) {
                    List<?> emails = (List<?>) emailsObj;
                    if (!emails.isEmpty() && emails.get(0) instanceof Map) {
                        Map<?, ?> firstEmail = (Map<?, ?>) emails.get(0);
                        email = (String) firstEmail.get("email");
                    }
                }
            }

            if (email == null) {
                String login = oauthUser.getAttribute("login");
                if (login != null) {
                    email = login + "@github.user";
                }
            }
        }

        return email;
    }
}