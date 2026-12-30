package com.backend.service.impl.job;

import com.backend.dto.request.job.JobPlanDTORequest.Milestone;
import com.backend.exception.BadRequestException;
import org.junit.jupiter.api.Test;
import java.math.BigDecimal;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class PaymentPlanTest {
    private static final BigDecimal MIN = BigDecimal.valueOf(4000000);
    private static final BigDecimal MAX = BigDecimal.valueOf(8000000);

    private Milestone row(Integer percent, Integer amount) {
        return new Milestone("Mốc", null, percent, amount == null ? null : BigDecimal.valueOf(amount), 1);
    }

    @Test
    void percentOnlyUsesMaximumAndRoundingNeverLosesOneDong() {
        var plan = List.of(row(20, null), row(50, null), row(30, null));
        assertEquals(MAX, PaymentPlan.resolve(plan, MIN, MAX));
        assertEquals(List.of(1600000, 4000000, 2400000), plan.stream().map(m -> m.getAmount().intValueExact()).toList());
        var halves = List.of(row(50, null), row(50, null));
        PaymentPlan.resolve(halves, MIN, MAX.add(BigDecimal.ONE));
        assertEquals(4000001, halves.getFirst().getAmount().intValueExact());
        assertEquals(4000000, halves.getLast().getAmount().intValueExact());
    }

    @Test
    void acceptsAgreedTotalWithinRangeAndAmountOnlyPlans() {
        assertEquals(BigDecimal.valueOf(6000000), PaymentPlan.resolve(
                List.of(row(30, 1800000), row(70, 4200000)), MIN, MAX));
        assertEquals(MIN, PaymentPlan.resolve(List.of(row(null, 4000000)), MIN, MAX));
    }

    @Test
    void rejectsConflictingIncompleteOrOutOfRangeAmounts() {
        for (var plan : List.of(List.of(row(20, 2000000), row(80, 6000000)), List.of(row(100, 3999999)),
                List.of(row(100, 8000001)), List.of(row(20, null), row(80, 6400000)),
                List.of(row(50, null)), List.of(row(null, null)), List.of(row(100, null), row(0, null)))) {
            assertThrows(BadRequestException.class, () -> PaymentPlan.resolve(plan, MIN, MAX));
        }
    }
}
