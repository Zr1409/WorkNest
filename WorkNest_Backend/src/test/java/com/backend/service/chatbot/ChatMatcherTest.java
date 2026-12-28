package com.backend.service.chatbot;

import com.backend.exception.BadRequestException;
import com.backend.service.ChatbotGuard;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.mockito.ArgumentMatchers.*;

class ChatMatcherTest {
    private static final ChatSearch.Dictionary DICT = ChatSearch.Dictionary.of(
            List.of("React Native","ReactJS","Java","JavaScript","Vue.js","Node.js","SQL","C++","C#","Figma"),
            List.of("Lập trình & Phát triển phần mềm","Thiết kế đồ họa & Multimedia"));
    private static final ChatKnowledge.Snapshot SNAPSHOT = snapshot();

    private static ChatKnowledge.Snapshot snapshot() {
        Map<String,ChatKnowledge.Topic> topics = new HashMap<>();
        for (String name: List.of("greeting","job_by_skills","trending_skills","popular_categories","job_count_by_skill",
                "job_count_by_category","account_signup","google_login","password_help","face_help","wallet_help","apply_help",
                "post_help","delivery_help","support_help","freelancer_lookup","profile_jobs","help")) {
            topics.put(name,new ChatKnowledge.Topic(topics.size()+1,name,name,
                    name.equals("greeting")?List.of("Xin chào"):List.of()));
        }
        topics.put("consulting",new ChatKnowledge.Topic(99,"consulting","Tư vấn",List.of("Tư vấn {skill} nhé")));
        return new ChatKnowledge.Snapshot(topics,DICT,Long.MAX_VALUE);
    }

    @ParameterizedTest
    @CsvSource(delimiter='|',value={
            "xin chao! | greeting",
            "Tôi muốn tìm việc React | job_by_skills",
            "Tim viec Java remote duoi 20 trieu | job_by_skills",
            "Ai cần người biết Java, Python? | job_by_skills",
            "Web Development có bao nhiêu công việc? | job_count_by_category",
            "Có bao nhiêu việc làm yêu cầu React? | job_count_by_skill",
            "Top kỹ năng có nhiều công việc nhất | trending_skills",
            "Ngành nghề nào đang hot? | popular_categories",
            "Tìm freelancer Figma | freelancer_lookup",
            "Tôi muốn tạo tài khoản | account_signup",
            "Khi đăng ký tài khoản có cần OTP email không | account_signup",
            "Đăng ký bằng Google có cần OTP không | google_login",
            "Tư vấn JavaScript nhé | consulting",
            "Cách đăng nhập bằng Google | google_login",
            "Quên mật khẩu thì làm sao | password_help",
            "Camera không nhận diện được khuôn mặt | face_help",
            "Vì sao nạp tiền MoMo chưa vào ví | wallet_help",
            "Muốn ứng tuyển công việc | apply_help",
            "Cách đăng tin tuyển dụng | post_help",
            "Nghiệm thu dự án ở đâu | delivery_help",
            "Làm thế nào để nghiệm thu dự án | delivery_help",
            "Tìm việc cho người mới học Java | job_by_skills",
            "Find me a Java job | job_by_skills",
            "Tìm việc theo CV của tôi | profile_jobs"
    })
    void recognizes(String text, String intent) {
        assertEquals(intent,ChatMatcher.classify(text,DICT.parse(text),SNAPSHOT,null).name());
    }

    @Test
    void separateTechnologiesAndRefineFilters() {
        assertEquals(List.of("JavaScript"),DICT.parse("Tìm JavaScript").skills());
        assertEquals(List.of("React Native"),DICT.parse("React Native").skills());
        assertEquals(Set.of("C++","C#"),Set.copyOf(DICT.parse("Biết C++ và C#").skills()));
        assertEquals(Set.of("Java","ReactJS"),Set.copyOf(DICT.parse("Tôi biết Java, React").skills()));
        var first=DICT.parse("React remote từ 10 đến 20 triệu");
        assertEquals(10_000_000L,first.floor());
        assertEquals(20_000_000L,first.ceiling());
        var next=DICT.parse("Còn Vue thì sao?").refine(first);
        assertEquals("REMOTE",next.mode());
        assertEquals(first.ceiling(),next.ceiling());
        assertEquals(List.of("Vue.js"),next.skills());
        assertEquals("Hồ Chí Minh",DICT.parse("tìm việc tại TP.HCM").city());
        assertTrue(DICT.parse("dưới 20tr").strictCeiling());
        assertTrue(DICT.parse("trên 12,5tr").strictFloor());
        assertEquals("trên 12,5 triệu",DICT.parse("trên 12.5 triệu").describe());
        assertEquals(12_500_000L, DICT.parse("trên 12,5tr").floor());
        assertEquals("rust", DICT.parse("Tìm việc Rust remote dưới 15tr").keyword());
        assertNull(DICT.parse("Còn remote thì sao?").keyword());
        assertNull(DICT.parse("Tìm việc remote ở HCM").keyword());
    }

    @Test
    void moreJobsUnderstandsVietnameseWithoutSwallowingNewSearches() {
        for (String message : List.of("thêm 3 công việc khác", "Cho tôi xem thêm các việc khác",
                "Còn việc nào khác không?", "xem thêm", "tiếp", "3 tin tiếp theo", "xem them 10 viec nua")) {
            assertEquals(3,ChatSearch.moreJobs(ChatSearch.normalize(message),3),message);
        }
        assertEquals(1,ChatSearch.moreJobs("them 1 tin nua",3));
        assertEquals(2,ChatSearch.moreJobs("cho minh 2 viec khac nhe",3));
        assertNull(DICT.parse("Thêm 3 công việc khác").keyword());
        for (String message : List.of("Thêm kỹ năng vào CV", "Tìm việc làm thêm", "Còn Python thì sao?",
                "Tìm thêm việc Java remote", "Gợi ý 3 việc khác dưới 20 triệu", "Đăng thêm tin tuyển dụng")) {
            assertEquals(0,ChatSearch.moreJobs(ChatSearch.normalize(message),3),message);
        }
    }

    @Test
    void unavailableJobLookupDoesNotInventResults() {
        var responses = mock(com.backend.repository.ChatResponseRepository.class);
        var history = mock(ChatHistory.class);
        var knowledge = mock(ChatKnowledge.class);
        var catalog = mock(ChatCatalog.class);
        var bot = new com.backend.service.ChatbotService(null,null,responses,null,null,
                new ChatbotGuard(),null,history,knowledge,catalog,mock(ChatIntentAdvisor.class));
        when(knowledge.snapshot()).thenReturn(SNAPSHOT);
        when(knowledge.settings()).thenReturn(new ChatKnowledge.Settings(0.6,3,"default",true));
        var topic = SNAPSHOT.topics().get("job_by_skills");
        var response = new com.backend.entity.child.chatbot.ChatResponse();
        response.setQueryTemplate(topic.name());
        response.setRequiresDbQuery(true);
        when(responses.findByIntentIdOrderByDisplayOrderAsc(topic.id())).thenReturn(List.of(response));
        when(catalog.answer(eq(topic.name()),any(),eq(3),isNull(),isNull(),eq(Set.of())))
                .thenThrow(new org.springframework.dao.DataAccessResourceFailureException("offline"));
        bot.processUserMessage("session","Tìm việc Java",null);
        verify(history).record(eq("session"),isNull(),isNull(),eq("Tìm việc Java"),eq(topic),anyFloat(),
                eq("Hiện mình chưa tra cứu được dữ liệu. Bạn vui lòng thử lại sau."),eq(false));
    }

    @Test
    void onlyNamedOperations() {
        assertEquals("trending_skills",ChatCatalog.validate("trending_skills"));
        assertThrows(BadRequestException.class,()->ChatCatalog.validate("free form"));
        assertThrows(BadRequestException.class,()->ChatCatalog.validate(null));
        assertThrows(BadRequestException.class,()->ChatCatalog.storedTemplate("unknown","custom"));
    }

    @Test
    void rejectsBlanksLongMessagesAndExcessiveRequests() {
        var guard=new ChatbotGuard();
        assertThrows(BadRequestException.class,()->guard.check(null,"test"));
        assertThrows(BadRequestException.class,()->guard.check("a"," "));
        assertThrows(BadRequestException.class,()->guard.check("a","x".repeat(501)));
        for(int i=0;i<30;i++) guard.check("one","xin chào");
        assertThrows(ChatbotGuard.Busy.class,()->guard.check("one","xin chào"));
        guard.check("two","xin chào");
    }

    @Test
    void aiDisabledOrSensitiveQuestionsNeverLeaveTheServer() {
        class Stub extends ChatIntentAdvisor {
            int calls;
            Stub(boolean enabled) {super(new ObjectMapper(),enabled,"stub","gemini-3.5-flash-lite","");}
            @Override java.net.http.HttpResponse<byte[]> send(java.net.http.HttpRequest req) throws IOException {
                calls++;
                throw new IOException();
            }
        }
        var off=new Stub(false);
        assertEquals(ChatIntentAdvisor.Decision.NONE,off.advise("Chỉ mình với",()->true));
        assertEquals(0,off.calls);
        var stub=new Stub(true);
        for(String q:List.of("Tài khoản của tôi","liên hệ mail@example.invalid","Mã OTP là 123456",
                "Tôi tên là A","Sửa thông tin căn cước","https://example.invalid","x".repeat(221),
                "Báo giá logo cho abc@example.net","Soạn thư ứng tuyển với số điện thoại 090 123 4567"))
            assertEquals(ChatIntentAdvisor.Decision.NONE,stub.advise(q,()->true));
        assertEquals(0,stub.calls);
        assertEquals(ChatIntentAdvisor.Decision.NONE,stub.advise("Chỉ mình với",()->true));
        assertEquals(ChatIntentAdvisor.Decision.NONE,stub.advise("Chỉ mình với",()->true));
        assertEquals(1,stub.calls);
    }

    @ParameterizedTest
    @CsvSource(delimiter='|',value={
            "Mình nên tính giá thiết kế một logo theo giờ hay trọn gói?|PRICING",
            "Tôi mới học Java được 6 tháng thì nên nhận dự án nào?|CAREER",
            "Tôi nên học thêm kỹ năng gì để tăng thu nhập?|CAREER",
            "Viết giúp tôi lời giới thiệu ứng tuyển dự án ReactJS|PROPOSAL",
            "Làm freelancer thế nào để tránh bị lừa đảo?|SAFETY"
    })
    void adviceIsNotClassifiedAsAccountHelpOrJobSearch(String question,ChatAdvice kind) {
        assertEquals(kind,ChatAdvice.detect(ChatSearch.normalize(question)));
        assertEquals(ChatMatcher.UNKNOWN,ChatMatcher.classify(question,DICT.parse(question),SNAPSHOT,null));
    }

    @Test
    void adviceAndUnrelatedRepliesDoNotTrainTheBotOrCreateJobCards() {
        var responses = mock(com.backend.repository.ChatResponseRepository.class);
        var history = mock(ChatHistory.class);
        var knowledge = mock(ChatKnowledge.class);
        var catalog = mock(ChatCatalog.class);
        var advisor=mock(ChatIntentAdvisor.class);
        var bot = new com.backend.service.ChatbotService(null,null,responses,null,null,
                new ChatbotGuard(),null,history,knowledge,catalog,advisor);
        when(knowledge.snapshot()).thenReturn(SNAPSHOT);
        when(knowledge.settings()).thenReturn(new ChatKnowledge.Settings(0.6,3,"default",true));
        String question="Báo giá logo theo giờ hay trọn gói?";
        String answer="Dùng giá trọn gói nếu đã rõ số vòng chỉnh sửa.";
        when(advisor.advise(eq(question),any())).thenReturn(new ChatIntentAdvisor.Decision(null,answer));
        bot.processUserMessage("session",question,null);
        verify(history).record("session",null,null,question,null,0f,answer,false);
        verifyNoInteractions(catalog,responses);
    }
}
