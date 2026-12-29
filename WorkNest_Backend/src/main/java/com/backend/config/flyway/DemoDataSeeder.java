package com.backend.config.flyway;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.DependsOn;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

/**
 * Nạp BỘ DỮ LIỆU DEMO ({@code db/demo/demo_data.sql}) cho môi trường phát triển/thử nghiệm.
 *
 * <ul>
 *   <li>Chỉ chạy khi {@code worknest.demo-data.enabled=true} (biến {@code WORKNEST_DEMO_DATA}); mặc định TẮT,
 *       production không bao giờ nhận dữ liệu demo.</li>
 *   <li>Chạy sau Flyway; chỉ nạp khi bảng {@code account} trống. DB đã có dữ liệu → bỏ qua (khởi động lại
 *       bao nhiêu lần cũng an toàn, không ghi đè dữ liệu người dùng).</li>
 *   <li>Sau khi nạp, dời mọi cột ngày giờ của các bảng demo thêm (bây giờ − reference-time ghi ở dòng đầu
 *       file), mỗi bảng trong MỘT câu UPDATE để cột ON UPDATE CURRENT_TIMESTAMP không bị ghi đè.</li>
 * </ul>
 * Toàn bộ script chạy trên một kết nối (FOREIGN_KEY_CHECKS=0 trong file có hiệu lực cho cả script).
 */
@Slf4j
@Component
@DependsOn("flyway")
public class DemoDataSeeder implements InitializingBean {

    static final String SCRIPT = "db/demo/demo_data.sql";

    /** Bảng tham chiếu và cấu hình do Flyway quản lý, không dời ngày theo demo. */
    static final Set<String> REFERENCE_TABLES = Set.of(
            "category", "category_translations", "skill", "skill_translations",
            "voucher_packages", "voucher_package_translations", "degree", "major", "school",
            "employer_brands", "employer_brand_images", "sample_media",
            "chat_intents", "chat_responses", "chat_training_phrases", "chatbot_settings", "text_translations",
            "guide_articles", "guide_content", "flyway_schema_history");

    private final DataSource dataSource;
    private final boolean enabled;

    public DemoDataSeeder(DataSource dataSource,
                          @Value("${worknest.demo-data.enabled:false}") boolean enabled) {
        this.dataSource = dataSource;
        this.enabled = enabled;
    }

    @Override
    public void afterPropertiesSet() throws Exception {
        if (!enabled) return;
        JdbcTemplate jdbc = new JdbcTemplate(dataSource);
        Integer accounts = jdbc.queryForObject("SELECT COUNT(*) FROM account", Integer.class);
        if (accounts != null && accounts > 0) {
            log.info("Dữ liệu demo: DB đã có {} tài khoản, bỏ qua nạp", accounts);
            return;
        }
        LocalDateTime referenceTime = readReferenceTime();
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator(new ClassPathResource(SCRIPT));
        populator.setSqlScriptEncoding(StandardCharsets.UTF_8.name());
        populator.execute(dataSource);

        LocalDateTime now = jdbc.queryForObject("SELECT NOW()", LocalDateTime.class);
        long seconds = Duration.between(referenceTime, now).getSeconds();
        int shifted = shiftDates(jdbc, seconds);
        log.info("Đã nạp dữ liệu demo ({} tài khoản), dời ngày {} giây trên {} bảng",
                jdbc.queryForObject("SELECT COUNT(*) FROM account", Integer.class), seconds, shifted);
    }

    static LocalDateTime readReferenceTime() throws Exception {
        try (BufferedReader r = new BufferedReader(new InputStreamReader(
                new ClassPathResource(SCRIPT).getInputStream(), StandardCharsets.UTF_8))) {
            String first = r.readLine();
            if (first == null || !first.startsWith("-- reference-time:")) {
                throw new IllegalStateException(SCRIPT + " thiếu dòng đầu '-- reference-time: yyyy-MM-dd HH:mm:ss'");
            }
            return LocalDateTime.parse(first.substring("-- reference-time:".length()).trim(),
                    DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
        }
    }

    /** Dời mọi cột date/datetime/timestamp của bảng demo; trả số bảng đã cập nhật. */
    private int shiftDates(JdbcTemplate jdbc, long seconds) {
        if (seconds == 0) return 0;
        Map<String, List<String[]>> columns = new TreeMap<>();
        jdbc.query("""
                SELECT table_name, column_name, data_type FROM information_schema.columns
                WHERE table_schema = DATABASE() AND data_type IN ('date', 'datetime', 'timestamp')
                ORDER BY table_name, ordinal_position""",
                rs -> {
                    String table = rs.getString(1);
                    if (!REFERENCE_TABLES.contains(table)) {
                        columns.computeIfAbsent(table, t -> new ArrayList<>())
                                .add(new String[]{rs.getString(2), rs.getString(3)});
                    }
                });
        long days = Math.round(seconds / 86400.0);
        for (Map.Entry<String, List<String[]>> e : columns.entrySet()) {
            StringJoiner set = new StringJoiner(", ");
            for (String[] c : e.getValue()) {
                String col = "`" + c[0] + "`";
                set.add("date".equals(c[1])
                        ? col + " = " + col + " + INTERVAL " + days + " DAY"
                        : col + " = " + col + " + INTERVAL " + seconds + " SECOND");
            }
            jdbc.update("UPDATE `" + e.getKey() + "` SET " + set);
        }
        return columns.size();
    }
}
