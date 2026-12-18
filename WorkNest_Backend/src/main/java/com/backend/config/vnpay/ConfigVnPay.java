package com.backend.config.vnpay;

import lombok.Getter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/**
 * Cấu hình + tiện ích ký VNPay.
 *
 * <p>Mã website (TMN code) và khóa bí mật lấy từ biến môi trường {@code VNPAY_TMN_CODE},
 * {@code VNPAY_HASH_SECRET} (file {@code .env}); trước đây bị ghi cứng trong mã nguồn.
 */
@Getter
@Component
public class ConfigVnPay {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final String payUrl;
    private final String returnUrl;
    private final String tmnCode;
    private final String hashSecret;
    private final String version = "2.1.0";
    private final String command = "pay";

    public ConfigVnPay(
            @Value("${vnpay.pay-url:https://sandbox.vnpayment.vn/paymentv2/vpcpay.html}") String payUrl,
            @Value("${vnpay.return-url:${ui.url:http://localhost:5173}/PaymentResult}") String returnUrl,
            @Value("${vnpay.tmn-code:${VNPAY_TMN_CODE:}}") String tmnCode,
            @Value("${vnpay.hash-secret:${VNPAY_HASH_SECRET:}}") String hashSecret) {
        this.payUrl = payUrl;
        this.returnUrl = returnUrl;
        this.tmnCode = tmnCode;
        this.hashSecret = hashSecret;
    }

    public boolean isConfigured() {
        return tmnCode != null && !tmnCode.isBlank() && hashSecret != null && !hashSecret.isBlank();
    }

    /**
     * Chuỗi dữ liệu ký theo chuẩn VNPay 2.1.0: sắp xếp tên tham số, bỏ giá trị rỗng,
     * mã hóa URL (US-ASCII), nối bằng '&'. Dùng cho cả tạo URL lẫn kiểm tra chữ ký trả về.
     */
    public static String buildQuery(Map<String, String> params) {
        List<String> names = new ArrayList<>(params.keySet());
        Collections.sort(names);
        StringBuilder sb = new StringBuilder();
        for (String name : names) {
            String value = params.get(name);
            if (value == null || value.isEmpty()) continue;
            if (!sb.isEmpty()) sb.append('&');
            sb.append(URLEncoder.encode(name, StandardCharsets.US_ASCII))
              .append('=')
              .append(URLEncoder.encode(value, StandardCharsets.US_ASCII));
        }
        return sb.toString();
    }

    public String sign(String data) {
        return hmacSHA512(hashSecret, data);
    }

    /** So sánh chữ ký theo thời gian hằng (không lộ thông tin qua thời gian phản hồi). */
    public boolean verify(String data, String secureHash) {
        if (secureHash == null || secureHash.isBlank()) return false;
        byte[] expected = sign(data).getBytes(StandardCharsets.US_ASCII);
        byte[] actual = secureHash.toLowerCase().getBytes(StandardCharsets.US_ASCII);
        return MessageDigest.isEqual(expected, actual);
    }

    public static String hmacSHA512(final String key, final String data) {
        try {
            Mac hmac512 = Mac.getInstance("HmacSHA512");
            hmac512.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            byte[] result = hmac512.doFinal(data.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(2 * result.length);
            for (byte b : result) {
                sb.append(String.format("%02x", b & 0xff));
            }
            return sb.toString();
        } catch (Exception ex) {
            throw new IllegalStateException("Không ký được dữ liệu VNPay", ex);
        }
    }

    public static String randomDigits(int len) {
        StringBuilder sb = new StringBuilder(len);
        for (int i = 0; i < len; i++) {
            sb.append(RANDOM.nextInt(10));
        }
        return sb.toString();
    }
}
