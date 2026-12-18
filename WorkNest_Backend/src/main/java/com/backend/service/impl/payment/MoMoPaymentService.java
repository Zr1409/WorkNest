package com.backend.service.impl.payment;

import com.backend.config.momo.ConfigMoMo;
import com.backend.config.momo.MoMoClient;
import com.backend.config.vnpay.ConfigVnPay;
import com.backend.dto.PaymentResDTO;
import com.backend.dto.response.ResultPaymentResponseDTO;
import com.backend.dto.response.payment.PaymentMethodDTO;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.entity.child.payment.Payment;
import com.backend.entity.child.payment.Transactions;
import com.backend.enums.ActivityType;
import com.backend.enums.TransactionStatus;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.repository.PaymentRepository;
import com.backend.repository.TransactionRepository;
import com.backend.repository.UserRepository;
import com.backend.service.CurrentUserService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Nạp ví qua MoMo (API v2 "create", ký HMAC-SHA256). Cùng bất biến với VNPay (xem PAYMENT_FLOW.md):
 * số tiền do server ghi khi tạo giao dịch PENDING; chỉ cộng ví khi chữ ký MoMo hợp lệ, số tiền khớp,
 * {@code resultCode = 0}; khóa dòng giao dịch + ví nên IPN/redirect lặp hoặc đồng thời chỉ cộng một lần.
 *
 * <p>Gọi API MoMo nằm NGOÀI transaction giữ khóa: (1) lưu PENDING và commit, (2) gọi MoMo,
 * (3) lỗi thì chốt FAILED trong transaction riêng.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class MoMoPaymentService {

    public static final String METHOD = "MOMO";
    static final BigDecimal MIN_DEPOSIT = PaymentServiceImpl.MIN_DEPOSIT;
    /** Hạn mức một giao dịch ví MoMo. */
    static final BigDecimal MAX_DEPOSIT = new BigDecimal("50000000");
    /** resultCode MoMo nghĩa là "đang xử lý / chờ người dùng xác nhận": giữ PENDING. */
    static final Set<String> PENDING_CODES = Set.of("1000", "7000", "7002", "9000");
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");
    private static final ZoneId VN_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    private final ConfigMoMo config;
    private final ConfigVnPay configVnPay;
    private final MoMoClient client;
    private final PaymentRepository paymentRepository;
    private final TransactionRepository transactionRepository;
    private final UserRepository userRepository;
    private final CurrentUserService currentUserService;
    private final PlatformTransactionManager transactionManager;

    /** Phương thức nạp tiền để frontend hiện lựa chọn; phương thức chưa cấu hình có {@code enabled = false}. */
    public List<PaymentMethodDTO> methods() {
        return List.of(
                new PaymentMethodDTO("VNPAY", "VNPay", configVnPay.isConfigured(),
                        PaymentServiceImpl.MIN_DEPOSIT, PaymentServiceImpl.MAX_DEPOSIT,
                        "GET /api/v1/payments/vnpay?amount="),
                new PaymentMethodDTO(METHOD, "Ví MoMo", config.isConfigured(), MIN_DEPOSIT, MAX_DEPOSIT,
                        "POST /api/v1/payments/momo?amount="));
    }

    public PaymentResDTO create(BigDecimal amount) {
        if (!config.isConfigured()) throw new BadRequestException("payment.methodUnavailable");
        BigDecimal vnd = validAmount(amount);
        Account account = currentUserService.requireCurrentUser().account();

        String orderId = "MM" + LocalDateTime.now(VN_ZONE).format(TIME) + ConfigVnPay.randomDigits(6);
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.executeWithoutResult(status -> savePending(account, orderId, vnd));

        String amountText = vnd.toBigIntegerExact().toString();
        String orderInfo = "Nap tien vi WorkNest " + orderId;
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("partnerCode", config.getPartnerCode());
        body.put("requestId", orderId);
        body.put("amount", vnd.longValueExact());
        body.put("orderId", orderId);
        body.put("orderInfo", orderInfo);
        body.put("redirectUrl", config.getRedirectUrl());
        body.put("ipnUrl", config.getIpnUrl());
        body.put("requestType", config.getRequestType());
        body.put("extraData", "");
        body.put("autoCapture", true);
        body.put("lang", "vi");
        body.put("signature", config.sign(config.createSignatureData(amountText, "", orderId, orderInfo, orderId)));

        Map<String, Object> response;
        try {
            response = client.create(config.getEndpoint(), body);
        } catch (RuntimeException e) {
            log.error("MoMo create lỗi ({})", e.getClass().getSimpleName());
            failQuietly(orderId, "Nạp tiền thất bại (không kết nối được MoMo)");
            throw new BadRequestException("payment.gatewayError");
        }
        String resultCode = response == null ? null : String.valueOf(response.get("resultCode"));
        Object payUrl = response == null ? null : response.get("payUrl");
        if (!"0".equals(resultCode) || payUrl == null) {
            log.warn("MoMo từ chối tạo đơn {}: resultCode={}", orderId, resultCode);
            failQuietly(orderId, "Nạp tiền thất bại (MoMo từ chối, mã " + resultCode + ")");
            throw new BadRequestException("payment.gatewayError");
        }
        return PaymentResDTO.builder()
                .status("success")
                .message("Payment URL generated successfully")
                .url(payUrl.toString())
                .deeplink(text(response.get("deeplink")))
                .qrCodeUrl(text(response.get("qrCodeUrl")))
                .build();
    }

    private void savePending(Account account, String orderId, BigDecimal vnd) {
        Payment wallet = paymentRepository.findForUpdateByAccountId(account.getId())
                .orElseGet(() -> {
                    Payment created = new Payment();
                    created.setAccount(account);
                    created.setBalance(BigDecimal.ZERO);
                    return paymentRepository.save(created);
                });
        Transactions pending = new Transactions();
        pending.setTransactionCode(orderId);
        pending.setPaymentMethod(METHOD);
        pending.setActivity(ActivityType.DEPOSIT);
        pending.setDescription("Nạp tiền qua MoMo");
        pending.setMoney(vnd);
        pending.setStatus(TransactionStatus.PENDING);
        pending.setPayment(wallet);
        transactionRepository.save(pending);
    }

    private void failQuietly(String orderId, String description) {
        try {
            new TransactionTemplate(transactionManager).executeWithoutResult(status ->
                    transactionRepository.findForUpdateByTransactionCode(orderId).ifPresent(t -> {
                        if (t.getStatus() == TransactionStatus.PENDING) {
                            t.setStatus(TransactionStatus.FAILED);
                            t.setDescription(description);
                            transactionRepository.save(t);
                        }
                    }));
        } catch (RuntimeException e) {
            log.error("Không chốt FAILED được đơn MoMo ({})", e.getClass().getSimpleName());
        }
    }

    static BigDecimal validAmount(BigDecimal amount) {
        if (amount == null || amount.signum() <= 0) throw new BadRequestException("payment.amountInvalid");
        BigDecimal vnd;
        try {
            vnd = amount.setScale(0, RoundingMode.UNNECESSARY);
        } catch (ArithmeticException e) {
            throw new BadRequestException("payment.amountNotInteger");
        }
        if (vnd.compareTo(MIN_DEPOSIT) < 0 || vnd.compareTo(MAX_DEPOSIT) > 0) {
            throw new BadRequestException("payment.momoAmountRange");
        }
        return vnd;
    }

    // ------------------------------------------------------------------ kết quả

    enum Outcome { CONFIRMED, STILL_PENDING, ALREADY_CONFIRMED, ORDER_NOT_FOUND, INVALID_AMOUNT, INVALID_SIGNATURE }

    record Result(Outcome outcome, Transactions transaction, String resultCode) {}

    /** Dùng chung cho IPN và redirect. Gọi trong transaction. */
    Result apply(Map<String, ?> raw) {
        Map<String, String> f = new HashMap<>();
        if (raw != null) raw.forEach((k, v) -> {
            if (k != null && v != null) f.put(k, String.valueOf(v));
        });
        String resultCode = f.get("resultCode");
        if (resultCode == null || !resultCode.matches("[0-9]{1,10}")
                || f.get("orderId") == null || !f.get("orderId").equals(f.get("requestId"))
                || !config.isConfigured() || !config.getPartnerCode().equals(f.get("partnerCode"))
                || !config.verify(config.resultSignatureData(f), f.get("signature"))) {
            return new Result(Outcome.INVALID_SIGNATURE, null, resultCode);
        }
        return settle(f.get("orderId"), f.get("amount"), resultCode);
    }

    /** Chỉ gọi sau khi xác thực IPN hoặc đối soát trực tiếp qua HTTPS. */
    private Result settle(String orderId, String amount, String resultCode) {
        Transactions tx = orderId == null ? null
                : transactionRepository.findForUpdateByTransactionCode(orderId).orElse(null);
        if (tx == null || tx.getActivity() != ActivityType.DEPOSIT || !METHOD.equals(tx.getPaymentMethod())) {
            return new Result(Outcome.ORDER_NOT_FOUND, null, resultCode);
        }
        BigDecimal paidVnd;
        try {
            paidVnd = new BigDecimal(amount == null ? "" : amount);
        } catch (NumberFormatException e) {
            return new Result(Outcome.INVALID_AMOUNT, tx, resultCode);
        }
        if (tx.getMoney() == null || tx.getMoney().compareTo(paidVnd) != 0) {
            return new Result(Outcome.INVALID_AMOUNT, tx, resultCode);
        }
        boolean paid = "0".equals(resultCode);
        boolean lateSuccess = tx.getStatus() == TransactionStatus.FAILED && paid;
        if (tx.getStatus() != TransactionStatus.PENDING && !lateSuccess) {
            return new Result(Outcome.ALREADY_CONFIRMED, tx, resultCode);
        }
        if (!paid && PENDING_CODES.contains(resultCode)) {
            return new Result(Outcome.STILL_PENDING, tx, resultCode);
        }
        if (lateSuccess) log.warn("MoMo đơn {} đã FAILED nhưng MoMo xác nhận thanh toán thành công: cộng ví", orderId);

        if (paid) {
            Payment wallet = paymentRepository.findForUpdateByAccountId(tx.getPayment().getAccount().getId())
                    .orElseThrow(() -> new IllegalStateException("Không tìm thấy ví của giao dịch " + orderId));
            BigDecimal balance = Optional.ofNullable(wallet.getBalance()).orElse(BigDecimal.ZERO);
            wallet.setBalance(balance.add(tx.getMoney()));
            paymentRepository.save(wallet);
            tx.setStatus(TransactionStatus.SUCCESS);
            tx.setDescription("Nạp tiền thành công (MoMo)");
        } else {
            tx.setStatus(TransactionStatus.FAILED);
            tx.setDescription("Nạp tiền thất bại (mã MoMo " + resultCode + ")");
        }
        transactionRepository.save(tx);
        log.info("MoMo đơn {} -> {}", orderId, tx.getStatus());
        return new Result(Outcome.CONFIRMED, tx, resultCode);
    }

    /**
     * IPN: MoMo POST JSON. Trả true khi đã nhận (controller trả 204), false khi dữ liệu không hợp lệ (400).
     */
    @org.springframework.transaction.annotation.Transactional
    public boolean handleIpn(Map<String, Object> body) {
        Outcome outcome = apply(body).outcome();
        return outcome == Outcome.CONFIRMED || outcome == Outcome.ALREADY_CONFIRMED || outcome == Outcome.STILL_PENDING;
    }

    /** Trình duyệt quay về từ MoMo: frontend gửi nguyên query string (partnerCode, orderId, resultCode, signature...). */
    @org.springframework.transaction.annotation.Transactional
    public ResultPaymentResponseDTO handleReturn(Map<String, String> params) {
        CurrentUserService.CurrentUser caller = currentUserService.requireCurrentUser();
        Result result = apply(params);
        switch (result.outcome()) {
            case INVALID_SIGNATURE -> throw new BadRequestException("payment.momoSignatureInvalid");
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
                // Giữ quy ước trang kết quả: "00" = thành công; còn lại là resultCode của MoMo
                .codeVnp(success ? "00" : result.resultCode())
                .fristName(user != null ? user.getFirstName() : null)
                .lastName(user != null ? user.getLastName() : null)
                .amount(success ? tx.getMoney() : BigDecimal.ZERO)
                .activity(ActivityType.DEPOSIT)
                .description(tx.getDescription())
                .transactionStatus(tx.getStatus())
                .build();
    }

    private static String text(Object o) {
        return o == null ? null : o.toString();
    }

    /** Không giữ khóa DB trong thời gian chờ phản hồi từ cổng. */
    boolean reconcile(String orderId) {
        if (!config.isConfigured()) return false;
        String endpoint = config.getEndpoint();
        if (!endpoint.endsWith("/create") || !(endpoint.startsWith("https://")
                || endpoint.startsWith("http://127.0.0.1:8099/"))) return false;
        String requestId = java.util.UUID.randomUUID().toString();
        String raw = "accessKey=" + config.getAccessKey() + "&orderId=" + orderId
                + "&partnerCode=" + config.getPartnerCode() + "&requestId=" + requestId;
        Map<String, Object> body = Map.of("partnerCode", config.getPartnerCode(), "orderId", orderId,
                "requestId", requestId, "lang", "vi", "signature", config.sign(raw));
        var answer = client.create(endpoint.substring(0, endpoint.length() - 6) + "query", body);
        if (answer == null || !orderId.equals(answer.get("orderId"))
                || !requestId.equals(answer.get("requestId"))
                || !config.getPartnerCode().equals(answer.get("partnerCode"))) return false;
        String code = String.valueOf(answer.get("resultCode"));
        if (!Set.of("0", "1005", "1006", "49").contains(code)) return false;
        if ("0".equals(code) && !String.valueOf(answer.get("transId")).matches("[1-9][0-9]*")) return false;
        var result = new TransactionTemplate(transactionManager).execute(status ->
                settle(orderId, String.valueOf(answer.get("amount")), code));
        return result != null && result.outcome() == Outcome.CONFIRMED;
    }

    private final java.util.Map<Long, Long> nextPoll = new java.util.HashMap<>();

    public record Status(String transactionStatus, BigDecimal balance) {}

    /** Chỉ đọc DB. Giới hạn theo tài khoản, kể cả khi đổi mã đơn. */
    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public Status status(String orderId, com.backend.service.OwnershipGuard guard) {
        Long owner = currentUserService.requireCurrentUser().account().getId();
        synchronized (nextPoll) {
            long now = System.currentTimeMillis();
            if (nextPoll.getOrDefault(owner, 0L) > now) return null;
            if (nextPoll.size() > 1024) nextPoll.values().removeIf(until -> until <= now);
            nextPoll.put(owner, now + 2000);
        }
        var tx = transactionRepository.ownedMoMo(orderId, owner)
                .orElseThrow(() -> new NotFoundException("payment.orderNotFound"));
        guard.payment(tx.getPayment().getId());
        return new Status(tx.getStatus().name(), tx.getPayment().getBalance());
    }
}
