package com.backend.config.i18n;

import org.junit.jupiter.api.Test;

import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Properties;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class ApiMessagesTest {

    private static Set<String> keys(String file) throws Exception {
        Properties p = new Properties();
        try (var in = ApiMessagesTest.class.getResourceAsStream("/i18n/" + file)) {
            assertNotNull(in, file);
            p.load(new InputStreamReader(in, StandardCharsets.UTF_8));
        }
        p.values().forEach(v -> assertFalse(v.toString().isBlank(), file + " có giá trị rỗng"));
        return p.stringPropertyNames();
    }

    @Test
    void allFiveLanguagesHaveTheSameKeys() throws Exception {
        Set<String> vi = keys("messages.properties");
        for (String f : new String[]{"messages_en.properties", "messages_ko.properties",
                "messages_ja.properties", "messages_zh_CN.properties"}) {
            assertEquals(vi, keys(f), "Khóa lệch giữa messages.properties và " + f);
        }
    }

    @Test
    void resolvesByRequestLanguageAndPassesLegacyTextThrough() {
        ApiMessages m = new ApiMessages();
        assertEquals("Số dư không đủ để thực hiện giao dịch.", m.resolve("wallet.insufficient", ApiMessages.toLocale("vi")));
        assertEquals("Insufficient balance for this transaction.", m.resolve("wallet.insufficient", ApiMessages.toLocale("en")));
        assertEquals("잔액이 부족합니다.", m.resolve("wallet.insufficient", ApiMessages.toLocale("ko")));
        assertEquals("残高が不足しています。", m.resolve("wallet.insufficient", ApiMessages.toLocale("ja")));
        assertEquals("余额不足。", m.resolve("wallet.insufficient", ApiMessages.toLocale("zhcn")));
        // Ngôn ngữ lạ -> tiếng Việt; câu chưa chuyển sang mã -> giữ nguyên
        assertEquals("Số dư không đủ để thực hiện giao dịch.", m.resolve("wallet.insufficient", ApiMessages.toLocale("fr")));
        assertEquals("Freelancer Job Not Found", m.resolve("Freelancer Job Not Found", ApiMessages.toLocale("en")));
        assertEquals("unknown.code", m.resolve("unknown.code", ApiMessages.toLocale("en")));
    }
}
