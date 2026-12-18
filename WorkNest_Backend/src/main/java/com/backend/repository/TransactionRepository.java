package com.backend.repository;

import com.backend.entity.child.payment.Transactions;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface TransactionRepository extends JpaRepository<Transactions, Long> {


    @Query("SELECT t,t.payment.createdAt as createPayment FROM Transactions t WHERE t.payment.account.id = :accountId " +
            "order by t.createdAt desc ")
    List<Transactions> getAllTransactionsByAccountId(@Param("accountId") Long accountId);

    /** Khóa dòng giao dịch để xử lý kết quả VNPay đúng một lần (return URL và IPN có thể đến cùng lúc). */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT t FROM Transactions t JOIN FETCH t.payment p JOIN FETCH p.account WHERE t.transactionCode = :code")
    Optional<Transactions> findForUpdateByTransactionCode(@Param("code") String code);


    @Query("select t.transactionCode from Transactions t where t.paymentMethod = 'MOMO' "
            + "and t.activity = com.backend.enums.ActivityType.DEPOSIT "
            + "and t.status = com.backend.enums.TransactionStatus.PENDING and t.createdAt < :cutoff order by t.id")
    List<String> staleMoMo(@Param("cutoff") LocalDateTime cutoff, org.springframework.data.domain.Pageable page);

    @Query("select t from Transactions t join fetch t.payment p join fetch p.account "
            + "where t.transactionCode = :code and t.paymentMethod = 'MOMO' and p.account.id = :owner")
    Optional<Transactions> ownedMoMo(@Param("code") String code, @Param("owner") Long owner);

    /** Giao dịch nạp VNPay bỏ dở (không có kết quả trả về) quá hạn → FAILED. Chỉ đổi dòng còn PENDING. */
    @Modifying
    @Query("UPDATE Transactions t SET t.status = com.backend.enums.TransactionStatus.FAILED, "
            + "t.description = :description "
            + "WHERE (t.paymentMethod is null or t.paymentMethod <> 'MOMO') AND t.status = com.backend.enums.TransactionStatus.PENDING "
            + "AND t.activity = com.backend.enums.ActivityType.DEPOSIT AND t.createdAt < :cutoff")
    int expirePendingDeposits(@Param("cutoff") LocalDateTime cutoff, @Param("description") String description);
}
