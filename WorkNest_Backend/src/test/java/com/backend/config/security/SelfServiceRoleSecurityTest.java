package com.backend.config.security;

import com.backend.dto.request.account.AccountDTORequest;
import com.backend.entity.child.account.Account;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusAccount;
import com.backend.exception.AuthenticationException;
import com.backend.mapper.Account.AccountMapper;
import com.backend.repository.AccountRepository;
import com.backend.service.impl.account.AccountServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** API công khai không cho người dùng tự cấp quyền ADMIN hoặc tự đặt trạng thái tài khoản. */
class SelfServiceRoleSecurityTest {

    private static final String EMAIL = "someone@example.test";

    private final AccountRepository accounts = mock(AccountRepository.class);
    private final AccountMapper mapper = mock(AccountMapper.class);
    private AccountServiceImpl service;

    @BeforeEach
    void setUp() {
        service = mock(AccountServiceImpl.class, CALLS_REAL_METHODS);
        ReflectionTestUtils.setField(service, "accountRepository", accounts);
        ReflectionTestUtils.setField(service, "accountMapper", mapper);
        ReflectionTestUtils.setField(service, "passwordEncoder", mock(PasswordEncoder.class));
        when(mapper.toEntity(any(AccountDTORequest.class))).thenAnswer(i -> new Account());
    }

    private static AccountDTORequest request(RoleUser role) {
        AccountDTORequest r = new AccountDTORequest();
        r.setEmail(EMAIL);
        r.setPassword("unit-test-only");
        r.setRole(role);
        return r;
    }

    private void assertRejected(org.junit.jupiter.api.function.Executable call) {
        AuthenticationException e = assertThrows(AuthenticationException.class, call);
        assertEquals("auth.roleNotAllowed", e.getMessage());
        verify(accounts, never()).save(any());
    }

    @Test
    void registerRejectsAdmin() {
        assertRejected(() -> service.register(request(RoleUser.ADMIN)));
    }

    @Test
    void createRejectsAdmin() {
        assertRejected(() -> service.create(request(RoleUser.ADMIN)));
    }

    @Test
    void chooseRoleRejectsAdmin() {
        when(accounts.findByEmail(EMAIL)).thenReturn(Optional.of(new Account()));
        assertRejected(() -> service.updateAccountRole(EMAIL, RoleUser.ADMIN, 0, 0));
    }

    @ParameterizedTest
    @EnumSource(value = RoleUser.class, names = {"FREELANCER", "CLIENT"})
    void registerKeepsPublicRoleButIgnoresRequestedStatus(RoleUser role) {
        AccountDTORequest request = request(role);
        request.setStatus(StatusAccount.LOCKED);
        ArgumentCaptor<Account> saved = ArgumentCaptor.forClass(Account.class);
        // Dừng ngay sau lần lưu đầu: chỉ cần kiểm giá trị được ghi.
        when(accounts.save(saved.capture())).thenThrow(new IllegalStateException("stop"));

        assertThrows(IllegalStateException.class, () -> service.register(request));
        assertEquals(role, saved.getValue().getRole());
        assertEquals(StatusAccount.ACTIVE, saved.getValue().getStatus());
    }
}
