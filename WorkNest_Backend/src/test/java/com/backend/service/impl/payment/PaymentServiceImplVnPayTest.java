package com.backend.service.impl.payment;

import com.backend.config.vnpay.ConfigVnPay;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.payment.Payment;
import com.backend.entity.child.payment.Transactions;
import com.backend.enums.ActivityType;
import com.backend.enums.TransactionStatus;
import com.backend.exception.BadRequestException;
import com.backend.repository.AccountRepository;
import com.backend.repository.PaymentRepository;
import com.backend.repository.TransactionRepository;
import com.backend.repository.UserRepository;
import com.backend.service.CurrentUserService;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Luồng nạp tiền VNPay: chỉ cộng ví khi chữ ký + số tiền hợp lệ, và chỉ cộng một lần. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PaymentServiceImplVnPayTest {

    private static final String SECRET = "TEST_SECRET_FOR_UNIT_TEST_ONLY_X";

    @Mock HttpServletRequest request;
    @Mock UserRepository userRepository;
    @Mock AccountRepository accountRepository;
    @Mock PaymentRepository paymentRepository;
    @Mock TransactionRepository transactionRepository;
    @Mock CurrentUserService currentUserService;

    ConfigVnPay config;
    PaymentServiceImpl service;
    Payment wallet;
    Transactions pending;

    @BeforeEach
    void setUp() {
        config = new ConfigVnPay("https://sandbox.example/pay", "http://localhost:5173/PaymentResult", "TMN01", SECRET);
        service = new PaymentServiceImpl(request, userRepository, accountRepository, paymentRepository,
                transactionRepository, config, currentUserService);

        Account account = new Account();
        account.setId(7L);
        wallet = new Payment();
        wallet.setId(1L);
        wallet.setAccount(account);
        wallet.setBalance(new BigDecimal("100000"));

        pending = new Transactions();
        pending.setTransactionCode("20261121120000123456");
        pending.setActivity(ActivityType.DEPOSIT);
        pending.setMoney(new BigDecimal("50000"));
        pending.setStatus(TransactionStatus.PENDING);
        pending.setPayment(wallet);

        when(transactionRepository.findForUpdateByTransactionCode("20261121120000123456"))
                .thenReturn(Optional.of(pending));
        when(paymentRepository.findForUpdateByAccountId(7L)).thenReturn(Optional.of(wallet));
    }

    private Map<String, String> signed(String amountTimes100, String responseCode) {
        Map<String, String> p = new HashMap<>();
        p.put("vnp_TxnRef", "20261121120000123456");
        p.put("vnp_Amount", amountTimes100);
        p.put("vnp_ResponseCode", responseCode);
        p.put("vnp_TransactionStatus", responseCode);
        p.put("vnp_OrderInfo", "Nap tien vi WorkNest 20261121120000123456");
        p.put("vnp_TmnCode", "TMN01");
        p.put("vnp_SecureHash", config.sign(ConfigVnPay.buildQuery(p)));
        return p;
    }

    @Test
    void validPaymentCreditsWalletOnce() {
        Map<String, String> params = signed("5000000", "00");

        var first = service.applyVnPayResult(params);
        assertEquals(PaymentServiceImpl.VnPayOutcome.CONFIRMED, first.outcome());
        assertEquals(TransactionStatus.SUCCESS, pending.getStatus());
        assertEquals(0, new BigDecimal("150000").compareTo(wallet.getBalance()));

        // IPN và return URL cùng đến → lần hai không cộng thêm
        var second = service.applyVnPayResult(params);
        assertEquals(PaymentServiceImpl.VnPayOutcome.ALREADY_CONFIRMED, second.outcome());
        assertEquals(0, new BigDecimal("150000").compareTo(wallet.getBalance()));
    }

    @Test
    void tamperedAmountIsRejectedEvenWithoutSignatureChange() {
        Map<String, String> params = signed("5000000", "00");
        params.put("vnp_Amount", "500000000"); // sửa số tiền sau khi ký

        var result = service.applyVnPayResult(params);
        assertEquals(PaymentServiceImpl.VnPayOutcome.INVALID_SIGNATURE, result.outcome());
        assertEquals(TransactionStatus.PENDING, pending.getStatus());
        assertEquals(0, new BigDecimal("100000").compareTo(wallet.getBalance()));
    }

    @Test
    void signedAmountDifferentFromOrderIsRejected() {
        var result = service.applyVnPayResult(signed("9900000", "00"));
        assertEquals(PaymentServiceImpl.VnPayOutcome.INVALID_AMOUNT, result.outcome());
        assertEquals(0, new BigDecimal("100000").compareTo(wallet.getBalance()));
    }

    @Test
    void missingSignatureIsRejected() {
        Map<String, String> params = signed("5000000", "00");
        params.remove("vnp_SecureHash");
        assertEquals(PaymentServiceImpl.VnPayOutcome.INVALID_SIGNATURE, service.applyVnPayResult(params).outcome());
    }

    @Test
    void failedPaymentMarksFailedWithoutCredit() {
        var result = service.applyVnPayResult(signed("5000000", "24"));
        assertEquals(PaymentServiceImpl.VnPayOutcome.CONFIRMED, result.outcome());
        assertEquals(TransactionStatus.FAILED, pending.getStatus());
        assertEquals(0, new BigDecimal("100000").compareTo(wallet.getBalance()));
    }

    @Test
    void lateSuccessAfterExpiryCreditsOnceAndFailureStaysFailed() {
        pending.setStatus(TransactionStatus.FAILED); // scheduler đã chốt quá hạn

        // VNPay báo thất bại muộn: giữ FAILED, không cộng
        assertEquals(PaymentServiceImpl.VnPayOutcome.ALREADY_CONFIRMED,
                service.applyVnPayResult(signed("5000000", "24")).outcome());
        assertEquals(TransactionStatus.FAILED, pending.getStatus());

        // VNPay xác nhận đã thu tiền: cộng đúng một lần
        assertEquals(PaymentServiceImpl.VnPayOutcome.CONFIRMED,
                service.applyVnPayResult(signed("5000000", "00")).outcome());
        assertEquals(TransactionStatus.SUCCESS, pending.getStatus());
        assertEquals(0, new BigDecimal("150000").compareTo(wallet.getBalance()));

        assertEquals("02", service.handleVnPayIpn(signed("5000000", "00")).get("RspCode"));
        assertEquals(0, new BigDecimal("150000").compareTo(wallet.getBalance()));
    }

    @Test
    void successIsFinalEvenIfLaterReportedFailed() {
        service.applyVnPayResult(signed("5000000", "00"));
        assertEquals(PaymentServiceImpl.VnPayOutcome.ALREADY_CONFIRMED,
                service.applyVnPayResult(signed("5000000", "24")).outcome());
        assertEquals(TransactionStatus.SUCCESS, pending.getStatus());
        assertEquals(0, new BigDecimal("150000").compareTo(wallet.getBalance()));
    }

    @Test
    void lateSuccessWithWrongAmountIsRejected() {
        pending.setStatus(TransactionStatus.FAILED);
        assertEquals(PaymentServiceImpl.VnPayOutcome.INVALID_AMOUNT,
                service.applyVnPayResult(signed("9900000", "00")).outcome());
        assertEquals(TransactionStatus.FAILED, pending.getStatus());
        assertEquals(0, new BigDecimal("100000").compareTo(wallet.getBalance()));
    }

    @Test
    void unknownOrderIsRejected() {
        Map<String, String> p = new HashMap<>();
        p.put("vnp_TxnRef", "999");
        p.put("vnp_Amount", "5000000");
        p.put("vnp_ResponseCode", "00");
        p.put("vnp_SecureHash", config.sign(ConfigVnPay.buildQuery(p)));
        assertEquals(PaymentServiceImpl.VnPayOutcome.ORDER_NOT_FOUND, service.applyVnPayResult(p).outcome());
    }

    @Test
    void ipnReturnsVnPayResponseCodes() {
        assertEquals("00", service.handleVnPayIpn(signed("5000000", "00")).get("RspCode"));
        assertEquals("02", service.handleVnPayIpn(signed("5000000", "00")).get("RspCode"));
        Map<String, String> bad = signed("5000000", "00");
        bad.put("vnp_SecureHash", "deadbeef");
        assertEquals("97", service.handleVnPayIpn(bad).get("RspCode"));
    }

    @Test
    void debitRejectsInsufficientBalanceAndNegativeAmount() {
        Account account = wallet.getAccount();
        assertThrows(BadRequestException.class,
                () -> service.debitWallet(account, new BigDecimal("100001"), "Gói vàng"));
        assertThrows(BadRequestException.class,
                () -> service.debitWallet(account, new BigDecimal("-5"), "x"));
        assertEquals(0, new BigDecimal("100000").compareTo(wallet.getBalance()));

        service.debitWallet(account, new BigDecimal("40000"), "Gói bạc");
        assertEquals(0, new BigDecimal("60000").compareTo(wallet.getBalance()));
        verify(transactionRepository).save(any(Transactions.class));
    }
}
