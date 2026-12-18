package com.backend.controller;

import com.backend.service.OwnershipGuard;
import lombok.RequiredArgsConstructor;
import com.backend.dto.PaymentResDTO;
import com.backend.dto.ResponseObject;
import com.backend.dto.response.ResultPaymentResponseDTO;
import com.backend.dto.response.payment.BalanceResponseDTO;
import com.backend.dto.response.payment.WithdrawResponseDTO;
import com.backend.service.intf.payment.PaymentService;
import com.backend.service.impl.payment.MoMoPaymentService;
import com.backend.dto.response.payment.PaymentMethodDTO;
import org.springframework.http.HttpStatus;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/payments")
@RequiredArgsConstructor
public class PaymentController {
    private final OwnershipGuard ownershipGuard;


    private final PaymentService paymentService;
    private final MoMoPaymentService moMoPaymentService;

    @GetMapping("/momo/status")
    public ResponseEntity<ResponseObject<MoMoPaymentService.Status>> status(@RequestParam("orderId") String orderId) {
        var data = moMoPaymentService.status(orderId, ownershipGuard);
        int code = data == null ? 429 : 200;
        return ResponseEntity.status(code).cacheControl(org.springframework.http.CacheControl.noStore())
                .body(ResponseObject.<MoMoPaymentService.Status>builder().message(HttpStatus.valueOf(code).getReasonPhrase())
                        .status(code).data(data).build());
    }

    /** Các phương thức nạp tiền (VNPay, MoMo) và trạng thái bật/tắt, hạn mức. */
    @GetMapping("/methods")
    public ResponseEntity<ResponseObject<List<PaymentMethodDTO>>> methods() {
        return ResponseEntity.ok(ResponseObject.<List<PaymentMethodDTO>>builder()
                .message("OK").status(200).data(moMoPaymentService.methods()).build());
    }

    /** Tạo giao dịch nạp tiền (PENDING) qua MoMo và trả payUrl (kèm deeplink, qrCodeUrl nếu có). */
    @PostMapping("/momo")
    public ResponseEntity<ResponseObject<PaymentResDTO>> momo(@RequestParam("amount") BigDecimal amount) {
        return ResponseEntity.ok(ResponseObject.<PaymentResDTO>builder()
                .message("Tạo thanh toán thành công!").status(200).data(moMoPaymentService.create(amount)).build());
    }

    /** Trình duyệt quay về từ MoMo: frontend gửi nguyên tham số trên URL (partnerCode, orderId, resultCode, signature...). */
    @PostMapping("/momo-callback")
    public ResponseEntity<ResponseObject<ResultPaymentResponseDTO>> momoCallback(@RequestBody Map<String, String> params) {
        return ResponseEntity.ok(ResponseObject.<ResultPaymentResponseDTO>builder()
                .message("Xử lý giao dịch thành công!").status(200).data(moMoPaymentService.handleReturn(params)).build());
    }

    /** IPN MoMo (server-to-server, công khai, xác thực bằng chữ ký HMAC-SHA256). Đã nhận → 204 theo yêu cầu MoMo. */
    @PostMapping("/momo-ipn")
    public ResponseEntity<Void> momoIpn(@RequestBody Map<String, Object> body) {
        return moMoPaymentService.handleIpn(body)
                ? ResponseEntity.status(HttpStatus.NO_CONTENT).build()
                : ResponseEntity.badRequest().build();
    }

    /**
     * Tạo giao dịch nạp tiền (PENDING) cho người đang đăng nhập và trả URL VNPay đã ký.
     */
    @GetMapping("/vnpay")
    public ResponseEntity<ResponseObject<PaymentResDTO>> vnpay(@RequestParam("amount") BigDecimal amount) {
        PaymentResDTO paymentRes = paymentService.createVnPayPayment(amount);
        return ResponseEntity.ok(
                ResponseObject.<PaymentResDTO>builder()
                        .message("Tạo thanh toán thành công!")
                        .status(200)
                        .data(paymentRes)
                        .build()
        );
    }

    /**
     * Trình duyệt quay về từ VNPay: frontend gửi nguyên các tham số vnp_* trên URL.
     * Backend kiểm tra chữ ký + số tiền với giao dịch đã tạo; cộng ví đúng một lần.
     */
    @PostMapping("/vnpay-callback")
    public ResponseEntity<ResponseObject<ResultPaymentResponseDTO>> vnpayCallback(
            @RequestBody Map<String, String> vnpParams) {
        ResultPaymentResponseDTO result = paymentService.handleVnPayReturn(vnpParams);
        return ResponseEntity.ok(
                ResponseObject.<ResultPaymentResponseDTO>builder()
                        .message("Xử lý giao dịch thành công!")
                        .status(200)
                        .data(result)
                        .build()
        );
    }

    /**
     * IPN (Instant Payment Notification) — VNPay gọi trực tiếp server, không qua trình duyệt.
     * Công khai nhưng chỉ chấp nhận dữ liệu có chữ ký hợp lệ. Cấu hình URL này trên cổng VNPay.
     */
    @GetMapping("/vnpay-ipn")
    public Map<String, String> vnpayIpn(@RequestParam Map<String, String> vnpParams) {
        return paymentService.handleVnPayIpn(vnpParams);
    }


    /**
     * Xử lý rút tiền qua VNPAY
     */
    @PostMapping("/vnpay-with-callback")
    public ResponseEntity<ResponseObject<WithdrawResponseDTO>> vnpayWithCallback(
            @RequestParam("vnp_Amount") BigDecimal vnpAmount,
            @RequestParam("userId") Long userId,
            @RequestParam("desc") String desc

    ) {
        ownershipGuard.user(userId); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        WithdrawResponseDTO withdrawResponse = paymentService.handleVnPayWithCallback(vnpAmount, userId,desc);
        return ResponseEntity.ok(
                ResponseObject.<WithdrawResponseDTO>builder()
                        .message("Rút tiền thành công!")
                        .status(200)
                        .data(withdrawResponse)
                        .build()
        );
    }

    /**
     * Lấy thông tin số dư, lần nạp và lần tiêu gần nhất
     */
    @GetMapping("/balance")
    public ResponseEntity<ResponseObject<BalanceResponseDTO>> getLatestBalanceInfo(
            @RequestParam("userId") Long userId) {
        ownershipGuard.user(userId); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        BalanceResponseDTO balanceInfo = paymentService.getLatestBalanceInfo(userId);
        return ResponseEntity.ok(
                ResponseObject.<BalanceResponseDTO>builder()
                        .message("Lấy thông tin số dư thành công!")
                        .status(200)
                        .data(balanceInfo)
                        .build()
        );
    }
}
