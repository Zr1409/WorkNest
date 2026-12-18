package com.backend.service.impl.payment;

import com.backend.repository.TransactionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
class MoMoReconciliation {
    private final TransactionRepository transactions;
    private final MoMoPaymentService service;
    private int page;

    @Scheduled(fixedDelay = 600000, initialDelay = 60000)
    void run() {
        var cutoff = LocalDateTime.now().minusMinutes(PaymentServiceImpl.PENDING_DEPOSIT_TTL_MINUTES);
        var orders = transactions.staleMoMo(cutoff, PageRequest.of(page, 10));
        page = orders.size() < 10 ? 0 : page + 1;
        for (String order : orders) {
            try {
                service.reconcile(order);
            } catch (RuntimeException ex) {
                log.warn("MoMo: chưa đối soát được, sẽ thử lại ({})", ex.getClass().getSimpleName());
            }
        }
    }
}
