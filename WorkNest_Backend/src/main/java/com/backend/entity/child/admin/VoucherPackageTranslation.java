package com.backend.entity.child.admin;

import com.backend.entity.AbstractEntity;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Bản dịch tên gói dịch vụ theo ngôn ngữ. */
@Entity
@Table(name = "voucher_package_translations")
@Getter
@Setter
@NoArgsConstructor
public class VoucherPackageTranslation extends AbstractEntity<Long> {
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "voucher_package_id", nullable = false)
    private VoucherPackage voucherPackage;

    @Column(name = "lang", nullable = false, length = 10)
    private String lang;

    @Column(name = "name", nullable = false)
    private String name;
}
