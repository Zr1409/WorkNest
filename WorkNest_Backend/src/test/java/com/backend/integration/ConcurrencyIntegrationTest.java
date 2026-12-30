package com.backend.integration;

import com.backend.config.vnpay.ConfigVnPay;
import com.backend.dto.GuideDto;
import com.backend.service.GuideService;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import com.backend.dto.request.account.client.SoldPackageDTORequest;
import com.backend.dto.request.job.CreateJobDTORequest;
import com.backend.dto.request.job.ViewJobDTORequest;
import com.backend.dto.request.project.WorkProjectDTORequest;
import com.backend.entity.child.project.WorkProjectDeliverable.ReviewStatus;
import com.backend.entity.child.project.WorkProjectTask;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.client.SoldPackage;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.entity.child.admin.VoucherPackage;
import com.backend.entity.child.job.Job;
import com.backend.entity.child.payment.Payment;
import com.backend.entity.child.payment.Transactions;
import com.backend.enums.ActivityType;
import com.backend.enums.StatusAccount;
import com.backend.enums.StatusJob;
import com.backend.enums.TransactionStatus;
import com.backend.enums.TypePackage;
import com.backend.enums.TypePayment;
import com.backend.repository.*;
import com.backend.service.intf.account.client.SoldPackageService;
import com.backend.service.intf.job.JobService;
import com.backend.service.intf.job.ViewJobService;
import com.backend.service.intf.payment.PaymentService;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.support.TransactionTemplate;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Kiểm tra đồng thời trên MySQL THẬT (khóa dòng chỉ có ý nghĩa với DB thật, không mock được).
 *
 * <p>Chạy trên schema TẠM {@code worknest_it}: tự tạo, Flyway + dữ liệu demo dựng mới, và bị XÓA sau khi lớp test
 * chạy xong, nên trên máy chỉ còn một DB mẫu (DB dev). Không bao giờ chạy trên DB dev.
 * Đổi nơi chạy bằng biến {@code WORKNEST_IT_DATASOURCE_URL} (tên schema phải bắt đầu bằng {@code worknest_it}).
 */
@Tag("mysql")
@SpringBootTest(properties = {
        "worknest.chatbot.ai.enabled=false",
        "spring.datasource.url=${WORKNEST_IT_DATASOURCE_URL:jdbc:mysql://localhost:3306/worknest_it?createDatabaseIfNotExist=true}",
        "vnpay.tmn-code=ITTEST01",
        "vnpay.hash-secret=IT_ONLY_SECRET_NOT_REAL_0123456789",
        "momo.ipn-url=https://merchant.example/api/v1/payments/momo-ipn",
        "momo.partner-code=ITMOMO01",
        "momo.access-key=IT_ACCESS",
        "momo.secret-key=IT_ONLY_MOMO_SECRET_NOT_REAL_0123",
        "worknest.demo-data.enabled=true",
})
class ConcurrencyIntegrationTest {

    @org.junit.jupiter.api.io.TempDir
    static java.nio.file.Path deliveryDir;

    @org.springframework.test.context.DynamicPropertySource
    static void deliveryStorage(org.springframework.test.context.DynamicPropertyRegistry properties) {
        properties.add("worknest.delivery-dir", () -> deliveryDir.toString());
    }

    private static final int THREADS = 6;

    @Test
    @org.springframework.transaction.annotation.Transactional
    void guidesArePublishedInOrderAndRetainLinks(@Autowired GuideService guides) throws Exception {
        var mvc = org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup(webContext)
                .addFilters(securityFilters).build();
        var initial = guides.published("vi", 3);
        assertEquals(3, initial.size());
        assertEquals("gui-ho-so-ung-tuyen", initial.getFirst().slug());
        assertEquals(5, guides.editor(initial.getFirst().slug()).translations().size());
        assertNotEquals(initial.getFirst().title(), guides.article(initial.getFirst().slug(), "en").title());
        assertEquals(200, mvc.perform(MockMvcRequestBuilders.get("/api/v1/guides?limit=3"))
                .andReturn().getResponse().getStatus());
        for (var req : List.of(MockMvcRequestBuilders.get("/api/v1/admin/guides"),
                MockMvcRequestBuilders.get("/api/v1/admin/guides/mo-ta-du-an"),
                MockMvcRequestBuilders.post("/api/v1/admin/guides"),
                MockMvcRequestBuilders.put("/api/v1/admin/guides/mo-ta-du-an"))) {
            assertEquals(401, mvc.perform(req).andReturn().getResponse().getStatus());
        }

        var vi = new GuideDto.Content("Đề xuất dự án", "Giới thiệu",
                List.of(new GuideDto.Section("Phần đầu", "Đoạn một\nĐoạn hai")));
        var translations = Map.of("vi", vi);
        String slug = guides.create(new GuideDto.Edit("all", "guideApply", false, null, translations));
        assertTrue(slug.matches("de-xuat-du-an-[a-f0-9]{12}"));
        assertTrue(guides.adminList().stream().anyMatch(g -> slug.equals(g.slug()) && g.publishedAt() == null));
        assertEquals(initial, guides.published("vi", null));
        assertEquals(404, mvc.perform(MockMvcRequestBuilders.get("/api/v1/guides/" + slug))
                .andReturn().getResponse().getStatus());
        var publish = new GuideDto.Edit("freelancer", "guideScope", true, 0, translations);
        guides.update(slug, publish);
        var latest = guides.published("en", 3);
        assertEquals(3, latest.size());
        assertEquals(slug, latest.getFirst().slug());
        assertEquals(vi.title(), latest.getFirst().title());
        assertEquals(List.of("Phần đầu"), latest.getFirst().headings());
        assertEquals(vi.sections(), guides.article(slug, "vi").sections());
        guides.update(slug, new GuideDto.Edit("all", "guideApply", true, 1, translations));
        assertEquals(latest.getFirst().publishedAt(), guides.article(slug, "vi").publishedAt());
        guides.update(slug, new GuideDto.Edit("all", "guideApply", false, 2, translations));
        assertEquals(initial, guides.published("vi", 3));
        assertThrows(org.springframework.orm.ObjectOptimisticLockingFailureException.class,
                () -> guides.update(slug, publish));
    }

    // Check the original seed before the concurrency tests change jobs, wallets and applications.
    @org.junit.jupiter.api.BeforeAll
    static void validateSeed(@Autowired javax.sql.DataSource dataSource) {
        DemoDataAssertions.verify(new org.springframework.jdbc.core.JdbcTemplate(dataSource));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void projectCopiesJobPaymentPlan(@Autowired com.backend.service.intf.project.WorkProjectService projects,
                                      @Autowired org.springframework.jdbc.core.JdbcTemplate db) throws Exception {
        var row = db.queryForMap("""
                SELECT f.id, f.job_id, a.email, SUM(m.amount) total FROM freelancer_job f
                JOIN job j ON j.id=f.job_id JOIN job_milestones m ON m.job_id=j.id
                JOIN client c ON c.id=j.client_id JOIN users u ON u.id=c.user_id JOIN account a ON a.id=u.account_id
                WHERE a.status='ACTIVE' AND f.status='Approved'
                AND NOT EXISTS (SELECT 1 FROM work_projects w WHERE w.freelancer_job_id=f.id)
                GROUP BY f.id, f.job_id, a.email ORDER BY f.id LIMIT 1
                """);
        var jwt = org.springframework.security.oauth2.jwt.Jwt.withTokenValue("test")
                .header("alg","none").subject((String)row.get("email")).build();
        var security = org.springframework.security.core.context.SecurityContextHolder.getContext();
        var previous = security.getAuthentication();
        try {
            security.setAuthentication(new org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken(jwt,List.of()));
            BigDecimal total = (BigDecimal)row.get("total");
            var deadline = LocalDateTime.now().plusDays(10).withNano(0);
            var created = projects.create(new WorkProjectDTORequest.CreateRequest(
                    ((Number)row.get("id")).longValue(), null, null, null, null, null, null, null, null, null, total, null, deadline));
            var loaded = projects.getDetail(created.summary().id());
            assertEquals("MILESTONE", loaded.summary().paymentType().name());
            assertEquals(0, total.compareTo(loaded.summary().budget()));
            assertEquals(deadline, loaded.milestones().getLast().dueDate());
            assertEquals(3, loaded.milestones().size());
            assertEquals(6, loaded.tasks().size());
            for (var m : loaded.milestones()) {
                var tasks = loaded.tasks().stream().filter(t -> m.id().equals(t.milestoneId())).toList();
                assertEquals(2, tasks.size());
                assertEquals(loaded.summary().freelancer().userId(), tasks.getFirst().assigneeUserId());
                assertEquals(loaded.summary().client().userId(), tasks.getLast().assigneeUserId());
            }
            assertEquals(3, db.queryForObject("""
                    SELECT COUNT(*) FROM work_project_milestones p JOIN job_milestones j ON j.sort_order=p.sort_order
                    WHERE p.work_project_id=? AND j.job_id=? AND p.title=j.title AND p.amount=j.amount
                    AND p.description <=> j.description AND p.status='PENDING'
                    """, Integer.class, created.summary().id(), row.get("job_id")));

            projects.start(created.summary().id());
            var clientAuth = security.getAuthentication();
            var freelancerEmail = db.queryForObject("""
                    SELECT a.email FROM users u JOIN account a ON a.id=u.account_id WHERE u.id=?
                    """, String.class, loaded.summary().freelancer().userId());
            var freelancerJwt = org.springframework.security.oauth2.jwt.Jwt.withTokenValue("test")
                    .header("alg", "none").subject(freelancerEmail).build();
            var freelancerAuth = new org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken(freelancerJwt, List.of());
            var projectId = created.summary().id();
            var first = loaded.milestones().getFirst();
            var submit = new WorkProjectDTORequest.DeliverableRequest(
                    "Sản phẩm", null, null, first.id());
            security.setAuthentication(freelancerAuth);
            var started = projects.updateTaskStatus(projectId, loaded.tasks().getFirst().id(),
                    new WorkProjectDTORequest.TaskStatusRequest(WorkProjectTask.Status.IN_PROGRESS));
            assertEquals("IN_PROGRESS", started.milestones().getFirst().status().name());
            var mvc = org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup(webContext).build();
            String endpoint = "/api/v1/work-projects/" + projectId + "/deliverables";
            var data = new org.springframework.mock.web.MockMultipartFile("data", "data.json", "application/json",
                    ("{\"title\":\"Bản thử\",\"milestoneId\":" + first.id() + "}").getBytes(java.nio.charset.StandardCharsets.UTF_8));
            byte[] pdf = "%PDF-sample".getBytes(java.nio.charset.StandardCharsets.UTF_8);
            var file = new org.springframework.mock.web.MockMultipartFile("file", "Kiểm thử.pdf", "application/pdf", pdf);
            assertEquals(200, mvc.perform(MockMvcRequestBuilders.multipart(endpoint).file(file).file(data))
                    .andReturn().getResponse().getStatus());
            var submitted = projects.getDetail(projectId);
            assertEquals("DONE", submitted.tasks().getFirst().status().name());
            assertNotNull(submitted.tasks().getFirst().completedAt());
            assertEquals("SUBMITTED", submitted.milestones().getFirst().status().name());
            assertEquals("IN_REVIEW", submitted.tasks().get(1).status().name());
            security.setAuthentication(clientAuth);
            String fileUrl = submitted.deliverables().getFirst().fileUrl();
            assertTrue(fileUrl.startsWith(endpoint + "/"));
            assertTrue(fileUrl.endsWith("#name=Ki%E1%BB%83m+th%E1%BB%AD.pdf"));
            var download = mvc.perform(MockMvcRequestBuilders.get(fileUrl.split("#")[0])).andReturn().getResponse();
            assertEquals(200, download.getStatus());
            assertArrayEquals(pdf, download.getContentAsByteArray());
            assertTrue(download.getHeader("Content-Disposition").startsWith("attachment"));
            var returned = projects.reviewDeliverable(projectId, submitted.deliverables().getFirst().id(),
                    new WorkProjectDTORequest.DeliverableReviewRequest(ReviewStatus.REVISION_REQUESTED, "Sửa bản nháp"));
            assertEquals("IN_PROGRESS", returned.tasks().getFirst().status().name());
            assertNull(returned.tasks().getFirst().completedAt());
            assertEquals("TODO", returned.tasks().get(1).status().name());
            security.setAuthentication(freelancerAuth);
            var resubmitted = projects.submitDeliverable(projectId, submit);
            security.setAuthentication(clientAuth);
            var pending = resubmitted.deliverables().stream().filter(d -> d.reviewedAt() == null).findFirst().orElseThrow();
            var rejected = projects.reviewDeliverable(projectId, pending.id(),
                    new WorkProjectDTORequest.DeliverableReviewRequest(ReviewStatus.REJECTED, "Chưa đạt"));
            assertEquals("PENDING", rejected.milestones().getFirst().status().name());
            assertEquals("TODO", rejected.tasks().getFirst().status().name());
            assertEquals("TODO", rejected.tasks().get(1).status().name());
            assertNull(rejected.tasks().getFirst().completedAt());
            security.setAuthentication(freelancerAuth);
            projects.updateTaskStatus(projectId, loaded.tasks().getFirst().id(),
                    new WorkProjectDTORequest.TaskStatusRequest(WorkProjectTask.Status.DONE));
            var latest = projects.submitDeliverable(projectId, submit);
            security.setAuthentication(clientAuth);
            var accepted = projects.reviewDeliverable(projectId,
                    latest.deliverables().stream().filter(d -> d.reviewedAt() == null).findFirst().orElseThrow().id(),
                    new WorkProjectDTORequest.DeliverableReviewRequest(ReviewStatus.ACCEPTED, null));
            assertEquals("APPROVED", accepted.milestones().getFirst().status().name());
            assertEquals("DONE", accepted.tasks().get(1).status().name());
            assertNotNull(accepted.tasks().get(1).completedAt());
            assertEquals("TODO", accepted.tasks().get(2).status().name());
            security.setAuthentication(freelancerAuth);
            assertThrows(com.backend.exception.BadRequestException.class,
                    () -> projects.submitForAcceptance(projectId, null));
            assertEquals("IN_PROGRESS", projects.getDetail(projectId).summary().status().name());
        } finally {
            security.setAuthentication(previous);
        }
    }


    @Test
    @org.springframework.transaction.annotation.Transactional
    void chatbotUsesVisibleJobsAndRemembersOnlyTheCurrentSearch(
            @Autowired com.backend.service.ChatbotService bot,
            @Autowired org.springframework.jdbc.core.JdbcTemplate db) {
        // Ép một bộ trạng thái xác định, không phụ thuộc ngày chạy bộ mẫu.
        db.update("UPDATE job SET status='CLOSED'");
        var ids = db.queryForList("""
                SELECT DISTINCT j.id FROM job j JOIN job_skill js ON js.job_id=j.id
                JOIN skill s ON s.id=js.skill_id JOIN client c ON c.id=j.client_id
                JOIN users u ON u.id=c.user_id JOIN account a ON a.id=u.account_id
                WHERE s.skill_name='ReactJS' AND a.status='ACTIVE' ORDER BY j.id LIMIT 4
                """,Long.class);
        assertEquals(4,ids.size());
        for(long id:ids) db.update("""
                UPDATE job SET status='OPEN', end_date=DATE_ADD(NOW(), INTERVAL 2 DAY),
                work_mode='REMOTE', type_payment='FULL',from_price=10000000,to_price=18000000 WHERE id=?
                """,id);
        db.update("UPDATE job SET status='BANNED' WHERE id=?",ids.get(1));
        db.update("UPDATE job SET end_date=DATE_SUB(NOW(), INTERVAL 1 DAY) WHERE id=?",ids.get(2));
        db.update("UPDATE job SET to_price=24000000 WHERE id=?",ids.get(3));
        String session = UUID.randomUUID().toString();
        String first=bot.processUserMessage(session,"Tim viec React remote duoi 20 trieu",111L).getMessageText();
        assertTrue(first.contains("1 việc đang mở") && first.contains("18.000.000"),first);
        assertTrue(first.contains(db.queryForObject("SELECT title FROM job WHERE id=?",String.class,ids.getFirst())));
        assertTrue(first.contains("](/jobs/"+ids.getFirst()+")"));
        assertEquals(1,first.lines().filter(line->line.startsWith("• [")).count());
        assertNull(db.queryForObject("SELECT user_id FROM chat_conversations WHERE session_id=?", Long.class,session));
        String follow=bot.processUserMessage(session,"Còn Vue thì sao?",null).getMessageText();
        assertTrue(follow.contains("Vue.js") && follow.contains("REMOTE") && follow.contains("20 triệu"),follow);
        String separate=bot.processUserMessage("separate-chat","Tìm việc Vue",null).getMessageText();
        assertFalse(separate.contains("20 triệu"));
        var count=bot.processUserMessage(session,"Có bao nhiêu việc làm yêu cầu React?",null);
        assertTrue(count.getMessageText().contains("2 việc đang mở"),count.getMessageText());
        assertTrue(bot.processUserMessage(session,"Tìm việc React trên 10 triệu",null).getMessageText().startsWith("Chưa tìm thấy"));
        assertTrue(bot.processUserMessage(session,"Tìm việc React từ 10 triệu",null).getMessageText().contains("2 việc đang mở"));
        for(String question:List.of("Ngành nghề nào đang hot?","Những kỹ năng nào đang hot?","Tìm freelancer React")) {
            String reply=bot.processUserMessage(session,question,null).getMessageText();
            assertTrue(reply.contains("•") && !reply.contains("không xác định"),reply);
        }
        assertTrue(bot.processUserMessage(session,"Việc phù hợp với hồ sơ của tôi",111L)
                .getMessageText().contains("đăng nhập"));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void chatbotAdviceStaysLocalWithoutGeminiAndKeepsJobLookups(
            @Autowired com.backend.service.ChatbotService bot,
            @Autowired com.backend.service.chatbot.ChatIntentAdvisor advisor,
            @Autowired org.springframework.jdbc.core.JdbcTemplate db) {
        assertFalse(advisor.enabled());
        String session="advice-local";
        String pricing="Mình nên tính giá thiết kế một logo theo giờ hay trọn gói?";
        var response=bot.processUserMessage(session,pricing,null);
        assertTrue(response.getMessageText().contains("trọn gói"));
        assertTrue(response.getMessageText().contains("theo giờ"));
        assertNull(response.getDetectedIntent());
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM chat_training_phrases WHERE phrase_text=?",Integer.class,pricing));
        var letter=bot.processUserMessage(session,"Viết giúp tôi lời giới thiệu ứng tuyển dự án ReactJS",null);
        assertTrue(letter.getMessageText().contains("Chào anh/chị"));
        var lookup=bot.processUserMessage(session,"Tìm việc Java và Python",null);
        assertEquals("job_by_skills",lookup.getDetectedIntent().getIntentName());
        assertEquals(6,db.queryForObject("""
                SELECT COUNT(*) FROM chatbot_messages m JOIN chat_conversations c ON c.id=m.conversation_id
                WHERE c.session_id=?
                """,Integer.class,session));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void chatbotLinksToRealJobsAndRanksMultipleMatchesFirst(
            @Autowired com.backend.service.ChatbotService bot,
            @Autowired org.springframework.jdbc.core.JdbcTemplate db) {
        var ids = db.queryForList("""
                SELECT j.id FROM job j JOIN client c ON c.id=j.client_id
                JOIN users u ON u.id=c.user_id JOIN account a ON a.id=u.account_id
                WHERE a.status='ACTIVE' AND NOT EXISTS (
                    SELECT 1 FROM job_skill js JOIN skill s ON s.id=js.skill_id
                    WHERE js.job_id=j.id AND s.skill_name IN ('Java','Python'))
                ORDER BY j.id LIMIT 2
                """, Long.class);
        assertEquals(2,ids.size());
        db.update("UPDATE job SET status='CLOSED'");
        for (long id:ids) {
            db.update("UPDATE job SET status='OPEN', end_date=DATE_ADD(NOW(),INTERVAL 2 DAY) WHERE id=?",id);
            db.update("INSERT INTO job_skill (job_id,skill_id) SELECT ?,id FROM skill WHERE skill_name='Java'",id);
        }
        db.update("UPDATE job SET title=?, code=NULL, created_at='2024-01-01' WHERE id=?",
                "API [Java]\nPython",ids.getFirst());
        db.update("INSERT INTO job_skill (job_id,skill_id) SELECT ?,id FROM skill WHERE skill_name='Python'",ids.getFirst());
        String answer = bot.processUserMessage(UUID.randomUUID().toString(),
                "Tôi biết Java, Python, tìm việc làm gì được?",null).getMessageText();
        assertTrue(answer.contains("2 việc đang mở") && answer.contains("Java hoặc Python"),answer);
        var lines = answer.lines().filter(line->line.startsWith("• [")).toList();
        assertEquals(2,lines.size());
        assertTrue(lines.getFirst().startsWith("• [API \\[Java\\] Python](/jobs/"+ids.getFirst()+")"));
        assertTrue(lines.getFirst().endsWith(" · Java, Python"));
        assertTrue(lines.getLast().contains("](/jobs/"+ids.getLast()+")"));
        assertTrue(lines.getLast().endsWith(" · Java"));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void chatbotShowsAll23JobsWithoutRepeatsAndResetsOnNewSearch(
            @Autowired com.backend.service.ChatbotService bot,
            @Autowired org.springframework.jdbc.core.JdbcTemplate db) {
        var ids = db.queryForList("""
                SELECT j.id FROM job j JOIN client c ON c.id=j.client_id
                JOIN users u ON u.id=c.user_id JOIN account a ON a.id=u.account_id
                WHERE a.status='ACTIVE' ORDER BY j.id LIMIT 23
                """,Long.class);
        assertEquals(23,ids.size());
        db.update("UPDATE job SET status='CLOSED'");
        for (long id : ids) {
            db.update("UPDATE job SET status='OPEN',end_date=DATE_ADD(NOW(),INTERVAL 1 DAY) WHERE id=?",id);
            db.update("INSERT INTO job_skill(job_id,skill_id) SELECT ?,id FROM skill WHERE skill_name='Python'",id);
        }
        String session=UUID.randomUUID().toString();
        String search="Với kỹ năng Java, Python thì tôi có thể làm công việc gì?";
        String next="thêm 3 công việc khác";
        var seen=new HashSet<Long>();
        var link=java.util.regex.Pattern.compile("\\]\\(/jobs/(\\d+)\\)");
        for (int page=0; page<8; page++) {
            String reply=bot.processUserMessage(session,page==0?search:page==1?next:"xem thêm",null).getMessageText();
            assertTrue(reply.contains("Java hoặc Python"),reply);
            if (page==0) assertTrue(reply.contains("23 việc đang mở"),reply);
            var matches=link.matcher(reply);
            int size=0;
            while (matches.find()) {
                assertTrue(seen.add(Long.valueOf(matches.group(1))),"Lặp tin ở lượt "+page);
                size++;
            }
            assertEquals(page==7?2:3,size,reply);
            assertTrue(reply.contains(page==7?"đã xem hết":"Còn "+(23-seen.size())+" tin"),reply);
        }
        assertEquals(Set.copyOf(ids),seen);
        assertTrue(bot.processUserMessage(session,next,null).getMessageText().contains("đã xem hết"));
        assertTrue(bot.processUserMessage("another-search",next,null).getMessageText().contains("chưa có danh sách"));
        assertTrue(bot.processUserMessage(session,search,null).getMessageText().contains("Còn 20 tin"));
        // Hỏi từng tin đủ lâu để phải đọc vượt qua lô lịch sử gần nhất.
        for (int i=1;i<=11;i++) {
            String one=bot.processUserMessage(session,"Thêm 1 việc nữa",null).getMessageText();
            assertTrue(one.contains("Còn "+(20-i)+" tin"),one);
        }
        bot.processUserMessage(session,"Quên mật khẩu",null);
        assertTrue(bot.processUserMessage(session,next,null).getMessageText().contains("chưa có danh sách"));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void chatbotPublicResponseAndLearningPolicy(
            @Autowired com.backend.service.ChatbotService bot,
            @Autowired org.springframework.jdbc.core.JdbcTemplate db) throws Exception {
        var mvc = org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup(webContext)
                .addFilters(securityFilters).build();
        var request=org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/chatbot/message")
                .contentType("application/json").content("""
                {"sessionId":"public-sample","message":"Xin chao","userId":42}
                """);
        var result=mvc.perform(request).andReturn().getResponse();
        assertEquals(200,result.getStatus());
        var json=result.getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertTrue(json.contains("greeting") && !json.contains("queryTemplate") && !json.contains("SELECT "),json);
        assertEquals(400,mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                .post("/api/chatbot/message").contentType("application/json").content("{}"))
                .andReturn().getResponse().getStatus());
        assertFalse(bot.getSuggestedIntents().isEmpty());
        bot.updateSettings(Map.of("enableLearning",false,"maxResponses",2));
        assertEquals(false,bot.getSettings().get("enableLearning"));
        String q="Có chương trình cố vấn học tập không nhỉ";
        bot.processUserMessage("learn-tmp",q,null);
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM chat_training_phrases WHERE phrase_text=?",Integer.class,q));
        bot.updateSettings(Map.of("enableLearning",true));
        bot.processUserMessage("learn-tmp",q,null);
        bot.processUserMessage("learn-tmp",q,null);
        assertEquals(2,db.queryForObject("SELECT frequency FROM chat_training_phrases WHERE phrase_text=?",Integer.class,q));
        assertTrue(bot.getUnprocessedQueries(5).stream().anyMatch(p->q.equals(p.getPhraseText())));
        String privateText = "Thông tin riêng sample@example.invalid";
        bot.processUserMessage("private-test",privateText,null);
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM chat_training_phrases WHERE phrase_text=?",Integer.class,privateText));
        assertEquals("[Đã ẩn thông tin riêng tư]",db.queryForObject("""
                SELECT m.message_text FROM chatbot_messages m JOIN chat_conversations c ON c.id=m.conversation_id
                WHERE c.session_id='private-test' AND m.is_from_bot=FALSE
                """,String.class));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void chatbotUsesOnlySignedInProfile(@Autowired com.backend.service.ChatbotService bot,
                                        @Autowired org.springframework.jdbc.core.JdbcTemplate db) {
        var profile = db.queryForMap("""
                SELECT u.id, a.email, s.skill_name FROM users u JOIN account a ON a.id=u.account_id
                JOIN freelancer f ON f.user_id=u.id JOIN freelancer_skill fs ON fs.freelancer_id=f.id
                JOIN skill s ON s.id=fs.skill_id WHERE a.status='ACTIVE' ORDER BY u.id,s.skill_name LIMIT 1
                """);
        long owner = ((Number)profile.get("id")).longValue();
        var session = UUID.randomUUID().toString();
        String question = "Việc phù hợp với hồ sơ của tôi";
        assertTrue(bot.processUserMessage(session,question,owner).getMessageText().contains("đăng nhập"));
        var jwt = org.springframework.security.oauth2.jwt.Jwt.withTokenValue("test")
                .header("alg","none").subject((String)profile.get("email")).build();
        var auth = new org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken(jwt,List.of());
        var security = org.springframework.security.core.context.SecurityContextHolder.getContext();
        var previous = security.getAuthentication();
        try {
            security.setAuthentication(auth);
            var reply = bot.processUserMessage(session,question,owner+1).getMessageText();
            assertTrue(reply.contains((String)profile.get("skill_name")));
            assertEquals(owner,db.queryForObject("SELECT user_id FROM chat_conversations WHERE session_id=? AND user_id IS NOT NULL",
                    Long.class,session));
        } finally {
            security.setAuthentication(previous);
        }
    }

    @Test
    void chatbotRoutesExamplesAndPublicSuggestions(@Autowired com.backend.service.chatbot.ChatKnowledge store) {
        var data = store.snapshot();
        assertEquals(18, data.topics().size());
        assertEquals(104, data.topics().values().stream().mapToInt(t -> t.examples().size()).sum());
        List<String> missed = new ArrayList<>();
        for (var topic : data.topics().values()) {
            for (String example : topic.examples()) {
                String question = example.replace("{skills}", "Java, Python")
                        .replace("{skill}", "React").replace("{category}", "Web Development");
                var found = com.backend.service.chatbot.ChatMatcher.classify(question, data.dictionary().parse(question), data, null);
                if (!found.name().equals(topic.name())) missed.add(topic.name()+" => "+found.name()+" "+question);
            }
            assertTrue(store.questions(topic.id()).size()<=5);
        }
        assertTrue(missed.isEmpty(),missed.toString());
    }

    @Test
    void skillListCountsBothSidesWithoutMultiplyingRows(@Autowired org.springframework.jdbc.core.JdbcTemplate jdbc) {
        var skills = skillRepository.findAllWithUsageCounts();
        assertEquals(jdbc.queryForObject("SELECT COUNT(*) FROM skill", Integer.class), skills.size());
        assertEquals(skills.size(), skills.stream().map(s -> s.getSkillName()).distinct().count());
        assertEquals(jdbc.queryForObject("SELECT COUNT(*) FROM freelancer_skill", Long.class),
                skills.stream().mapToLong(s -> s.getQuantityFreelancerSkill()).sum());
        assertEquals(jdbc.queryForObject("SELECT COUNT(*) FROM job_skill", Long.class),
                skills.stream().mapToLong(s -> s.getQuantityJobSkill()).sum());
        assertTrue(skills.stream().anyMatch(s -> s.getQuantityJobSkill() == 0 && s.getQuantityFreelancerSkill() == 0));
    }

    @Test
    @org.springframework.transaction.annotation.Transactional
    void expiryOnlyClosesOpenJobsAndIsIdempotent(@Autowired org.springframework.jdbc.core.JdbcTemplate jdbc) {
        jdbc.update("""
                UPDATE job SET status = CASE id WHEN 1 THEN 'BANNED' WHEN 2 THEN 'DRAFT' ELSE 'OPEN' END,
                       end_date = CASE id WHEN 4 THEN '2001-01-02' ELSE '2001-01-01' END
                WHERE id IN (1,2,3,4)
                """);
        Date cutoff = java.sql.Timestamp.valueOf("2001-01-01 12:00:00");
        assertEquals(1, jobRepository.closeExpiredOpenJobs(cutoff));
        assertEquals(0, jobRepository.closeExpiredOpenJobs(cutoff));
        assertEquals(List.of("BANNED", "DRAFT", "CLOSED", "OPEN"),
                jdbc.queryForList("SELECT status FROM job WHERE id IN (1,2,3,4) ORDER BY id", String.class));
    }

    @org.springframework.test.context.bean.override.mockito.MockitoBean
    org.springframework.mail.javamail.JavaMailSender mailSender;

    @Autowired com.backend.config.security.OAuth2LoginSuccessHandler oauthHandler;
    @Autowired org.springframework.web.context.WebApplicationContext webContext;
    @Autowired org.springframework.security.web.FilterChainProxy securityFilters;

    @Test
    void verifiedGoogleAccountCanChooseEitherRoleWithoutLocation() throws Exception {
        org.mockito.Mockito.when(mailSender.createMimeMessage()).thenAnswer(invocation ->
                new jakarta.mail.internet.MimeMessage((jakarta.mail.Session) null));
        var mvc = org.springframework.test.web.servlet.setup.MockMvcBuilders.webAppContextSetup(webContext)
                .addFilters(securityFilters).build();
        for (var role : List.of("CLIENT", "FREELANCER")) {
            String email = "oauth+" + UUID.randomUUID() + "@example.invalid";
            var principal = new org.springframework.security.oauth2.core.user.DefaultOAuth2User(
                    List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_USER")),
                    Map.of("email", email, "email_verified", true, "given_name", "Test"), "email");
            var authentication = new org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken(
                    principal, principal.getAuthorities(), "google");
            var redirect = new org.springframework.mock.web.MockHttpServletResponse();
            try {
                org.springframework.security.core.context.SecurityContextHolder.getContext().setAuthentication(authentication);
                oauthHandler.onAuthenticationSuccess(new org.springframework.mock.web.MockHttpServletRequest(), redirect, authentication);
            } finally {
                org.springframework.security.core.context.SecurityContextHolder.clearContext();
            }
            var params = org.springframework.web.util.UriComponentsBuilder.fromUriString(redirect.getRedirectedUrl())
                    .build().getQueryParams();
            String ticket = params.getFirst("ticket");
            assertNotNull(ticket);
            var result = mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                    .post("/api/v1/account/choose-role").param("ticket", ticket).param("role", role)
                    .param("lat", "").param("lng", "")).andReturn();
            assertEquals(200, result.getResponse().getStatus(), role);
            var data = new tools.jackson.databind.ObjectMapper().readTree(result.getResponse().getContentAsString()).path("data");
            assertEquals(role, data.path("role").asString());
            assertTrue(data.path("userId").asLong() > 0);
            assertTrue(data.path(role.equals("CLIENT") ? "clientId" : "freelancerId").asLong() > 0);
            assertTrue(data.path("accessToken").isTextual());
        }
    }


    @Test
    void concurrentHangupPersistsOneCallInBothHistories(
            @Autowired com.backend.service.chat.ChatService chat) throws Exception {
        Long a = activeClient().getUser().getId();
        Long b = freelancerRepository.findAll().get(0).getUser().getId();
        int before = chat.getConversation(a, b).size();
        chat.handleSignal(new com.backend.dto.chat.WebRTCDto.SignalRequest(a, b, "offer", "m=audio 9 RTP", null));
        chat.handleSignal(new com.backend.dto.chat.WebRTCDto.SignalRequest(b, a, "answer", "answer", null));
        var barrier = new CyclicBarrier(2);
        try (var threads = Executors.newFixedThreadPool(2)) {
            var end1 = threads.submit(() -> {
                barrier.await(5, TimeUnit.SECONDS);
                return chat.handleSignal(new com.backend.dto.chat.WebRTCDto.SignalRequest(a, b, "end-call", null, null));
            });
            var end2 = threads.submit(() -> {
                barrier.await(5, TimeUnit.SECONDS);
                return chat.handleSignal(new com.backend.dto.chat.WebRTCDto.SignalRequest(b, a, "end-call", null, null));
            });
            end1.get(15, TimeUnit.SECONDS);
            end2.get(15, TimeUnit.SECONDS);
        }
        var left = chat.getConversation(a, b);
        var right = chat.getConversation(b, a);
        assertEquals(before + 1, left.size());
        assertEquals(left.size(), right.size());
        var call = left.stream().filter(m -> m.getContent().startsWith("[[worknest:call:v1:audio:ended:")).findFirst().orElseThrow();
        assertEquals(a, call.getSenderId());
        assertTrue(right.stream().anyMatch(m -> m.getId().equals(call.getId())));
    }

    @Autowired ConfigVnPay configVnPay;
    @Autowired PaymentService paymentService;
    @Autowired SoldPackageService soldPackageService;
    @Autowired JobService jobService;
    @Autowired ViewJobService viewJobService;
    @Autowired PaymentRepository paymentRepository;
    @Autowired TransactionRepository transactionRepository;
    @Autowired AccountRepository accountRepository;
    @Autowired ClientRepository clientRepository;
    @Autowired SoldPackageRepository soldPackageRepository;
    @Autowired VoucherPackageRepository voucherPackageRepository;
    @Autowired CategoryRepository categoryRepository;
    @Autowired SkillRepository skillRepository;
    @Autowired FreelancerRepository freelancerRepository;
    @Autowired JobRepository jobRepository;
    @Autowired FreelancerJobRepository freelancerJobRepository;
    @Autowired TransactionTemplate tx;
    @Autowired com.backend.repository.NotificationRepository notifications;
    @Autowired com.backend.service.impl.notify.NotifyService notifyService;

    @Test
    void markAllReadIsScopedAndIdempotent() {
        long owner = activeClient().getUser().getId();
        long other = freelancerRepository.findAll().get(0).getUser().getId();
        long existing = notifyService.getUserNotifications(owner).size();
        long unread = notifyService.countUnreadNotifications(owner);
        long otherUnread = notifyService.countUnreadNotifications(other);
        for (long userId : new long[]{owner, other, owner}) {
            var notice = new com.backend.entity.child.notify.Notification();
            notice.setUserId(userId);
            notice.setMessage("Read state");
            notifications.save(notice);
        }
        assertEquals(unread + 2, notifyService.countUnreadNotifications(owner));
        notifyService.markAllAsRead(owner);
        notifyService.markAllAsRead(owner);
        assertEquals(0, notifyService.countUnreadNotifications(owner));
        assertEquals(existing + 2, notifyService.getUserNotifications(owner).size());
        assertEquals(otherUnread + 1, notifyService.countUnreadNotifications(other));
    }
    @Autowired com.backend.config.momo.ConfigMoMo configMoMo;
    @Autowired com.backend.service.impl.payment.MoMoPaymentService moMoPaymentService;
    @Autowired com.backend.repository.CommunityRepository communityRepository;

    /** Xóa schema tạm sau khi chạy (chỉ schema có tên worknest_it*, chống xóa nhầm DB khác). */
    @org.junit.jupiter.api.AfterAll
    static void dropTemporarySchema(@Autowired javax.sql.DataSource dataSource) throws Exception {
        org.springframework.jdbc.core.JdbcTemplate jdbc = new org.springframework.jdbc.core.JdbcTemplate(dataSource);
        String schema = jdbc.queryForObject("SELECT DATABASE()", String.class);
        if (schema != null && schema.startsWith("worknest_it")) {
            jdbc.execute("DROP DATABASE `" + schema + "`");
        }
    }

    /** Chạy cùng lúc {@code n} lần; trả kết quả hoặc exception của từng lần. */
    private <T> List<Object> runConcurrently(int n, Callable<T> task) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(n);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Object>> futures = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            futures.add(pool.submit(() -> {
                start.await();
                try {
                    return task.call();
                } catch (Exception e) {
                    return e;
                }
            }));
        }
        start.countDown();
        List<Object> results = new ArrayList<>();
        for (Future<Object> f : futures) results.add(f.get(60, TimeUnit.SECONDS));
        pool.shutdown();
        return results;
    }

    private Payment walletOf(Account account) {
        return paymentRepository.findByAccountId(account.getId()).orElseGet(() -> {
            Payment p = new Payment();
            p.setAccount(account);
            p.setBalance(BigDecimal.ZERO);
            return paymentRepository.save(p);
        });
    }

    private BigDecimal balanceOf(Account account) {
        return paymentRepository.findByAccountId(account.getId()).map(Payment::getBalance).orElse(BigDecimal.ZERO);
    }

    private Client activeClient() {
        return clientRepository.findAll().stream()
                .filter(c -> c.getUser() != null && c.getUser().getAccount() != null
                        && c.getUser().getAccount().getStatus() == StatusAccount.ACTIVE)
                .findFirst().orElseThrow(() -> new IllegalStateException("DB test không có client ACTIVE"));
    }

    @Test
    void concurrentIpnCreditsWalletExactlyOnce() throws Exception {
        Account account = activeClient().getUser().getAccount();
        Payment wallet = walletOf(account);
        BigDecimal before = balanceOf(account);

        String code = "IT" + System.nanoTime();
        Transactions pending = new Transactions();
        pending.setTransactionCode(code);
        pending.setActivity(ActivityType.DEPOSIT);
        pending.setMoney(new BigDecimal("50000"));
        pending.setStatus(TransactionStatus.PENDING);
        pending.setDescription("IT pending");
        pending.setPayment(wallet);
        transactionRepository.save(pending);

        Map<String, String> params = new HashMap<>();
        params.put("vnp_TxnRef", code);
        params.put("vnp_Amount", "5000000");
        params.put("vnp_ResponseCode", "00");
        params.put("vnp_TransactionStatus", "00");
        params.put("vnp_TmnCode", "ITTEST01");
        params.put("vnp_SecureHash", configVnPay.sign(ConfigVnPay.buildQuery(params)));

        List<Object> results = runConcurrently(THREADS, () -> paymentService.handleVnPayIpn(new HashMap<>(params)));

        long confirmed = results.stream().filter(r -> r instanceof Map<?, ?> m && "00".equals(m.get("RspCode"))).count();
        long already = results.stream().filter(r -> r instanceof Map<?, ?> m && "02".equals(m.get("RspCode"))).count();
        assertEquals(1, confirmed, "đúng một IPN được chốt: " + results);
        assertEquals(THREADS - 1, already, "các IPN còn lại trả 02: " + results);
        assertEquals(0, before.add(new BigDecimal("50000")).compareTo(balanceOf(account)), "ví chỉ cộng một lần");
        assertEquals(TransactionStatus.SUCCESS,
                transactionRepository.findAll().stream().filter(t -> code.equals(t.getTransactionCode()))
                        .findFirst().orElseThrow().getStatus());
    }

    @Test
    void concurrentMoMoIpnCreditsWalletExactlyOnce() throws Exception {
        Account account = activeClient().getUser().getAccount();
        Payment wallet = walletOf(account);
        BigDecimal before = balanceOf(account);

        String code = "MMIT" + System.nanoTime();
        Transactions pending = new Transactions();
        pending.setTransactionCode(code);
        pending.setPaymentMethod("MOMO");
        pending.setActivity(ActivityType.DEPOSIT);
        pending.setMoney(new BigDecimal("70000"));
        pending.setStatus(TransactionStatus.PENDING);
        pending.setDescription("IT pending MoMo");
        pending.setPayment(wallet);
        transactionRepository.save(pending);

        Map<String, String> f = new HashMap<>();
        f.put("partnerCode", "ITMOMO01");
        f.put("orderId", code);
        f.put("requestId", code);
        f.put("amount", "70000");
        f.put("orderInfo", "IT");
        f.put("orderType", "momo_wallet");
        f.put("transId", "1");
        f.put("resultCode", "0");
        f.put("message", "Successful.");
        f.put("payType", "qr");
        f.put("responseTime", "1");
        f.put("extraData", "");
        f.put("signature", configMoMo.sign(configMoMo.resultSignatureData(f)));

        List<Object> results = runConcurrently(THREADS, () -> moMoPaymentService.handleIpn(new HashMap<>(f)));

        assertTrue(results.stream().allMatch(Boolean.TRUE::equals), "mọi IPN hợp lệ đều được nhận: " + results);
        assertEquals(0, before.add(new BigDecimal("70000")).compareTo(balanceOf(account)), "ví chỉ cộng một lần");
        assertEquals(TransactionStatus.SUCCESS,
                transactionRepository.findAll().stream().filter(t -> code.equals(t.getTransactionCode()))
                        .findFirst().orElseThrow().getStatus());
    }

    /** SQL bài đăng bảng tin chạy đúng trên MySQL thật (tạo, đọc tên tác giả, thích, xóa mềm). */
    @Test
    void communityPostSqlWorksOnMySql() {
        Client client = activeClient();
        Long userId = client.getUser().getId();
        long id = communityRepository.addPost(userId, "Bài thử IT", "https://img.example/a.png");

        var post = communityRepository.post(id, userId, false).orElseThrow();
        assertEquals("post:" + id, post.target());
        assertEquals("CLIENT", post.authorRole());
        assertEquals("company:" + client.getId(), post.authorTarget());
        assertTrue(post.canEdit());
        assertTrue(communityRepository.posts(null, userId, 5, null, false).stream().anyMatch(p -> p.id() == id));
        assertTrue(communityRepository.exists("post", id));

        communityRepository.like(userId, "post:" + id);
        assertEquals(0, communityRepository.updatePost(id, userId + 100000, "x", null), "người khác không sửa được");
        assertEquals(1, communityRepository.updatePost(id, userId, "Đã sửa", null));
        assertEquals(1, communityRepository.deletePost(id, userId, false));
        assertFalse(communityRepository.exists("post", id));
        assertTrue(communityRepository.likeCounts(List.of("post:" + id)).isEmpty());
    }

    @Test
    void concurrentPackagePurchasesLeaveOneActivePackageAndConsistentBalance() throws Exception {
        Client client = activeClient();
        Account account = client.getUser().getAccount();
        VoucherPackage voucher = voucherPackageRepository.findAll().stream()
                .filter(v -> v.getTypePackage() != TypePackage.NORMAL && v.getPrice() != null && v.getPrice() > 0)
                .findFirst().orElseThrow(() -> new IllegalStateException("DB test không có gói trả phí"));
        BigDecimal price = BigDecimal.valueOf(voucher.getPrice());

        Payment wallet = walletOf(account);
        wallet.setBalance(price.multiply(BigDecimal.valueOf(3)));
        paymentRepository.save(wallet);

        SoldPackageDTORequest dto = new SoldPackageDTORequest();
        dto.setClientId(client.getId());
        dto.setTypePackage(voucher.getTypePackage());

        List<Object> results = runConcurrently(3, () -> soldPackageService.create(dto));

        assertTrue(results.stream().noneMatch(r -> r instanceof Exception), "cả 3 lần mua đủ tiền đều thành công: " + results);
        assertEquals(0, BigDecimal.ZERO.compareTo(balanceOf(account)), "trừ đúng 3 lần giá gói");
        Integer active = tx.execute(s -> soldPackageRepository.findActiveForUpdateByClientId(client.getId()).size());
        assertEquals(1, active, "chỉ còn một gói đang hoạt động");
    }

    @Test
    void concurrentJobPostsCannotExceedPackageQuota() throws Exception {
        Client client = activeClient();
        VoucherPackage voucher = voucherPackageRepository.findAll().stream()
                .filter(v -> v.getDuration() != null).findFirst().orElseThrow();
        tx.executeWithoutResult(s -> {
            soldPackageRepository.findActiveForUpdateByClientId(client.getId()).forEach(p -> {
                p.setStatus(false);
                soldPackageRepository.save(p);
            });
            SoldPackage pkg = new SoldPackage();
            pkg.setClient(clientRepository.findById(client.getId()).orElseThrow());
            pkg.setVoucherPackage(voucher);
            pkg.setPrice(0d);
            pkg.setStatus(true);
            pkg.setStartDate(LocalDateTime.now());
            pkg.setEndDate(LocalDateTime.now().plusDays(30));
            pkg.setNumberPost(1L);
            pkg.setNumberPosted(0L);
            soldPackageRepository.save(pkg);
        });

        Long categoryId = categoryRepository.findAll().get(0).getId();
        Long skillId = skillRepository.findAll().get(0).getId();
        List<Object> results = runConcurrently(4, () -> jobService.createJob(CreateJobDTORequest.builder()
                .title("IT quota " + UUID.randomUUID()).description("d").scope("SMALL")
                .hourWork(BigDecimal.TEN).duration(7L).jobOpportunity(false)
                .fromPrice(new BigDecimal("1000000")).toPrice(new BigDecimal("2000000"))
                .typePrice("VND").typePayment(TypePayment.FULL).statusJob(StatusJob.OPEN)
                .clientId(client.getId()).categoryId(categoryId).skillId(List.of(skillId))
                .build()));

        long ok = results.stream().filter(r -> !(r instanceof Exception)).count();
        assertEquals(1, ok, "gói còn 1 lượt thì chỉ 1 tin được đăng: " + results);
        SoldPackage after = soldPackageRepository.findTopByClientIdAndStatusOrderByStartDateDesc(client.getId(), true);
        assertEquals(1L, after.getNumberPosted());
    }

    @Test
    void concurrentViewsCreateOneApplicationRow() throws Exception {
        Freelancer freelancer = freelancerRepository.findAll().get(0);
        Job job = jobRepository.findAll().stream()
                .filter(j -> freelancerJobRepository
                        .findAllByFreelancer_IdAndJob_IdOrderByIdAsc(freelancer.getId(), j.getId()).isEmpty())
                .findFirst().orElseThrow(() -> new IllegalStateException("Không còn cặp freelancer–job chưa xem"));
        ViewJobDTORequest req = new ViewJobDTORequest();
        req.setFreelancerId(freelancer.getId());
        req.setJobId(job.getId());

        List<Object> results = runConcurrently(THREADS, () -> viewJobService.viewJob(req));

        assertTrue(results.stream().noneMatch(r -> r instanceof Exception), results.toString());
        assertEquals(1, freelancerJobRepository
                .findAllByFreelancer_IdAndJob_IdOrderByIdAsc(freelancer.getId(), job.getId()).size());
    }
}
