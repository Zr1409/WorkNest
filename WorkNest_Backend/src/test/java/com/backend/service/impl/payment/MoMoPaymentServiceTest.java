package com.backend.service.impl.payment;

import com.backend.config.momo.ConfigMoMo;
import com.backend.config.momo.MoMoClient;
import com.backend.config.vnpay.ConfigVnPay;
import com.backend.dto.PaymentResDTO;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.payment.Payment;
import com.backend.entity.child.payment.Transactions;
import com.backend.enums.ActivityType;
import com.backend.enums.TransactionStatus;
import com.backend.exception.BadRequestException;
import com.backend.repository.PaymentRepository;
import com.backend.repository.TransactionRepository;
import com.backend.repository.UserRepository;
import com.backend.service.CurrentUserService;
import com.backend.service.CurrentUserService.CurrentUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Nạp tiền MoMo: chỉ cộng ví khi chữ ký + số tiền hợp lệ và resultCode = 0, và chỉ cộng một lần. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class MoMoPaymentServiceTest {

    private static final String SECRET = "MOMO_TEST_SECRET_FOR_UNIT_TEST_ONLY";
    private static final String ORDER = "MM20261128120000123456";

    @Mock MoMoClient client;
    @Mock PaymentRepository paymentRepository;
    @Mock TransactionRepository transactionRepository;
    @Mock UserRepository userRepository;
    @Mock CurrentUserService currentUserService;
    @Mock PlatformTransactionManager transactionManager;

    ConfigMoMo config;
    MoMoPaymentService service;
    Payment wallet;
    Transactions pending;

    @BeforeEach
    void setUp() {
        config = new ConfigMoMo("https://momo.example/create", "MOMOTEST", "ACCESSKEY", SECRET,
                "http://localhost:5173/PaymentResult", "https://api.example/api/v1/payments/momo-ipn", "captureWallet");
        ConfigVnPay vnpay = new ConfigVnPay("https://sandbox.example/pay", "http://localhost:5173/PaymentResult", "", "");
        when(transactionManager.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
        service = new MoMoPaymentService(config, vnpay, client, paymentRepository, transactionRepository,
                userRepository, currentUserService, transactionManager);

        Account account = new Account();
        account.setId(7L);
        wallet = new Payment();
        wallet.setId(1L);
        wallet.setAccount(account);
        wallet.setBalance(new BigDecimal("100000"));

        pending = new Transactions();
        pending.setTransactionCode(ORDER);
        pending.setPaymentMethod("MOMO");
        pending.setActivity(ActivityType.DEPOSIT);
        pending.setMoney(new BigDecimal("50000"));
        pending.setStatus(TransactionStatus.PENDING);
        pending.setPayment(wallet);

        when(transactionRepository.findForUpdateByTransactionCode(ORDER)).thenReturn(Optional.of(pending));
        when(paymentRepository.findForUpdateByAccountId(7L)).thenReturn(Optional.of(wallet));
        when(currentUserService.requireCurrentUser()).thenReturn(new CurrentUser(account, null));
    }

    private Map<String, Object> signed(String amount, String resultCode) {
        Map<String, String> p = new HashMap<>();
        p.put("partnerCode", "MOMOTEST");
        p.put("orderId", ORDER);
        p.put("requestId", ORDER);
        p.put("amount", amount);
        p.put("orderInfo", "Nap tien vi WorkNest " + ORDER);
        p.put("orderType", "momo_wallet");
        p.put("transId", "4088878653");
        p.put("resultCode", resultCode);
        p.put("message", "Successful.");
        p.put("payType", "qr");
        p.put("responseTime", "1764300000000");
        p.put("extraData", "");
        p.put("signature", config.sign(config.resultSignatureData(p)));
        return new HashMap<>(p);
    }

    @Test
    void validIpnCreditsWalletOnce() {
        Map<String, Object> ipn = signed("50000", "0");
        ipn.put("amount", 50000L); // MoMo gửi số trong JSON

        assertTrue(service.handleIpn(ipn));
        assertEquals(TransactionStatus.SUCCESS, pending.getStatus());
        assertEquals(0, new BigDecimal("150000").compareTo(wallet.getBalance()));

        assertTrue(service.handleIpn(ipn)); // IPN lặp → không cộng thêm
        assertEquals(MoMoPaymentService.Outcome.ALREADY_CONFIRMED, service.apply(ipn).outcome());
        assertEquals(0, new BigDecimal("150000").compareTo(wallet.getBalance()));
    }

    @Test
    void tamperedAmountIsRejected() {
        Map<String, Object> ipn = signed("50000", "0");
        ipn.put("amount", "5000000");
        assertFalse(service.handleIpn(ipn));
        assertEquals(MoMoPaymentService.Outcome.INVALID_SIGNATURE, service.apply(ipn).outcome());
        assertEquals(TransactionStatus.PENDING, pending.getStatus());
        assertEquals(0, new BigDecimal("100000").compareTo(wallet.getBalance()));
    }

    @Test
    void signedAmountDifferentFromOrderIsRejected() {
        assertEquals(MoMoPaymentService.Outcome.INVALID_AMOUNT, service.apply(signed("99000", "0")).outcome());
        assertEquals(0, new BigDecimal("100000").compareTo(wallet.getBalance()));
    }

    @Test
    void otherPartnerCodeIsRejected() {
        Map<String, Object> ipn = signed("50000", "0");
        ipn.put("partnerCode", "OTHER");
        assertEquals(MoMoPaymentService.Outcome.INVALID_SIGNATURE, service.apply(ipn).outcome());
    }

    @Test
    void failureMarksFailedWithoutCredit() {
        assertEquals(MoMoPaymentService.Outcome.CONFIRMED, service.apply(signed("50000", "1006")).outcome());
        assertEquals(TransactionStatus.FAILED, pending.getStatus());
        assertEquals(0, new BigDecimal("100000").compareTo(wallet.getBalance()));
    }

    @Test
    void processingCodeKeepsPending() {
        assertEquals(MoMoPaymentService.Outcome.STILL_PENDING, service.apply(signed("50000", "7000")).outcome());
        assertEquals(TransactionStatus.PENDING, pending.getStatus());
    }

    @Test
    void lateSuccessAfterExpiryIsCreditedOnce() {
        pending.setStatus(TransactionStatus.FAILED);
        assertEquals(MoMoPaymentService.Outcome.CONFIRMED, service.apply(signed("50000", "0")).outcome());
        assertEquals(TransactionStatus.SUCCESS, pending.getStatus());
        assertEquals(0, new BigDecimal("150000").compareTo(wallet.getBalance()));
    }

    @Test
    void vnpayOrderCannotBeSettledThroughMoMo() {
        pending.setPaymentMethod("VNPAY");
        assertEquals(MoMoPaymentService.Outcome.ORDER_NOT_FOUND, service.apply(signed("50000", "0")).outcome());
        assertEquals(TransactionStatus.PENDING, pending.getStatus());
    }

    @Test
    void returnOfAnotherAccountIsForbidden() {
        Account other = new Account();
        other.setId(99L);
        when(currentUserService.requireCurrentUser()).thenReturn(new CurrentUser(other, null));
        Map<String, String> params = new HashMap<>();
        signed("50000", "0").forEach((k, v) -> params.put(k, String.valueOf(v)));
        assertThrows(com.backend.exception.UnauthorizedException.class, () -> service.handleReturn(params));
    }

    @Test
    void createSignsRequestAndReturnsPayUrl() {
        when(client.create(eq("https://momo.example/create"), anyMap()))
                .thenReturn(Map.of("resultCode", 0, "payUrl", "https://momo.example/pay/abc", "deeplink", "momo://abc"));

        PaymentResDTO res = service.create(new BigDecimal("50000"));
        assertEquals("https://momo.example/pay/abc", res.getUrl());
        assertEquals("momo://abc", res.getDeeplink());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, Object>> body = ArgumentCaptor.forClass(Map.class);
        verify(client).create(anyString(), body.capture());
        Map<String, Object> b = body.getValue();
        String orderId = (String) b.get("orderId");
        assertTrue(orderId.startsWith("MM"));
        assertEquals(50000L, b.get("amount"));
        String expected = config.sign(config.createSignatureData("50000", "", orderId, (String) b.get("orderInfo"), orderId));
        assertEquals(expected, b.get("signature"));

        ArgumentCaptor<Transactions> saved = ArgumentCaptor.forClass(Transactions.class);
        verify(transactionRepository).save(saved.capture());
        assertEquals("MOMO", saved.getValue().getPaymentMethod());
        assertEquals(TransactionStatus.PENDING, saved.getValue().getStatus());
        assertEquals(0, new BigDecimal("50000").compareTo(saved.getValue().getMoney()));
    }

    @Test
    void gatewayRejectionFailsOrder() {
        when(client.create(anyString(), anyMap())).thenReturn(Map.of("resultCode", 22, "message", "bad"));
        Transactions[] created = new Transactions[1];
        when(transactionRepository.save(any())).thenAnswer(inv -> created[0] = inv.getArgument(0));
        when(transactionRepository.findForUpdateByTransactionCode(startsWith("MM2")))
                .thenAnswer(inv -> Optional.ofNullable(created[0]));

        assertThrows(BadRequestException.class, () -> service.create(new BigDecimal("50000")));
        assertEquals(TransactionStatus.FAILED, created[0].getStatus());
    }

    @Test
    void amountLimitsAndDisabledGateway() {
        assertThrows(BadRequestException.class, () -> service.create(new BigDecimal("9999")));
        assertThrows(BadRequestException.class, () -> service.create(new BigDecimal("50000001")));
        assertThrows(BadRequestException.class, () -> service.create(new BigDecimal("10000.5")));

        ConfigMoMo off = new ConfigMoMo("https://momo.example/create", "", "", "", "r", "i", "captureWallet");
        MoMoPaymentService disabled = new MoMoPaymentService(off, new ConfigVnPay("u", "r", "", ""), client,
                paymentRepository, transactionRepository, userRepository, currentUserService, transactionManager);
        assertThrows(BadRequestException.class, () -> disabled.create(new BigDecimal("50000")));
        assertFalse(disabled.methods().stream().filter(m -> m.code().equals("MOMO")).findFirst().orElseThrow().enabled());
        verifyNoInteractions(client);
    }

    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.ValueSource(strings = {"9000", "1000", "7000", "7002", "1006", "1005", "49"})
    void nonSuccessDoesNotCredit(String code) {
        assertTrue(service.handleIpn(signed("50000", code)));
        assertEquals(java.util.Set.of("1006", "1005", "49").contains(code)
                ? TransactionStatus.FAILED : TransactionStatus.PENDING, pending.getStatus());
        assertEquals(new BigDecimal("100000"), wallet.getBalance());
    }

    @Test
    void missingIpnDisablesCreation() {
        assertFalse(new ConfigMoMo(config.getEndpoint(), config.getPartnerCode(), config.getAccessKey(),
                config.getSecretKey(), config.getRedirectUrl(), "", config.getRequestType()).isConfigured());
    }

    @Test
    void signedQueryAndLateIpnCreditOnce() {
        when(client.create(eq("https://momo.example/query"), anyMap())).thenAnswer(invocation -> {
            Map<String, Object> fields = invocation.getArgument(1);
            assertEquals(config.sign("accessKey=" + config.getAccessKey() + "&orderId=" + ORDER
                    + "&partnerCode=" + config.getPartnerCode() + "&requestId=" + fields.get("requestId")),
                    fields.get("signature"));
            return Map.of("partnerCode", config.getPartnerCode(), "requestId", fields.get("requestId"),
                    "orderId", ORDER, "amount", 50000, "resultCode", 0, "transId", 123L);
        });
        assertTrue(service.reconcile(ORDER));
        assertTrue(service.handleIpn(signed("50000", "0")));
        assertEquals(new BigDecimal("150000"), wallet.getBalance());
    }

    @Test
    void unrelatedQueryCannotSettle() {
        when(client.create(anyString(), anyMap())).thenReturn(Map.of("resultCode", 0, "orderId", "other"));
        assertFalse(service.reconcile(ORDER));
        assertEquals(TransactionStatus.PENDING, pending.getStatus());
    }
}
