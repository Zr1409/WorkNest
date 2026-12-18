package com.backend.service.impl.account;

import com.backend.dto.request.account.AuthenticationDTORequest;
import com.backend.dto.request.account.MfaLoginVerificationRequest;
import com.backend.dto.response.account.MfaChallengeResponse;
import com.backend.entity.child.account.Account;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusAccount;
import com.backend.exception.AuthenticationException;
import com.backend.repository.AccountRepository;
import com.backend.repository.ClientRepository;
import com.backend.repository.FreelancerRepository;
import com.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/** Mã MFA 6 chữ số không được dò thử vô hạn trong một phiên đăng nhập. */
class AuthenticationMfaAttemptsTest {

    @Test
    void sessionIsDroppedAfterTooManyWrongCodes() throws Exception {
        AccountRepository accounts = mock(AccountRepository.class);
        MfaServiceImpl mfa = mock(MfaServiceImpl.class);
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        AuthenticationServiceImpl service = new AuthenticationServiceImpl(accounts, mock(UserRepository.class),
                mock(FreelancerRepository.class), mock(ClientRepository.class), mfa, encoder,
                new com.backend.service.LoginAttemptGuard());
        ReflectionTestUtils.setField(service, "SECRET_KEY", "unit-test-secret-key-at-least-32-bytes-long!!");

        Account account = new Account();
        account.setId(1L);
        account.setEmail("mfa@worknest.vn");
        account.setPassword("hash");
        account.setStatus(StatusAccount.ACTIVE);
        account.setRole(RoleUser.CLIENT);
        account.setMfaEnabled(true);
        when(accounts.getByEmail("mfa@worknest.vn")).thenReturn(Optional.of(account));
        when(encoder.matches(any(), any())).thenReturn(true);
        when(mfa.verifyCodeDuringAuthentication(anyString(), anyString())).thenReturn(false);

        AuthenticationDTORequest login = new AuthenticationDTORequest();
        login.setEmail("mfa@worknest.vn");
        login.setPassword("x");
        MfaChallengeResponse challenge = (MfaChallengeResponse) service.authenticate(login);

        MfaLoginVerificationRequest wrong = MfaLoginVerificationRequest.builder()
                .email("mfa@worknest.vn").tempToken(challenge.getTempToken()).mfaCode("000000").build();

        for (int i = 0; i < AuthenticationServiceImpl.MFA_MAX_ATTEMPTS; i++) {
            AuthenticationException e = assertThrows(AuthenticationException.class, () -> service.verifyMfaAndLogin(wrong));
            assertEquals("auth.mfa.invalidCode", e.getMessage());
        }
        AuthenticationException tooMany = assertThrows(AuthenticationException.class, () -> service.verifyMfaAndLogin(wrong));
        assertEquals("auth.mfa.tooManyAttempts", tooMany.getMessage());

        // Phiên đã bị hủy: kể cả mã đúng cũng phải đăng nhập lại
        when(mfa.verifyCodeDuringAuthentication(anyString(), anyString())).thenReturn(true);
        AuthenticationException gone = assertThrows(AuthenticationException.class, () -> service.verifyMfaAndLogin(wrong));
        assertEquals("auth.mfa.sessionNotFound", gone.getMessage());
        verify(mfa, times(AuthenticationServiceImpl.MFA_MAX_ATTEMPTS)).verifyCodeDuringAuthentication(anyString(), anyString());
    }
}
