package com.backend.config.security;

import com.backend.controller.account.AccountController;
import com.backend.dto.response.account.MfaChallengeResponse;
import com.backend.entity.child.account.Account;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusAccount;
import com.backend.exception.AuthenticationException;
import com.backend.repository.AccountRepository;
import com.backend.repository.ClientRepository;
import com.backend.repository.FreelancerRepository;
import com.backend.repository.UserRepository;
import com.backend.service.impl.account.AccountServiceImpl;
import com.backend.service.impl.account.AuthenticationServiceImpl;
import com.backend.service.impl.account.MfaServiceImpl;
import com.backend.service.intf.account.AccountService;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/**
 * Đăng nhập Google/GitHub:
 * - không được bỏ qua 2FA,
 * - mã chuyển giao chỉ dùng một lần,
 * - /account/choose-role không cho chiếm tài khoản người khác bằng cách chỉ biết email.
 */
class OAuthHandoffSecurityTest {

    private static Account account(String email, RoleUser role, boolean mfa) {
        Account a = new Account();
        a.setId(7L);
        a.setEmail(email);
        a.setStatus(StatusAccount.ACTIVE);
        a.setRole(role);
        a.setMfaEnabled(mfa);
        return a;
    }

    @Test
    void loginCodeAndRoleTicketAreSingleUse() {
        OAuthHandoffService handoff = new OAuthHandoffService();

        String code = handoff.issueLoginCode("result");
        assertTrue(code.length() >= 40, "mã phải đủ dài để không đoán được");
        assertEquals(Optional.of("result"), handoff.consumeLoginCode(code));
        assertEquals(Optional.empty(), handoff.consumeLoginCode(code), "dùng lại mã đã dùng");

        String ticket = handoff.issueRoleTicket("new@worknest.vn");
        assertEquals(Optional.of("new@worknest.vn"), handoff.consumeRoleTicket(ticket));
        assertEquals(Optional.empty(), handoff.consumeRoleTicket(ticket));

        assertEquals(Optional.empty(), handoff.consumeLoginCode("doan-bua"));
        assertEquals(Optional.empty(), handoff.consumeRoleTicket(null));
        // hai loại mã tách biệt: vé chọn vai trò không đổi được lấy token
        String t2 = handoff.issueRoleTicket("x@worknest.vn");
        assertEquals(Optional.empty(), handoff.consumeLoginCode(t2));
    }

    @Test
    void oauthLoginStillRequiresMfaWhenEnabled() throws Exception {
        AccountRepository accounts = mock(AccountRepository.class);
        AuthenticationServiceImpl auth = new AuthenticationServiceImpl(accounts, mock(UserRepository.class),
                mock(FreelancerRepository.class), mock(ClientRepository.class), mock(MfaServiceImpl.class),
                mock(PasswordEncoder.class), new com.backend.service.LoginAttemptGuard());
        ReflectionTestUtils.setField(auth, "SECRET_KEY", "unit-test-secret-key-at-least-32-bytes-long!!");

        Object result = auth.loginAfterOAuth(account("mfa@worknest.vn", RoleUser.FREELANCER, true));

        MfaChallengeResponse challenge = assertInstanceOf(MfaChallengeResponse.class, result,
                "tài khoản bật 2FA không được nhận token ngay khi đăng nhập Google/GitHub");
        assertTrue(challenge.isRequiresMfa());
        assertNotNull(challenge.getTempToken());
        verify(accounts, never()).save(any()); // chưa hoàn tất đăng nhập
    }

    @Test
    void chooseRoleRejectsMissingOrForgedTicket() throws Exception {
        AccountService accountService = mock(AccountService.class);
        AccountController controller = mock(AccountController.class, CALLS_REAL_METHODS);
        ReflectionTestUtils.setField(controller, "accountService", accountService);
        ReflectionTestUtils.setField(controller, "oAuthHandoffService", new OAuthHandoffService());

        AuthenticationException e = assertThrows(AuthenticationException.class,
                () -> controller.chooseRole("ve-gia-mao", RoleUser.CLIENT, null, null));
        assertEquals("auth.chooseRole.invalidTicket", e.getMessage());
        verify(accountService, never()).updateAccountRole(anyString(), any(), anyDouble(), anyDouble());
    }

    @Test
    void chooseRoleUsesEmailFromTicket() throws Exception {
        AccountService accountService = mock(AccountService.class);
        OAuthHandoffService handoff = new OAuthHandoffService();
        AccountController controller = mock(AccountController.class, CALLS_REAL_METHODS);
        ReflectionTestUtils.setField(controller, "accountService", accountService);
        ReflectionTestUtils.setField(controller, "oAuthHandoffService", handoff);

        String ticket = handoff.issueRoleTicket("owner@worknest.vn");
        controller.chooseRole(ticket, RoleUser.FREELANCER, "", "");

        verify(accountService).updateAccountRole(eq("owner@worknest.vn"), eq(RoleUser.FREELANCER), anyDouble(), anyDouble());
        // vé đã dùng
        assertThrows(AuthenticationException.class, () -> controller.chooseRole(ticket, RoleUser.CLIENT, null, null));
    }

    @Test
    void roleCannotBeChosenTwice() {
        AccountRepository accounts = mock(AccountRepository.class);
        AccountServiceImpl service = mock(AccountServiceImpl.class, CALLS_REAL_METHODS);
        ReflectionTestUtils.setField(service, "accountRepository", accounts);
        when(accounts.findByEmailForUpdate("victim@worknest.vn"))
                .thenReturn(Optional.of(account("victim@worknest.vn", RoleUser.CLIENT, false)));

        AuthenticationException e = assertThrows(AuthenticationException.class,
                () -> service.updateAccountRole("victim@worknest.vn", RoleUser.FREELANCER, 0, 0));
        assertEquals("auth.chooseRole.alreadySet", e.getMessage());
        verify(accounts, never()).save(any());
    }
}
