package com.backend.dto.response.payment;

import java.math.BigDecimal;

/**
 * Một phương thức nạp tiền.
 *
 * @param code     VNPAY | MOMO — gửi kèm khi gọi API tạo thanh toán tương ứng
 * @param enabled  false khi server chưa cấu hình khóa của cổng (frontend nên ẩn/khóa lựa chọn)
 * @param endpoint API tạo thanh toán của phương thức (gợi ý cho frontend)
 */
public record PaymentMethodDTO(String code, String name, boolean enabled, BigDecimal minAmount,
                               BigDecimal maxAmount, String endpoint) {
}
