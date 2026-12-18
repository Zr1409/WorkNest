package com.backend.config.momo;

import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

/**
 * Cấu hình + ký MoMo (API v2 "create", HMAC-SHA256).
 *
 * <p>Khóa lấy từ biến môi trường {@code MOMO_PARTNER_CODE}, {@code MOMO_ACCESS_KEY}, {@code MOMO_SECRET_KEY};
 * thiếu một trong ba thì phương thức MoMo bị tắt. {@code MOMO_IPN_URL} phải là URL công khai của
 * {@code /api/v1/payments/momo-ipn} (MoMo gọi server-to-server).
 */
@lombok.extern.slf4j.Slf4j
@Getter
@Component
public class ConfigMoMo {

    private final String endpoint;
    private final String partnerCode;
    private final String accessKey;
    private final String secretKey;
    private final String redirectUrl;
    private final String ipnUrl;
    private final String requestType;

    public ConfigMoMo(
            @Value("${momo.endpoint:https://test-payment.momo.vn/v2/gateway/api/create}") String endpoint,
            @Value("${momo.partner-code:${MOMO_PARTNER_CODE:}}") String partnerCode,
            @Value("${momo.access-key:${MOMO_ACCESS_KEY:}}") String accessKey,
            @Value("${momo.secret-key:${MOMO_SECRET_KEY:}}") String secretKey,
            @Value("${momo.redirect-url:${UI_URL:${ui.url:http://localhost:5173}}/PaymentResult}") String redirectUrl,
            @Value("${momo.ipn-url:${MOMO_IPN_URL:}}") String ipnUrl,
            @Value("${momo.request-type:captureWallet}") String requestType) {
        this.endpoint = endpoint;
        this.partnerCode = partnerCode;
        this.accessKey = accessKey;
        this.secretKey = secretKey;
        this.redirectUrl = redirectUrl;
        this.ipnUrl = ipnUrl;
        this.requestType = requestType;
    }

    public boolean isConfigured() {
        return missing().isEmpty();
    }

    private java.util.List<String> missing() {
        var invalid = new java.util.ArrayList<String>();
        if (!notBlank(partnerCode)) invalid.add("MOMO_PARTNER_CODE");
        if (!notBlank(accessKey)) invalid.add("MOMO_ACCESS_KEY");
        if (!notBlank(secretKey)) invalid.add("MOMO_SECRET_KEY");
        if (!notBlank(ipnUrl)) invalid.add("MOMO_IPN_URL");
        if (!"captureWallet".equals(requestType) && !"payWithMethod".equals(requestType)) invalid.add("MOMO_REQUEST_TYPE");
        return invalid;
    }

    @jakarta.annotation.PostConstruct
    void reportConfiguration() {
        if (isConfigured()) log.info("MoMo: bật");
        else log.info("MoMo: tắt (thiếu hoặc sai biến {})", String.join(", ", missing()));
    }

    /** Chuỗi ký khi tạo yêu cầu thanh toán (thứ tự khóa theo tài liệu MoMo). */
    public String createSignatureData(String amount, String extraData, String orderId, String orderInfo,
                                      String requestId) {
        return "accessKey=" + accessKey + "&amount=" + amount + "&extraData=" + extraData + "&ipnUrl=" + ipnUrl
                + "&orderId=" + orderId + "&orderInfo=" + orderInfo + "&partnerCode=" + partnerCode
                + "&redirectUrl=" + redirectUrl + "&requestId=" + requestId + "&requestType=" + requestType;
    }

    /** Chuỗi ký của kết quả trả về (IPN và redirect dùng chung). */
    public String resultSignatureData(java.util.Map<String, String> f) {
        return "accessKey=" + accessKey + "&amount=" + v(f, "amount") + "&extraData=" + v(f, "extraData")
                + "&message=" + v(f, "message") + "&orderId=" + v(f, "orderId") + "&orderInfo=" + v(f, "orderInfo")
                + "&orderType=" + v(f, "orderType") + "&partnerCode=" + v(f, "partnerCode")
                + "&payType=" + v(f, "payType") + "&requestId=" + v(f, "requestId")
                + "&responseTime=" + v(f, "responseTime") + "&resultCode=" + v(f, "resultCode")
                + "&transId=" + v(f, "transId");
    }

    public String sign(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secretKey.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Không ký được dữ liệu MoMo", e);
        }
    }

    /** So sánh chữ ký theo thời gian hằng. */
    public boolean verify(String data, String signature) {
        if (signature == null || signature.isBlank()) return false;
        byte[] expected = sign(data).getBytes(StandardCharsets.US_ASCII);
        byte[] actual = signature.toLowerCase(java.util.Locale.ROOT).getBytes(StandardCharsets.US_ASCII);
        return MessageDigest.isEqual(expected, actual);
    }

    private static String v(java.util.Map<String, String> f, String key) {
        String value = f.get(key);
        return value == null ? "" : value;
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
