package com.backend.config.bootstrap;

import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusAccount;
import com.backend.repository.AccountRepository;
import com.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AdminBootstrapperTest {

    private static final String EMAIL = "owner@example.test";
    private static final String PASSWORD = "Str0ngPass!";

    @Mock private AccountRepository accountRepository;
    @Mock private UserRepository userRepository;
    private final PasswordEncoder encoder = new BCryptPasswordEncoder();

    private AdminBootstrapper bootstrapper(String email, String password) {
        return new AdminBootstrapper(accountRepository, userRepository, encoder, null, email, password);
    }

    @Test
    void createsAdminAccountAndUserRowWhenNoAdminExists() {
        when(accountRepository.existsByRole(RoleUser.ADMIN)).thenReturn(false);
        when(accountRepository.existsByEmail(EMAIL)).thenReturn(false);
        when(accountRepository.save(any(Account.class))).thenAnswer(inv -> {
            Account a = inv.getArgument(0);
            a.setId(100L);
            return a;
        });

        bootstrapper("  " + EMAIL + " ", PASSWORD).bootstrap();

        ArgumentCaptor<Account> account = ArgumentCaptor.forClass(Account.class);
        verify(accountRepository).save(account.capture());
        Account saved = account.getValue();
        assertEquals(EMAIL, saved.getEmail());
        assertEquals(RoleUser.ADMIN, saved.getRole());
        assertEquals(StatusAccount.ACTIVE, saved.getStatus());
        assertFalse(saved.getIsOAuthAccount());
        assertFalse(saved.getMfaEnabled());
        assertNotEquals(PASSWORD, saved.getPassword(), "mật khẩu không được lưu dạng thô");
        assertTrue(saved.getPassword().startsWith("$2"), "mật khẩu phải băm bcrypt");
        assertTrue(encoder.matches(PASSWORD, saved.getPassword()));

        ArgumentCaptor<User> user = ArgumentCaptor.forClass(User.class);
        verify(userRepository).save(user.capture());
        assertSame(saved, user.getValue().getAccount());
    }

    @Test
    void doesNothingWhenAnAdminAlreadyExists() {
        when(accountRepository.existsByRole(RoleUser.ADMIN)).thenReturn(true);

        bootstrapper(EMAIL, PASSWORD).bootstrap();

        verify(accountRepository, never()).save(any());
        verify(userRepository, never()).save(any());
    }

    @Test
    void doesNothingWhenNotConfigured() {
        when(accountRepository.existsByRole(RoleUser.ADMIN)).thenReturn(false);

        bootstrapper("", "").bootstrap();
        bootstrapper(EMAIL, "").bootstrap();
        bootstrapper("", PASSWORD).bootstrap();
        bootstrapper(null, null).bootstrap();

        verify(accountRepository, never()).save(any());
        verify(userRepository, never()).save(any());
    }

    @Test
    void refusesShortPasswordAndInvalidEmail() {
        when(accountRepository.existsByRole(RoleUser.ADMIN)).thenReturn(false);

        IllegalStateException shortPw = assertThrows(IllegalStateException.class,
                () -> bootstrapper(EMAIL, "1234567").bootstrap());
        assertFalse(shortPw.getMessage().contains("1234567"), "thông báo lỗi không được chứa mật khẩu");
        assertThrows(IllegalStateException.class, () -> bootstrapper("not-an-email", PASSWORD).bootstrap());

        verify(accountRepository, never()).save(any());
    }

    @Test
    void refusesToPromoteAnExistingNonAdminAccount() {
        when(accountRepository.existsByRole(RoleUser.ADMIN)).thenReturn(false);
        when(accountRepository.existsByEmail(EMAIL)).thenReturn(true);

        assertThrows(IllegalStateException.class, () -> bootstrapper(EMAIL, PASSWORD).bootstrap());

        verify(accountRepository, never()).save(any());
        verify(userRepository, never()).save(any());
    }
}
