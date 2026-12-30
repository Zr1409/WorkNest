package com.backend.service.impl.job;

import com.backend.dto.request.job.JobPlanDTORequest.Milestone;
import com.backend.exception.BadRequestException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/** Một kế hoạch là một tổng tiền cụ thể trong khoảng giá của tin. Đơn vị là đồng. */
public final class PaymentPlan {
    private PaymentPlan() {}

    public static void requireRange(BigDecimal min, BigDecimal max) {
        if (!positiveVnd(min) || !positiveVnd(max) || min.compareTo(max) > 0) {
            throw new BadRequestException("Khoảng ngân sách công việc phải là số nguyên dương, từ thấp đến cao.");
        }
    }

    private static boolean positiveVnd(BigDecimal amount) {
        return amount != null && amount.signum() > 0 && amount.stripTrailingZeros().scale() <= 0;
    }

    public static void requireWithin(BigDecimal amount, BigDecimal min, BigDecimal max) {
        requireRange(min, max);
        if (!positiveVnd(amount) || amount.compareTo(min) < 0 || amount.compareTo(max) > 0) {
            throw new BadRequestException("Ngân sách phải là số nguyên trong khoảng giá của tin tuyển dụng.");
        }
    }

    /** Số tiền đã nhập phải khớp tỷ lệ. Nếu chỉ gửi tỷ lệ, mặc định chia ngân sách tối đa. */
    public static BigDecimal resolve(List<Milestone> rows, BigDecimal min, BigDecimal max) {
        requireRange(min, max);
        if (rows == null || rows.isEmpty()) return BigDecimal.ZERO;
        boolean percentages = rows.stream().anyMatch(row -> row.getPercent() != null);
        boolean amounts = rows.stream().anyMatch(row -> row.getAmount() != null);
        int share = 0;
        BigDecimal total = BigDecimal.ZERO;
        for (Milestone row : rows) {
            if (percentages) {
                if (row.getPercent() == null || row.getPercent() <= 0 || row.getPercent() > 100) {
                    throw new BadRequestException("Cần nhập tỷ lệ từ 1 đến 100% cho từng mốc.");
                }
                share += row.getPercent();
            }
            if (amounts) {
                if (!positiveVnd(row.getAmount())) {
                    throw new BadRequestException("Mỗi mốc phải có số tiền nguyên dương.");
                }
                total = total.add(row.getAmount());
            }
        }
        if (percentages && share != 100) {
            throw new BadRequestException("Tổng tỷ lệ các mốc phải bằng 100%.");
        }
        if (!amounts && !percentages) throw new BadRequestException("Cần nhập tỷ lệ hoặc số tiền cho từng mốc.");
        if (!amounts) total = max;
        requireWithin(total, min, max);
        if (percentages) {
            // Làm tròn tổng lũy kế để không thừa hoặc thiếu đồng khi chia nhỏ.
            int cumulative = 0;
            BigDecimal previous = BigDecimal.ZERO;
            for (Milestone row : rows) {
                cumulative += row.getPercent();
                BigDecimal next = total.multiply(BigDecimal.valueOf(cumulative, 2)).setScale(0, RoundingMode.HALF_UP);
                BigDecimal expected = next.subtract(previous);
                if (expected.signum() <= 0 || (amounts && expected.compareTo(row.getAmount()) != 0)) {
                    throw new BadRequestException("Số tiền từng mốc phải dương và đúng với tỷ lệ đã chia.");
                }
                row.setAmount(expected);
                previous = next;
            }
        }
        return total;
    }
}
