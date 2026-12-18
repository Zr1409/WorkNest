package com.backend.dto;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class PaymentResDTO {
    private String status;
    private String codeVnp;
    private String message;
    private String url;
    /** Chỉ MoMo: link mở app MoMo trên điện thoại và ảnh QR (có thể null). */
    private String deeplink;
    private String qrCodeUrl;
}
