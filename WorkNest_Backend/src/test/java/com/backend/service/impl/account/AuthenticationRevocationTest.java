package com.backend.service.impl.account;

import com.backend.dto.request.account.IntrospectDTORequest;
import com.backend.entity.child.account.Account;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusAccount;
import com.backend.exception.InvalidTokenException;
import com.backend.repository.AccountRepository;
import com.backend.repository.ClientRepository;
import com.backend.repository.FreelancerRepository;
import com.backend.repository.UserRepository;
import com.backend.service.LoginAttemptGuard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Đăng xuất / đặt lại mật khẩu thu hồi mọi token phát hành trước mốc {@code tokenValidAfter}. */
class AuthenticationRevocationTest {

    AccountRepository accounts;
    AuthenticationServiceImpl service;
    Account account;

    @BeforeEach
    void setUp() {
        accounts = mock(AccountRepository.class);
        service = new AuthenticationServiceImpl(accounts, mock(UserRepository.class), mock(FreelancerRepository.class),
                mock(ClientRepository.class), mock(MfaServiceImpl.class), mock(PasswordEncoder.class),
                new LoginAttemptGuard());
        ReflectionTestUtils.setField(service, "SECRET_KEY", "unit-test-secret-key-at-least-32-bytes-long!!");

        account = new Account();
        account.setId(5L);
        account.setEmail("user@worknest.vn");
        account.setRole(RoleUser.FREELANCER);
        account.setStatus(StatusAccount.ACTIVE);
        when(accounts.findByEmail("user@worknest.vn")).thenReturn(Optional.of(account));
        when(accounts.findById(5L)).thenReturn(Optional.of(account));
        when(accounts.save(any(Account.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    private boolean introspect(String token) throws Exception {
        return service.introspect(IntrospectDTORequest.builder().accessToken(token).build()).getIsValid();
    }

    @Test
    void tokensWorkUntilLogoutThenAreRejected() throws Exception {
        String access = service.generateAccessToken(account);
        String refresh = service.generateRefreshToken(account);
        assertTrue(introspect(access));
        assertNotNull(service.refreshToken(refresh).getAccessToken());

        // Đăng xuất ở giây sau thời điểm cấp token
        service.logout(account);
        account.setTokenValidAfter(LocalDateTime.now().plusSeconds(1));

        InvalidTokenException e = assertThrows(InvalidTokenException.class, () -> introspect(access));
        assertEquals("auth.sessionRevoked", e.getMessage());
        assertThrows(InvalidTokenException.class, () -> service.refreshToken(refresh));
    }

    @Test
    void logoutStoresRevocationTime() {
        LocalDateTime before = LocalDateTime.now().minusSeconds(1);
        service.logout(account);
        assertNotNull(account.getTokenValidAfter());
        assertTrue(account.getTokenValidAfter().isAfter(before));
        verify(accounts).save(account);
    }

    @Test
    void tokenIssuedAfterRevocationIsValid() throws Exception {
        account.setTokenValidAfter(LocalDateTime.now().minusSeconds(5));
        assertTrue(introspect(service.generateAccessToken(account)));
    }

    @Test
    void lockedAccountIsRejected() throws Exception {
        String access = service.generateAccessToken(account);
        account.setStatus(StatusAccount.LOCKED);
        assertThrows(InvalidTokenException.class, () -> introspect(access));
    }
}
