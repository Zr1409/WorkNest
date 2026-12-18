package com.backend.service.intf.payment;

import com.backend.dto.PaymentResDTO;
import com.backend.dto.request.payment.PaymentDTORequest;
import com.backend.dto.response.ResultPaymentResponseDTO;
import com.backend.dto.response.payment.BalanceResponseDTO;
import com.backend.dto.response.payment.PaymentDTOResponse;
import com.backend.dto.response.payment.WithdrawResponseDTO;
import com.backend.entity.child.account.Account;
import com.backend.service.BaseService;

import java.math.BigDecimal;
import java.util.Map;

public interface PaymentService extends BaseService<PaymentDTORequest, PaymentDTOResponse, Long> {
    PaymentResDTO createVnPayPayment(BigDecimal amount);

    /** Kết quả trả về trình duyệt (return URL): kiểm tra chữ ký, chỉ chủ giao dịch xem được. */
    ResultPaymentResponseDTO handleVnPayReturn(Map<String, String> vnpParams);

    /** IPN server-to-server của VNPay; trả {RspCode, Message} theo chuẩn VNPay. */
    Map<String, String> handleVnPayIpn(Map<String, String> vnpParams);

    /** Trừ ví (có khóa dòng). Ném BadRequestException nếu số dư không đủ. */
    WithdrawResponseDTO debitWallet(Account account, BigDecimal amount, String description);

    WithdrawResponseDTO handleVnPayWithCallback(BigDecimal vnpAmount, Long userId,String desc);

    BalanceResponseDTO getLatestBalanceInfo(Long userId);
}
