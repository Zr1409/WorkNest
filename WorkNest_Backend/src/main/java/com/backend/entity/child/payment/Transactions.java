package com.backend.entity.child.payment;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import com.backend.entity.AbstractEntity;
import com.backend.enums.ActivityType;
import com.backend.enums.TransactionStatus;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Table(name = "transactions")
@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Transactions extends AbstractEntity<Long> {

    /** Mã giao dịch cổng thanh toán (vnp_TxnRef) cho nạp tiền; NULL với giao dịch nội bộ. */
    @Column(name = "transaction_code", length = 64, unique = true)
    private String transactionCode;

    /** Cổng nạp tiền: VNPAY, MOMO; NULL với giao dịch nội bộ. */
    @Column(name = "payment_method", length = 20)
    private String paymentMethod;

    @Column(name = "money")
    private BigDecimal money;

    @Enumerated(EnumType.STRING)
    @Column(name = "activity")
    private ActivityType activity;

    @Column(name = "created_at", updatable = false)
    @CreationTimestamp
    private LocalDateTime createdAt;

    @Column(name = "description")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(name = "status")
    private TransactionStatus status;

    @ManyToOne
    @JoinColumn(name = "payment_id", nullable = false)
    private Payment payment;

}
