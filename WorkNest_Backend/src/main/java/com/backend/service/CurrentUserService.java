package com.backend.service;

import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusAccount;
import com.backend.exception.UnauthorizedException;
import com.backend.repository.AccountRepository;
import com.backend.repository.UserRepository;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

/**
 * Xác định người đang gọi API từ JWT (subject = email). Dùng chung cho mọi vai trò.
 *
 * <p>Lưu ý dữ liệu: liên kết tài khoản - người dùng nằm ở {@code users.account_id};
 * cột {@code account.user_id} hiện để trống ở dữ liệu thật, nên KHÔNG dùng {@code account.getUser()}.
 *
 * <p>SecurityConfig hiện cho phép mọi request (permitAll), nên API cần đăng nhập phải tự gọi
 * {@link #requireCurrentUser()}.
 */
@Service
@RequiredArgsConstructor
public class CurrentUserService {

    private final AccountRepository accountRepository;
    private final UserRepository userRepository;

    /** Tài khoản + hồ sơ người dùng của người đang đăng nhập. */
    public record CurrentUser(Account account, User user) {
        public Long getId() {
            return account.getId();
        }

        public RoleUser getRole() {
            return account.getRole();
        }

        public User getUser() {
            return user;
        }
    }

    /** Người dùng hiện tại; 401 nếu chưa đăng nhập, 403 nếu tài khoản bị khóa. */
    public CurrentUser requireCurrentUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof Jwt jwt) || jwt.getSubject() == null) {
            throw new UnauthorizedException("auth.required",
                    HttpServletResponse.SC_UNAUTHORIZED);
        }
        Account account = accountRepository.findByEmail(jwt.getSubject())
                .orElseThrow(() -> new UnauthorizedException("auth.accountNotFound",
                        HttpServletResponse.SC_UNAUTHORIZED));
        if (account.getStatus() == StatusAccount.LOCKED) {
            throw new UnauthorizedException("auth.accountLocked", HttpServletResponse.SC_FORBIDDEN);
        }
        User user = userRepository.findByAccount_Id(account.getId());
        return new CurrentUser(account, user);
    }

    public boolean isAdmin(CurrentUser current) {
        return current.getRole() == RoleUser.ADMIN;
    }

    public static UnauthorizedException forbidden(String message) {
        return new UnauthorizedException(message, HttpServletResponse.SC_FORBIDDEN);
    }
}
