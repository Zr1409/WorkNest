package com.backend.config.bootstrap;

import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusAccount;
import com.backend.repository.AccountRepository;
import com.backend.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.regex.Pattern;

/**
 * Tạo tài khoản ADMIN đầu tiên cho DB mới (production không nạp dữ liệu demo nên không có ADMIN nào).
 *
 * <ul>
 *   <li>Đọc {@code WORKNEST_BOOTSTRAP_ADMIN_EMAIL} và {@code WORKNEST_BOOTSTRAP_ADMIN_PASSWORD}; thiếu một trong
 *       hai → không làm gì.</li>
 *   <li>Chỉ tạo khi DB CHƯA có tài khoản ADMIN nào. Đã có ADMIN → bỏ qua (khởi động lại an toàn, không đổi
 *       mật khẩu admin hiện có).</li>
 *   <li>Cấu hình sai (email không hợp lệ, mật khẩu dưới {@value #MIN_PASSWORD_LENGTH} ký tự, email đã thuộc
 *       tài khoản khác) → dừng khởi động với thông báo rõ, không tự nâng quyền tài khoản có sẵn.</li>
 *   <li>Tạo dòng {@code account} (ADMIN, ACTIVE, mật khẩu bcrypt) và dòng {@code users} trỏ tới nó, giống admin
 *       trong bộ demo. Không bao giờ log mật khẩu.</li>
 * </ul>
 * Chạy như {@link ApplicationRunner} nên đứng sau Flyway và {@code DemoDataSeeder} (bộ demo vẫn nạp được vào DB
 * trống). Chỉ đúng với 1 instance khởi động một lúc (giống các hạn chế ở SCALE-1).
 */
@Slf4j
@Component
public class AdminBootstrapper implements ApplicationRunner {

    static final int MIN_PASSWORD_LENGTH = 8;
    private static final Pattern EMAIL = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final TransactionTemplate transactionTemplate;
    private final String email;
    private final String password;

    public AdminBootstrapper(AccountRepository accountRepository,
                             UserRepository userRepository,
                             PasswordEncoder passwordEncoder,
                             TransactionTemplate transactionTemplate,
                             @Value("${worknest.bootstrap-admin.email:}") String email,
                             @Value("${worknest.bootstrap-admin.password:}") String password) {
        this.accountRepository = accountRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.transactionTemplate = transactionTemplate;
        this.email = email == null ? "" : email.trim();
        this.password = password == null ? "" : password;
    }

    @Override
    public void run(ApplicationArguments args) {
        transactionTemplate.executeWithoutResult(status -> bootstrap());
    }

    void bootstrap() {
        boolean configured = !email.isEmpty() && !password.isEmpty();
        if (accountRepository.existsByRole(RoleUser.ADMIN)) {
            if (configured) {
                log.info("Bootstrap ADMIN: DB đã có ADMIN, bỏ qua. Có thể xóa WORKNEST_BOOTSTRAP_ADMIN_PASSWORD khỏi môi trường");
            }
            return;
        }
        if (!configured) {
            log.warn("Chưa có tài khoản ADMIN nào. Đặt WORKNEST_BOOTSTRAP_ADMIN_EMAIL và "
                    + "WORKNEST_BOOTSTRAP_ADMIN_PASSWORD rồi khởi động lại để tạo ADMIN đầu tiên");
            return;
        }
        if (!EMAIL.matcher(email).matches()) {
            throw new IllegalStateException("WORKNEST_BOOTSTRAP_ADMIN_EMAIL không phải email hợp lệ");
        }
        if (password.length() < MIN_PASSWORD_LENGTH) {
            throw new IllegalStateException("WORKNEST_BOOTSTRAP_ADMIN_PASSWORD phải có ít nhất "
                    + MIN_PASSWORD_LENGTH + " ký tự");
        }
        if (accountRepository.existsByEmail(email)) {
            throw new IllegalStateException("WORKNEST_BOOTSTRAP_ADMIN_EMAIL đã thuộc một tài khoản không phải ADMIN; "
                    + "chọn email khác (bootstrap không tự nâng quyền tài khoản có sẵn)");
        }

        Account account = new Account();
        account.setEmail(email);
        account.setPassword(passwordEncoder.encode(password));
        account.setRole(RoleUser.ADMIN);
        account.setStatus(StatusAccount.ACTIVE);
        account.setMfaEnabled(false);
        account.setIsOAuthAccount(false);
        account = accountRepository.save(account);

        User user = new User();
        user.setFirstName("Admin");
        user.setLastName("WorkNest");
        user.setAccount(account);
        userRepository.save(user);

        log.info("Bootstrap ADMIN: đã tạo tài khoản ADMIN đầu tiên (account id {}). "
                + "Hãy xóa WORKNEST_BOOTSTRAP_ADMIN_PASSWORD khỏi môi trường và đổi mật khẩu sau khi đăng nhập",
                account.getId());
    }
}
