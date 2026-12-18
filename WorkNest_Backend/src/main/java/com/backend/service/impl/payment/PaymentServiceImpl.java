package com.backend.service.impl.payment;

import com.backend.config.vnpay.ConfigVnPay;
import com.backend.dto.PaymentResDTO;
import com.backend.dto.request.payment.PaymentDTORequest;
import com.backend.dto.response.ResultPaymentResponseDTO;
import com.backend.dto.response.payment.BalanceResponseDTO;
import com.backend.dto.response.payment.PaymentDTOResponse;
import com.backend.dto.response.payment.PaymentSummaryDTO;
import com.backend.dto.response.payment.WithdrawResponseDTO;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.entity.child.payment.Payment;
import com.backend.entity.child.payment.Transactions;
import com.backend.enums.ActivityType;
import com.backend.enums.TransactionStatus;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.repository.AccountRepository;
import com.backend.repository.PaymentRepository;
import com.backend.repository.TransactionRepository;
import com.backend.repository.UserRepository;
import com.backend.service.CurrentUserService;
import com.backend.service.intf.payment.PaymentService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Ví và thanh toán VNPay.
 *
 * <p>Luồng nạp tiền: {@link #createVnPayPayment} tạo giao dịch PENDING (mã = vnp_TxnRef, số tiền
 * ghi ở server) → VNPay gọi IPN và/hoặc trình duyệt quay về return URL → {@link #applyVnPayResult}
 * kiểm tra chữ ký HMAC-SHA512, đối chiếu số tiền, khóa dòng giao dịch và cộng ví đúng một lần.
 * Không tin số tiền/trạng thái do frontend tự khai.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentServiceImpl implements PaymentService {

    /** Giới hạn nạp một lần (VND). VNPay chấp nhận từ 5.000 đến dưới 1 tỷ. */
    static final BigDecimal MIN_DEPOSIT = new BigDecimal("10000");
    static final BigDecimal MAX_DEPOSIT = new BigDecimal("500000000");
    private static final DateTimeFormatter VNP_TIME = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final HttpServletRequest httpServletRequest;
    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final PaymentRepository paymentRepository;
    private final TransactionRepository transactionRepository;
    private final ConfigVnPay configVnPay;
    private final CurrentUserService currentUserService;

    // ------------------------------------------------------------------ nạp tiền VNPay

    @Override
    @Transactional
    public PaymentResDTO createVnPayPayment(BigDecimal amount) {
        if (!configVnPay.isConfigured()) {
            throw new IllegalStateException("Chưa cấu hình VNPAY_TMN_CODE / VNPAY_HASH_SECRET");
        }
        if (amount == null || amount.signum() <= 0) {
            throw new BadRequestException("payment.amountInvalid");
        }
        BigDecimal vnd;
        try {
            vnd = amount.setScale(0, RoundingMode.UNNECESSARY);
        } catch (ArithmeticException e) {
            throw new BadRequestException("payment.amountNotInteger");
        }
        if (vnd.compareTo(MIN_DEPOSIT) < 0 || vnd.compareTo(MAX_DEPOSIT) > 0) {
            throw new BadRequestException("payment.amountRange");
        }

        Account account = currentUserService.requireCurrentUser().account();
        Payment wallet = paymentRepository.findForUpdateByAccountId(account.getId())
                .orElseGet(() -> {
                    Payment created = new Payment();
                    created.setAccount(account);
                    created.setBalance(BigDecimal.ZERO);
                    return paymentRepository.save(created);
                });

        LocalDateTime now = LocalDateTime.now(VN_ZONE);
        String txnRef = now.format(VNP_TIME) + ConfigVnPay.randomDigits(6);

        Transactions pending = new Transactions();
        pending.setTransactionCode(txnRef);
        pending.setActivity(ActivityType.DEPOSIT);
        pending.setDescription("Nạp tiền qua VNPay");
        pending.setPaymentMethod("VNPAY");
        pending.setMoney(vnd);
        pending.setStatus(TransactionStatus.PENDING);
        pending.setPayment(wallet);
        transactionRepository.save(pending);

        Map<String, String> params = new HashMap<>();
        params.put("vnp_Version", configVnPay.getVersion());
        params.put("vnp_Command", configVnPay.getCommand());
        params.put("vnp_TmnCode", configVnPay.getTmnCode());
        params.put("vnp_Amount", vnd.multiply(BigDecimal.valueOf(100)).toBigIntegerExact().toString());
        params.put("vnp_CurrCode", "VND");
        params.put("vnp_OrderType", "other");
        params.put("vnp_TxnRef", txnRef);
        params.put("vnp_OrderInfo", "Nap tien vi WorkNest " + txnRef);
        params.put("vnp_Locale", "vn");
        params.put("vnp_ReturnUrl", configVnPay.getReturnUrl());
        params.put("vnp_IpAddr", httpServletRequest.getRemoteAddr());
        params.put("vnp_CreateDate", now.format(VNP_TIME));
        params.put("vnp_ExpireDate", now.plusMinutes(15).format(VNP_TIME));

        String query = ConfigVnPay.buildQuery(params);
        String paymentUrl = configVnPay.getPayUrl() + "?" + query + "&vnp_SecureHash=" + configVnPay.sign(query);

        return PaymentResDTO.builder()
                .status("success")
                .message("Payment URL generated successfully")
                .url(paymentUrl)
                .build();
    }

    /** Kết quả xử lý một phản hồi VNPay; mã theo bảng RspCode của VNPay IPN. */
    enum VnPayOutcome {
        CONFIRMED("00", "Confirm Success"),
        ALREADY_CONFIRMED("02", "Order already confirmed"),
        ORDER_NOT_FOUND("01", "Order not found"),
        INVALID_AMOUNT("04", "Invalid amount"),
        INVALID_SIGNATURE("97", "Invalid signature");

        final String rspCode;
        final String message;

        VnPayOutcome(String rspCode, String message) {
            this.rspCode = rspCode;
            this.message = message;
        }
    }

    record VnPayResult(VnPayOutcome outcome, Transactions transaction) {}

    /**
     * Xử lý chung cho return URL và IPN. Gọi lại nhiều lần (hoặc đồng thời) chỉ cộng ví một lần
     * nhờ khóa dòng giao dịch: chỉ PENDING (hoặc FAILED kèm xác nhận đã thanh toán) mới được chốt,
     * và SUCCESS không bao giờ bị đổi.
     */
    VnPayResult applyVnPayResult(Map<String, String> raw) {
        Map<String, String> fields = new HashMap<>();
        raw.forEach((k, v) -> {
            if (k != null && k.startsWith("vnp_") && v != null) fields.put(k, v);
        });
        String secureHash = fields.remove("vnp_SecureHash");
        fields.remove("vnp_SecureHashType");
        if (!configVnPay.isConfigured() || !configVnPay.verify(ConfigVnPay.buildQuery(fields), secureHash)) {
            return new VnPayResult(VnPayOutcome.INVALID_SIGNATURE, null);
        }

        String txnRef = fields.get("vnp_TxnRef");
        Transactions tx = txnRef == null ? null
                : transactionRepository.findForUpdateByTransactionCode(txnRef).orElse(null);
        if (tx == null || tx.getActivity() != ActivityType.DEPOSIT || "MOMO".equals(tx.getPaymentMethod())) {
            return new VnPayResult(VnPayOutcome.ORDER_NOT_FOUND, null);
        }

        BigDecimal paidVnd;
        try {
            paidVnd = new BigDecimal(fields.getOrDefault("vnp_Amount", "")).movePointLeft(2);
        } catch (NumberFormatException e) {
            return new VnPayResult(VnPayOutcome.INVALID_AMOUNT, tx);
        }
        if (tx.getMoney() == null || tx.getMoney().compareTo(paidVnd) != 0) {
            return new VnPayResult(VnPayOutcome.INVALID_AMOUNT, tx);
        }
        boolean paid = "00".equals(fields.get("vnp_ResponseCode"))
                && "00".equals(fields.getOrDefault("vnp_TransactionStatus", "00"));
        // SUCCESS là trạng thái cuối. FAILED chỉ được "sống lại" khi VNPay ký xác nhận đã thu tiền:
        // thường do scheduler chốt FAILED vì quá hạn trước khi IPN/return đến. Không cộng lại lần hai.
        boolean lateSuccess = tx.getStatus() == TransactionStatus.FAILED && paid;
        if (tx.getStatus() != TransactionStatus.PENDING && !lateSuccess) {
            return new VnPayResult(VnPayOutcome.ALREADY_CONFIRMED, tx);
        }
        if (lateSuccess) {
            log.warn("VNPay txn {} đã FAILED nhưng VNPay xác nhận thanh toán thành công: cộng ví", txnRef);
        }

        if (paid) {
            Payment wallet = paymentRepository.findForUpdateByAccountId(tx.getPayment().getAccount().getId())
                    .orElseThrow(() -> new IllegalStateException("Không tìm thấy ví của giao dịch " + txnRef));
            BigDecimal balance = Optional.ofNullable(wallet.getBalance()).orElse(BigDecimal.ZERO);
            wallet.setBalance(balance.add(tx.getMoney()));
            paymentRepository.save(wallet);
            tx.setStatus(TransactionStatus.SUCCESS);
            tx.setDescription("Nạp tiền thành công");
        } else {
            tx.setStatus(TransactionStatus.FAILED);
            tx.setDescription("Nạp tiền thất bại (mã VNPay " + fields.get("vnp_ResponseCode") + ")");
        }
        transactionRepository.save(tx);
        log.info("VNPay txn {} -> {}", txnRef, tx.getStatus());
        return new VnPayResult(VnPayOutcome.CONFIRMED, tx);
    }

    @Override
    @Transactional
    public ResultPaymentResponseDTO handleVnPayReturn(Map<String, String> vnpParams) {
        CurrentUserService.CurrentUser caller = currentUserService.requireCurrentUser();
        VnPayResult result = applyVnPayResult(vnpParams);
        switch (result.outcome()) {
            case INVALID_SIGNATURE -> throw new BadRequestException("payment.signatureInvalid");
            case ORDER_NOT_FOUND -> throw new NotFoundException("payment.orderNotFound");
            case INVALID_AMOUNT -> throw new BadRequestException("payment.amountMismatch");
            default -> { }
        }
        Transactions tx = result.transaction();
        Account owner = tx.getPayment().getAccount();
        if (!owner.getId().equals(caller.getId()) && !currentUserService.isAdmin(caller)) {
            throw CurrentUserService.forbidden("payment.notOwner");
        }
        User user = userRepository.findByAccount_Id(owner.getId());
        boolean success = tx.getStatus() == TransactionStatus.SUCCESS;
        return ResultPaymentResponseDTO.builder()
                .codeVnp(vnpParams.get("vnp_ResponseCode"))
                .fristName(user != null ? user.getFirstName() : null)
                .lastName(user != null ? user.getLastName() : null)
                .amount(success ? tx.getMoney() : BigDecimal.ZERO)
                .activity(ActivityType.DEPOSIT)
                .description(tx.getDescription())
                .transactionStatus(tx.getStatus())
                .build();
    }

    @Override
    @Transactional
    public Map<String, String> handleVnPayIpn(Map<String, String> vnpParams) {
        VnPayOutcome outcome;
        try {
            outcome = applyVnPayResult(vnpParams).outcome();
        } catch (RuntimeException e) {
            log.error("VNPay IPN lỗi xử lý", e);
            return Map.of("RspCode", "99", "Message", "Unknown error");
        }
        return Map.of("RspCode", outcome.rspCode, "Message", outcome.message);
    }

    /**
     * URL VNPay hết hạn sau 15 phút (vnp_ExpireDate). Sau 60 phút vẫn chưa có kết quả (người dùng đóng
     * trang, cổng lỗi...) thì chốt FAILED để không treo "Đang xử lý". Khoảng dư 45 phút dành cho IPN gửi trễ.
     */
    static final long PENDING_DEPOSIT_TTL_MINUTES = 60;

    @Scheduled(fixedDelay = 10 * 60 * 1000L, initialDelay = 60 * 1000L)
    @Transactional
    public void expireStalePendingDeposits() {
        int n = transactionRepository.expirePendingDeposits(
                LocalDateTime.now().minusMinutes(PENDING_DEPOSIT_TTL_MINUTES),
                "Nạp tiền thất bại (quá hạn thanh toán)");
        if (n > 0) {
            log.info("Đã chốt FAILED {} giao dịch nạp tiền quá hạn", n);
        }
    }

    // ------------------------------------------------------------------ trừ ví

    @Override
    @Transactional
    public WithdrawResponseDTO debitWallet(Account account, BigDecimal amount, String description) {
        if (amount == null || amount.signum() < 0) {
            throw new BadRequestException("payment.amountInvalid");
        }
        Payment wallet = paymentRepository.findForUpdateByAccountId(account.getId())
                .orElseThrow(() -> new BadRequestException("wallet.notFunded"));
        BigDecimal balance = Optional.ofNullable(wallet.getBalance()).orElse(BigDecimal.ZERO);
        if (balance.compareTo(amount) < 0) {
            throw new BadRequestException("wallet.insufficient");
        }
        wallet.setBalance(balance.subtract(amount));
        paymentRepository.save(wallet);

        Transactions transaction = new Transactions();
        transaction.setActivity(ActivityType.WITHDRAW);
        transaction.setMoney(amount);
        transaction.setDescription(description);
        transaction.setStatus(TransactionStatus.SUCCESS);
        transaction.setPayment(wallet);
        transactionRepository.save(transaction);

        return WithdrawResponseDTO.builder()
                .amount(amount)
                .remainingBalance(wallet.getBalance())
                .activityType(ActivityType.WITHDRAW)
                .message(description)
                .transactionStatus(TransactionStatus.SUCCESS)
                .build();
    }

    /**
     * API cũ "trừ ví theo số tiền gửi lên". Giữ để tương thích; frontend mua gói không còn gọi
     * (mua gói nay trừ tiền ngay trong {@code POST /v1/clients/soldpackages} theo giá ở DB).
     */
    @Override
    @Transactional
    public WithdrawResponseDTO handleVnPayWithCallback(BigDecimal vnpAmount, Long userId, String desc) {
        if (vnpAmount == null || vnpAmount.signum() <= 0) {
            throw new BadRequestException("Số tiền không hợp lệ");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("User not found"));
        try {
            return debitWallet(user.getAccount(), vnpAmount, desc);
        } catch (BadRequestException e) {
            BigDecimal balance = paymentRepository.findByAccountId(user.getAccount().getId())
                    .map(Payment::getBalance).orElse(BigDecimal.ZERO);
            return WithdrawResponseDTO.builder()
                    .amount(vnpAmount)
                    .remainingBalance(balance)
                    .activityType(ActivityType.WITHDRAW)
                    .message(e.getMessage())
                    .transactionStatus(TransactionStatus.FAILED)
                    .build();
        }
    }

    // ------------------------------------------------------------------ số dư

    @Override
    public BalanceResponseDTO getLatestBalanceInfo(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("User không tồn tại!"));
        Account account = accountRepository.findById(user.getAccount().getId())
                .orElseThrow(() -> new NotFoundException("Account không tồn tại!"));

        BigDecimal balance = paymentRepository.findByAccountId(account.getId())
                .map(Payment::getBalance)
                .orElse(BigDecimal.ZERO);

        // Chỉ tính giao dịch SUCCESS (giao dịch PENDING/FAILED của VNPay không phải tiền thật)
        List<PaymentSummaryDTO> deposits = paymentRepository.findLatestDeposit(account.getId());
        List<PaymentSummaryDTO> withdraws = paymentRepository.findLatestWithdraw(account.getId());

        BigDecimal latestDeposit = BigDecimal.ZERO;
        LocalDateTime latestDepositDate = null;
        BigDecimal todaySpending = BigDecimal.ZERO;
        LocalDateTime latestSpendingDate = null;

        for (PaymentSummaryDTO d : deposits) {
            latestDeposit = d.getTotalAmount();
            latestDepositDate = d.getLatestTransactionDate();
        }
        for (PaymentSummaryDTO w : withdraws) {
            todaySpending = w.getTotalAmount();
            latestSpendingDate = w.getLatestTransactionDate();
        }

        return BalanceResponseDTO.builder()
                .balance(balance)
                .latestDeposit(latestDeposit)
                .latestDepositDate(latestDepositDate)
                .todaySpending(todaySpending)
                .latestSpendingDate(latestSpendingDate)
                .oldestTransactionDate(paymentRepository.getCreatedAtById(account.getId()))
                .build();
    }

    // ------------------------------------------------------------------ BaseService (không dùng)

    @Override
    public PaymentDTOResponse create(PaymentDTORequest paymentDTORequest) {
        throw new BadRequestException("Ví được tạo tự động khi nạp tiền lần đầu");
    }

    @Override
    public Optional<PaymentDTOResponse> getById(Long aLong) {
        return Optional.empty();
    }

    @Override
    public List<PaymentDTOResponse> getAll() {
        return List.of();
    }

    @Override
    public Boolean deleteById(Long aLong) {
        return false;
    }
}
