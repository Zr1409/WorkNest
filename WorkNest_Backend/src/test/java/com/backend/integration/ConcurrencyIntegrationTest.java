package com.backend.integration;

import com.backend.config.vnpay.ConfigVnPay;
import com.backend.dto.request.account.client.SoldPackageDTORequest;
import com.backend.dto.request.job.CreateJobDTORequest;
import com.backend.dto.request.job.ViewJobDTORequest;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.client.SoldPackage;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.entity.child.admin.VoucherPackage;
import com.backend.entity.child.job.Job;
import com.backend.entity.child.payment.Payment;
import com.backend.entity.child.payment.Transactions;
import com.backend.enums.ActivityType;
import com.backend.enums.StatusAccount;
import com.backend.enums.StatusJob;
import com.backend.enums.TransactionStatus;
import com.backend.enums.TypePackage;
import com.backend.enums.TypePayment;
import com.backend.repository.*;
import com.backend.service.intf.account.client.SoldPackageService;
import com.backend.service.intf.job.JobService;
import com.backend.service.intf.job.ViewJobService;
import com.backend.service.intf.payment.PaymentService;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Kiểm tra đồng thời trên MySQL THẬT (khóa dòng chỉ có ý nghĩa với DB thật, không mock được).
 *
 * <p>Chạy trên schema TẠM {@code worknest_it}: tự tạo, Flyway + dữ liệu demo dựng mới, và bị XÓA sau khi lớp test
 * chạy xong, nên trên máy chỉ còn một DB mẫu (DB dev). Không bao giờ chạy trên DB dev.
 * Đổi nơi chạy bằng biến {@code WORKNEST_IT_DATASOURCE_URL} (tên schema phải bắt đầu bằng {@code worknest_it}).
 */
@Tag("mysql")
@SpringBootTest(properties = {
        "spring.datasource.url=${WORKNEST_IT_DATASOURCE_URL:jdbc:mysql://localhost:3306/worknest_it?createDatabaseIfNotExist=true}",
        "vnpay.tmn-code=ITTEST01",
        "vnpay.hash-secret=IT_ONLY_SECRET_NOT_REAL_0123456789",
        "momo.ipn-url=https://merchant.example/api/v1/payments/momo-ipn",
        "momo.partner-code=ITMOMO01",
        "momo.access-key=IT_ACCESS",
        "momo.secret-key=IT_ONLY_MOMO_SECRET_NOT_REAL_0123",
        "worknest.demo-data.enabled=true",
})
class ConcurrencyIntegrationTest {

    private static final int THREADS = 6;

    // Check the original seed before the concurrency tests change jobs, wallets and applications.
    @org.junit.jupiter.api.BeforeAll
    static void validateSeed(@Autowired javax.sql.DataSource dataSource) {
        DemoDataAssertions.verify(new org.springframework.jdbc.core.JdbcTemplate(dataSource));
    }

    @Test
    void skillListCountsBothSidesWithoutMultiplyingRows(@Autowired org.springframework.jdbc.core.JdbcTemplate jdbc) {
        var skills = skillRepository.findAllWithUsageCounts();
        assertEquals(jdbc.queryForObject("SELECT COUNT(*) FROM skill", Integer.class), skills.size());
        assertEquals(skills.size(), skills.stream().map(s -> s.getSkillName()).distinct().count());
        assertEquals(jdbc.queryForObject("SELECT COUNT(*) FROM freelancer_skill", Long.class),
                skills.stream().mapToLong(s -> s.getQuantityFreelancerSkill()).sum());
        assertEquals(jdbc.queryForObject("SELECT COUNT(*) FROM job_skill", Long.class),
                skills.stream().mapToLong(s -> s.getQuantityJobSkill()).sum());
        assertTrue(skills.stream().anyMatch(s -> s.getQuantityJobSkill() == 0 && s.getQuantityFreelancerSkill() == 0));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void expiryOnlyClosesOpenJobsAndIsIdempotent(@Autowired org.springframework.jdbc.core.JdbcTemplate jdbc) {
        jdbc.update("""
                UPDATE job SET status = CASE id WHEN 1 THEN 'BANNED' WHEN 2 THEN 'DRAFT' ELSE 'OPEN' END,
                       end_date = CASE id WHEN 4 THEN '2001-01-02' ELSE '2001-01-01' END
                WHERE id IN (1,2,3,4)
                """);
        Date cutoff = java.sql.Timestamp.valueOf("2001-01-01 12:00:00");
        assertEquals(1, jobRepository.closeExpiredOpenJobs(cutoff));
        assertEquals(0, jobRepository.closeExpiredOpenJobs(cutoff));
        assertEquals(List.of("BANNED", "DRAFT", "CLOSED", "OPEN"),
                jdbc.queryForList("SELECT status FROM job WHERE id IN (1,2,3,4) ORDER BY id", String.class));
    }

    @org.springframework.test.context.bean.override.mockito.MockitoBean
    org.springframework.mail.javamail.JavaMailSender mailSender;

    @Autowired com.backend.config.security.OAuth2LoginSuccessHandler oauthHandler;
    @Autowired org.springframework.web.context.WebApplicationContext webContext;
    @Autowired org.springframework.security.web.FilterChainProxy securityFilters;

    @Test
    void verifiedGoogleAccountCanChooseEitherRoleWithoutLocation() throws Exception {
        org.mockito.Mockito.when(mailSender.createMimeMessage()).thenAnswer(invocation ->
                new jakarta.mail.internet.MimeMessage((jakarta.mail.Session) null));
        var mvc = org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup(webContext)
                .addFilters(securityFilters).build();
        for (var role : List.of("CLIENT", "FREELANCER")) {
            String email = "oauth+" + UUID.randomUUID() + "@example.invalid";
            var principal = new org.springframework.security.oauth2.core.user.DefaultOAuth2User(
                    List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_USER")),
                    Map.of("email", email, "email_verified", true, "given_name", "Test"), "email");
            var authentication = new org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken(
                    principal, principal.getAuthorities(), "google");
            var redirect = new org.springframework.mock.web.MockHttpServletResponse();
            try {
                org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(authentication);
                oauthHandler.onAuthenticationSuccess(new org.springframework.mock.web.MockHttpServletRequest(), redirect, authentication);
            } finally {
                org.springframework.security.core.context.SecurityContextHolder.clearContext();
            }
            var params = org.springframework.web.util.UriComponentsBuilder.fromUriString(redirect.getRedirectedUrl())
                    .build().getQueryParams();
            String ticket = params.getFirst("ticket");
            assertNotNull(ticket);
            var result = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                    .post("/api/v1/account/choose-role").param("ticket", ticket).param("role", role)
                    .param("lat", "").param("lng", "")).andReturn();
            assertEquals(200, result.getResponse().getStatus(), role);
            var data = new tools.jackson.databind.ObjectMapper().readTree(result.getResponse().getContentAsString()).path("data");
            assertEquals(role, data.path("role").asString());
            assertTrue(data.path("userId").asLong() > 0);
            assertTrue(data.path(role.equals("CLIENT") ? "clientId" : "freelancerId").asLong() > 0);
            assertTrue(data.path("accessToken").isTextual());
        }
    }


    @Test
    void concurrentHangupPersistsOneCallInBothHistories(
            @Autowired com.backend.service.chat.ChatService chat) throws Exception {
        Long a = activeClient().getUser().getId();
        Long b = freelancerRepository.findAll().get(0).getUser().getId();
        int before = chat.getConversation(a, b).size();
        chat.handleSignal(new com.backend.dto.chat.WebRTCDto.SignalRequest(a, b, "offer", "m=audio 9 RTP", null));
        chat.handleSignal(new com.backend.dto.chat.WebRTCDto.SignalRequest(b, a, "answer", "answer", null));
        var barrier = new CyclicBarrier(2);
        try (var threads = Executors.newFixedThreadPool(2)) {
            var end1 = threads.submit(() -> {
                barrier.await(5, TimeUnit.SECONDS);
                return chat.handleSignal(new com.backend.dto.chat.WebRTCDto.SignalRequest(a, b, "end-call", null, null));
            });
            var end2 = threads.submit(() -> {
                barrier.await(5, TimeUnit.SECONDS);
                return chat.handleSignal(new com.backend.dto.chat.WebRTCDto.SignalRequest(b, a, "end-call", null, null));
            });
            end1.get(15, TimeUnit.SECONDS);
            end2.get(15, TimeUnit.SECONDS);
        }
        var left = chat.getConversation(a, b);
        var right = chat.getConversation(b, a);
        assertEquals(before + 1, left.size());
        assertEquals(left.size(), right.size());
        var call = left.stream().filter(m -> m.getContent().startsWith("[[worknest:call:v1:audio:ended:")).findFirst().orElseThrow();
        assertEquals(a, call.getSenderId());
        assertTrue(right.stream().anyMatch(m -> m.getId().equals(call.getId())));
    }

    @Autowired ConfigVnPay configVnPay;
    @Autowired PaymentService paymentService;
    @Autowired SoldPackageService soldPackageService;
    @Autowired JobService jobService;
    @Autowired ViewJobService viewJobService;
    @Autowired PaymentRepository paymentRepository;
    @Autowired TransactionRepository transactionRepository;
    @Autowired AccountRepository accountRepository;
    @Autowired ClientRepository clientRepository;
    @Autowired SoldPackageRepository soldPackageRepository;
    @Autowired VoucherPackageRepository voucherPackageRepository;
    @Autowired CategoryRepository categoryRepository;
    @Autowired SkillRepository skillRepository;
    @Autowired FreelancerRepository freelancerRepository;
    @Autowired JobRepository jobRepository;
    @Autowired FreelancerJobRepository freelancerJobRepository;
    @Autowired TransactionTemplate tx;
    @Autowired com.backend.repository.NotificationRepository notifications;
    @Autowired com.backend.service.impl.notify.NotifyService notifyService;

    @Test
    void markAllReadIsScopedAndIdempotent() {
        long owner = activeClient().getUser().getId();
        long other = freelancerRepository.findAll().get(0).getUser().getId();
        long existing = notifyService.getUserNotifications(owner).size();
        long unread = notifyService.countUnreadNotifications(owner);
        long otherUnread = notifyService.countUnreadNotifications(other);
        for (long userId : new long[]{owner, other, owner}) {
            var notice = new com.backend.entity.child.notify.Notification();
            notice.setUserId(userId);
            notice.setMessage("Read state");
            notifications.save(notice);
        }
        assertEquals(unread + 2, notifyService.countUnreadNotifications(owner));
        notifyService.markAllAsRead(owner);
        notifyService.markAllAsRead(owner);
        assertEquals(0, notifyService.countUnreadNotifications(owner));
        assertEquals(existing + 2, notifyService.getUserNotifications(owner).size());
        assertEquals(otherUnread + 1, notifyService.countUnreadNotifications(other));
    }
    @Autowired com.backend.config.momo.ConfigMoMo configMoMo;
    @Autowired com.backend.service.impl.payment.MoMoPaymentService moMoPaymentService;
    @Autowired com.backend.repository.CommunityRepository communityRepository;

    /** Xóa schema tạm sau khi chạy (chỉ schema có tên worknest_it*, chống xóa nhầm DB khác). */
    @org.junit.jupiter.api.AfterAll
    static void dropTemporarySchema(@Autowired javax.sql.DataSource dataSource) throws Exception {
        org.springframework.jdbc.core.JdbcTemplate jdbc = new org.springframework.jdbc.core.JdbcTemplate(dataSource);
        String schema = jdbc.queryForObject("SELECT DATABASE()", String.class);
        if (schema != null && schema.startsWith("worknest_it")) {
            jdbc.execute("DROP DATABASE `" + schema + "`");
        }
    }

    /** Chạy cùng lúc {@code n} lần; trả kết quả hoặc exception của từng lần. */
    private <T> List<Object> runConcurrently(int n, Callable<T> task) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(n);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Object>> futures = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            futures.add(pool.submit(() -> {
                start.await();
                try {
                    return task.call();
                } catch (Exception e) {
                    return e;
                }
            }));
        }
        start.countDown();
        List<Object> results = new ArrayList<>();
        for (Future<Object> f : futures) results.add(f.get(60, TimeUnit.SECONDS));
        pool.shutdown();
        return results;
    }

    private Payment walletOf(Account account) {
        return paymentRepository.findByAccountId(account.getId()).orElseGet(() -> {
            Payment p = new Payment();
            p.setAccount(account);
            p.setBalance(BigDecimal.ZERO);
            return paymentRepository.save(p);
        });
    }

    private BigDecimal balanceOf(Account account) {
        return paymentRepository.findByAccountId(account.getId()).map(Payment::getBalance).orElse(BigDecimal.ZERO);
    }

    private Client activeClient() {
        return clientRepository.findAll().stream()
                .filter(c -> c.getUser() != null && c.getUser().getAccount() != null
                        && c.getUser().getAccount().getStatus() == StatusAccount.ACTIVE)
                .findFirst().orElseThrow(() -> new IllegalStateException("DB test không có client ACTIVE"));
    }

    @Test
    void concurrentIpnCreditsWalletExactlyOnce() throws Exception {
        Account account = activeClient().getUser().getAccount();
        Payment wallet = walletOf(account);
        BigDecimal before = balanceOf(account);

        String code = "IT" + System.nanoTime();
        Transactions pending = new Transactions();
        pending.setTransactionCode(code);
        pending.setActivity(ActivityType.DEPOSIT);
        pending.setMoney(new BigDecimal("50000"));
        pending.setStatus(TransactionStatus.PENDING);
        pending.setDescription("IT pending");
        pending.setPayment(wallet);
        transactionRepository.save(pending);

        Map<String, String> params = new HashMap<>();
        params.put("vnp_TxnRef", code);
        params.put("vnp_Amount", "5000000");
        params.put("vnp_ResponseCode", "00");
        params.put("vnp_TransactionStatus", "00");
        params.put("vnp_TmnCode", "ITTEST01");
        params.put("vnp_SecureHash", configVnPay.sign(ConfigVnPay.buildQuery(params)));

        List<Object> results = runConcurrently(THREADS, () -> paymentService.handleVnPayIpn(new HashMap<>(params)));

        long confirmed = results.stream().filter(r -> r instanceof Map<?, ?> m && "00".equals(m.get("RspCode"))).count();
        long already = results.stream().filter(r -> r instanceof Map<?, ?> m && "02".equals(m.get("RspCode"))).count();
        assertEquals(1, confirmed, "đúng một IPN được chốt: " + results);
        assertEquals(THREADS - 1, already, "các IPN còn lại trả 02: " + results);
        assertEquals(0, before.add(new BigDecimal("50000")).compareTo(balanceOf(account)), "ví chỉ cộng một lần");
        assertEquals(TransactionStatus.SUCCESS,
                transactionRepository.findAll().stream().filter(t -> code.equals(t.getTransactionCode()))
                        .findFirst().orElseThrow().getStatus());
    }

    @Test
    void concurrentMoMoIpnCreditsWalletExactlyOnce() throws Exception {
        Account account = activeClient().getUser().getAccount();
        Payment wallet = walletOf(account);
        BigDecimal before = balanceOf(account);

        String code = "MMIT" + System.nanoTime();
        Transactions pending = new Transactions();
        pending.setTransactionCode(code);
        pending.setPaymentMethod("MOMO");
        pending.setActivity(ActivityType.DEPOSIT);
        pending.setMoney(new BigDecimal("70000"));
        pending.setStatus(TransactionStatus.PENDING);
        pending.setDescription("IT pending MoMo");
        pending.setPayment(wallet);
        transactionRepository.save(pending);

        Map<String, String> f = new HashMap<>();
        f.put("partnerCode", "ITMOMO01");
        f.put("orderId", code);
        f.put("requestId", code);
        f.put("amount", "70000");
        f.put("orderInfo", "IT");
        f.put("orderType", "momo_wallet");
        f.put("transId", "1");
        f.put("resultCode", "0");
        f.put("message", "Successful.");
        f.put("payType", "qr");
        f.put("responseTime", "1");
        f.put("extraData", "");
        f.put("signature", configMoMo.sign(configMoMo.resultSignatureData(f)));

        List<Object> results = runConcurrently(THREADS, () -> moMoPaymentService.handleIpn(new HashMap<>(f)));

        assertTrue(results.stream().allMatch(Boolean.TRUE::equals), "mọi IPN hợp lệ đều được nhận: " + results);
        assertEquals(0, before.add(new BigDecimal("70000")).compareTo(balanceOf(account)), "ví chỉ cộng một lần");
        assertEquals(TransactionStatus.SUCCESS,
                transactionRepository.findAll().stream().filter(t -> code.equals(t.getTransactionCode()))
                        .findFirst().orElseThrow().getStatus());
    }

    /** SQL bài đăng bảng tin chạy đúng trên MySQL thật (tạo, đọc tên tác giả, thích, xóa mềm). */
    @Test
    void communityPostSqlWorksOnMySql() {
        Client client = activeClient();
        Long userId = client.getUser().getId();
        long id = communityRepository.addPost(userId, "Bài thử IT", "https://img.example/a.png");

        var post = communityRepository.post(id, userId, false).orElseThrow();
        assertEquals("post:" + id, post.target());
        assertEquals("CLIENT", post.authorRole());
        assertEquals("company:" + client.getId(), post.authorTarget());
        assertTrue(post.canEdit());
        assertTrue(communityRepository.posts(null, userId, 5, null, false).stream().anyMatch(p -> p.id() == id));
        assertTrue(communityRepository.exists("post", id));

        communityRepository.like(userId, "post:" + id);
        assertEquals(0, communityRepository.updatePost(id, userId + 100000, "x", null), "người khác không sửa được");
        assertEquals(1, communityRepository.updatePost(id, userId, "Đã sửa", null));
        assertEquals(1, communityRepository.deletePost(id, userId, false));
        assertFalse(communityRepository.exists("post", id));
        assertTrue(communityRepository.likeCounts(List.of("post:" + id)).isEmpty());
    }

    @Test
    void concurrentPackagePurchasesLeaveOneActivePackageAndConsistentBalance() throws Exception {
        Client client = activeClient();
        Account account = client.getUser().getAccount();
        VoucherPackage voucher = voucherPackageRepository.findAll().stream()
                .filter(v -> v.getTypePackage() != TypePackage.NORMAL && v.getPrice() != null && v.getPrice() > 0)
                .findFirst().orElseThrow(() -> new IllegalStateException("DB test không có gói trả phí"));
        BigDecimal price = BigDecimal.valueOf(voucher.getPrice());

        Payment wallet = walletOf(account);
        wallet.setBalance(price.multiply(BigDecimal.valueOf(3)));
        paymentRepository.save(wallet);

        SoldPackageDTORequest dto = new SoldPackageDTORequest();
        dto.setClientId(client.getId());
        dto.setTypePackage(voucher.getTypePackage());

        List<Object> results = runConcurrently(3, () -> soldPackageService.create(dto));

        assertTrue(results.stream().noneMatch(r -> r instanceof Exception), "cả 3 lần mua đủ tiền đều thành công: " + results);
        assertEquals(0, BigDecimal.ZERO.compareTo(balanceOf(account)), "trừ đúng 3 lần giá gói");
        Integer active = tx.execute(s -> soldPackageRepository.findActiveForUpdateByClientId(client.getId()).size());
        assertEquals(1, active, "chỉ còn một gói đang hoạt động");
    }

    @Test
    void concurrentJobPostsCannotExceedPackageQuota() throws Exception {
        Client client = activeClient();
        VoucherPackage voucher = voucherPackageRepository.findAll().stream()
                .filter(v -> v.getDuration() != null).findFirst().orElseThrow();
        tx.executeWithoutResult(s -> {
            soldPackageRepository.findActiveForUpdateByClientId(client.getId()).forEach(p -> {
                p.setStatus(false);
                soldPackageRepository.save(p);
            });
            SoldPackage pkg = new SoldPackage();
            pkg.setClient(clientRepository.findById(client.getId()).orElseThrow());
            pkg.setVoucherPackage(voucher);
            pkg.setPrice(0d);
            pkg.setStatus(true);
            pkg.setStartDate(LocalDateTime.now());
            pkg.setEndDate(LocalDateTime.now().plusDays(30));
            pkg.setNumberPost(1L);
            pkg.setNumberPosted(0L);
            soldPackageRepository.save(pkg);
        });

        Long categoryId = categoryRepository.findAll().get(0).getId();
        Long skillId = skillRepository.findAll().get(0).getId();
        List<Object> results = runConcurrently(4, () -> jobService.createJob(CreateJobDTORequest.builder()
                .title("IT quota " + UUID.randomUUID()).description("d").scope("SMALL")
                .hourWork(BigDecimal.TEN).duration(7L).jobOpportunity(false)
                .fromPrice(new BigDecimal("1000000")).toPrice(new BigDecimal("2000000"))
                .typePrice("VND").typePayment(TypePayment.FULL).statusJob(StatusJob.OPEN)
                .clientId(client.getId()).categoryId(categoryId).skillId(List.of(skillId))
                .build()));

        long ok = results.stream().filter(r -> !(r instanceof Exception)).count();
        assertEquals(1, ok, "gói còn 1 lượt thì chỉ 1 tin được đăng: " + results);
        SoldPackage after = soldPackageRepository.findTopByClientIdAndStatusOrderByStartDateDesc(client.getId(), true);
        assertEquals(1L, after.getNumberPosted());
    }

    @Test
    void concurrentViewsCreateOneApplicationRow() throws Exception {
        Freelancer freelancer = freelancerRepository.findAll().get(0);
        Job job = jobRepository.findAll().stream()
                .filter(j -> freelancerJobRepository
                        .findAllByFreelancer_IdAndJob_IdOrderByIdAsc(freelancer.getId(), j.getId()).isEmpty())
                .findFirst().orElseThrow(() -> new IllegalStateException("Không còn cặp freelancer–job chưa xem"));
        ViewJobDTORequest req = new ViewJobDTORequest();
        req.setFreelancerId(freelancer.getId());
        req.setJobId(job.getId());

        List<Object> results = runConcurrently(THREADS, () -> viewJobService.viewJob(req));

        assertTrue(results.stream().noneMatch(r -> r instanceof Exception), results.toString());
        assertEquals(1, freelancerJobRepository
                .findAllByFreelancer_IdAndJob_IdOrderByIdAsc(freelancer.getId(), job.getId()).size());
    }
}
