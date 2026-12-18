package com.backend.repository;

import com.backend.dto.response.payment.PaymentSummaryDTO;
import com.backend.entity.child.payment.Payment;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface PaymentRepository extends JpaRepository<Payment, Long> {
//    @Query("SELECT COALESCE(SUM(p.balance), 0) " +
//            "FROM Payment p " +
//            "WHERE p.account.id = :accountId")
//    BigDecimal getTotalAmountByAccountId(@Param("accountId") Long accountId);


//    @Query("SELECT new org.example.backend.dto.response.payment.PaymentSummaryDTO(" +
//            "t.activity, CAST(COALESCE(SUM(t.money), 0) AS BigDecimal), MAX(t.createdAt), MIN(t.createdAt)) " +
//            "FROM  Transactions t " +
//            "WHERE t.payment.account.id = :accountId " +
//            "AND (t.activity = 'DEPOSIT' OR t.activity = 'WITHDRAW')  " +
//            "AND FUNCTION('DATE', t.createdAt) = (" +
//            "    SELECT FUNCTION('DATE', MAX(t2.createdAt)) FROM Transactions t2 WHERE t2.payment.account.id = :accountId" +
//            ") " +
//            "GROUP BY t.activity")
//    List<PaymentSummaryDTO> getLatestPaymentInfo(@Param("accountId") Long accountId);


//    @Query("""
//    SELECT new org.example.backend.dto.response.payment.PaymentSummaryDTO(
//        t.activity,
//        t.money,
//        t.createdAt
//    )
//    FROM Transactions t
//    WHERE t.payment.account.id = :accountId
//      AND t.activity = 'DEPOSIT'
//    ORDER BY t.createdAt DESC
//""")
@Query("SELECT new com.backend.dto.response.payment.PaymentSummaryDTO(" +
        "t.activity, CAST(COALESCE(SUM(t.money), 0) AS BigDecimal), MAX(t.createdAt)) " +
        "FROM  Transactions t " +
        "WHERE t.payment.account.id = :accountId " +
        "AND t.activity = 'DEPOSIT' AND t.status = 'SUCCESS' " +
        "GROUP BY t.activity")
    List<PaymentSummaryDTO> findLatestDeposit(@Param("accountId") Long accountId);

//    @Query("""
//    SELECT new org.example.backend.dto.response.payment.PaymentSummaryDTO(
//        t.activity,
//        t.money,
//        t.createdAt
//    )
//    FROM Transactions t
//    WHERE t.payment.account.id = :accountId
//      AND t.activity = 'WITHDRAW'
//    ORDER BY t.createdAt DESC
//""")
@Query("SELECT new com.backend.dto.response.payment.PaymentSummaryDTO(" +
        "t.activity, CAST(COALESCE(SUM(t.money), 0) AS BigDecimal), MAX(t.createdAt)) " +
        "FROM  Transactions t " +
        "WHERE t.payment.account.id = :accountId " +
        "AND t.activity = 'WITHDRAW' AND t.status = 'SUCCESS' " +
        "GROUP BY t.activity")
    List<PaymentSummaryDTO> findLatestWithdraw(@Param("accountId") Long accountId);

    @Query("""
    SELECT MIN(t.createdAt)
    FROM Transactions t
    WHERE t.payment.account.id = :accountId
""")
    LocalDateTime getCreatedAtById(@Param("accountId") Long accountId);

    Optional<Payment> findByAccountId(Long accountId);


    /** Khóa ví khi cộng/trừ số dư để hai thao tác đồng thời không ghi đè nhau. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Payment p WHERE p.account.id = :accountId")
    Optional<Payment> findForUpdateByAccountId(@Param("accountId") Long accountId);

}
