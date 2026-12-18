package com.backend.config.momo;

import java.util.Map;

/** Gọi API tạo thanh toán của MoMo; tách riêng để test không gọi mạng. */
public interface MoMoClient {

    /** POST JSON tới endpoint "create", trả JSON phản hồi (resultCode, payUrl, deeplink, qrCodeUrl...). */
    Map<String, Object> create(String endpoint, Map<String, Object> body);
}
