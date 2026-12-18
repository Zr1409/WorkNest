package com.backend.config.flyway;

import org.flywaydb.core.Flyway;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.jpa.autoconfigure.EntityManagerFactoryDependsOnPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Flyway quản lý cấu trúc Database của WorkNest.
 *
 * <p>Thứ tự khởi động: Flyway migrate TRƯỚC khi Hibernate/JPA khởi tạo
 * (giống cơ chế mặc định của Spring Boot). Nhờ vậy:
 * <ul>
 *   <li>bảng, ràng buộc CHECK, index do migration định nghĩa không bị Hibernate tạo trước theo cách khác;</li>
 *   <li>migration lỗi sẽ làm ứng dụng dừng khởi động (không âm thầm bỏ qua như trước).</li>
 * </ul>
 *
 * <p>DB mới tinh: V1 tạo cấu trúc, V2 nạp dữ liệu tham chiếu, V3+ nâng cấp dần. Dữ liệu demo KHÔNG nằm trong
 * migration mà do {@link DemoDataSeeder} nạp khi bật WORKNEST_DEMO_DATA. DB tạo bằng chuỗi migration cũ
 * (trước 2026-11-27) không tương thích, phải dựng lại. Chi tiết: docs/DATABASE.md.
 */
@Configuration
public class FlywayConfig {

    @Value("${spring.datasource.url}")
    private String dataSourceUrl;

    @Value("${spring.datasource.username}")
    private String dataSourceUsername;

    @Value("${spring.datasource.password}")
    private String dataSourcePassword;

    @Bean(initMethod = "migrate")
    public Flyway flyway() {
        return Flyway.configure()
                .dataSource(dataSourceUrl, dataSourceUsername, dataSourcePassword)
                .baselineOnMigrate(true)
                .baselineVersion("1")
                .locations("classpath:db/migration")
                .validateMigrationNaming(true)
                .load();
    }

    /** Bắt EntityManagerFactory (Hibernate) chờ bean "flyway" migrate xong. */
    @Bean
    public static EntityManagerFactoryDependsOnPostProcessor flywayEntityManagerFactoryDependsOn() {
        return new EntityManagerFactoryDependsOnPostProcessor("flyway");
    }
}
