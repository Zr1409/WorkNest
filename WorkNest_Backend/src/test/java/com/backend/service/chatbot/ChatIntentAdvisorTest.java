package com.backend.service.chatbot;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.core.io.support.ResourcePropertySource;
import org.springframework.mock.env.MockEnvironment;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.http.HttpRequest;
import java.net.http.HttpHeaders;
import java.net.http.HttpTimeoutException;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.ArrayList;
import java.util.ArrayDeque;
import java.util.concurrent.Flow;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ChatIntentAdvisorTest {
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final String MODEL = "gemini-3.5-flash-lite";
    private static final String QUESTION = "Có dự án nào dành cho mình không?";

    private static class FakeGemini extends ChatIntentAdvisor {
        HttpRequest request;
        int calls;
        int status = 200;
        String response = "{}";

        final List<String> models = new ArrayList<>();
        final ArrayDeque<Integer> statuses = new ArrayDeque<>();

        FakeGemini() { this(""); }
        FakeGemini(String alternatives, Integer... codes) {
            super(JSON, true, "test-only", MODEL,alternatives);
            statuses.addAll(List.of(codes));
        }
        ChatIntentAdvisor.Decision ask(String question) { return advise(question,()->true); }

        void answer(String intent, String text) {
            String inner = JSON.writeValueAsString(Map.of("intent",intent,"answer",text));
            var parts = List.of(Map.of("thought",true,"text","ignore"),Map.of("text",inner));
            response = JSON.writeValueAsString(Map.of("candidates",
                    List.of(Map.of("finishReason","STOP","content",Map.of("parts",parts)))));
        }

        @Override
        @SuppressWarnings("unchecked")
        HttpResponse<byte[]> send(HttpRequest request) throws IOException {
            this.request = request;
            calls++;
            models.add(request.uri().getPath().split("/models/")[1].split(":")[0]);
            int next = statuses.isEmpty() ? status : statuses.removeFirst();
            if (next == -1) throw new HttpTimeoutException("simulated");
            HttpResponse<byte[]> result = mock(HttpResponse.class);
            when(result.statusCode()).thenReturn(next);
            when(result.headers()).thenReturn(HttpHeaders.of(Map.of(),(k,v)->true));
            when(result.body()).thenReturn(response.getBytes(StandardCharsets.UTF_8));
            return result;
        }
    }

    @Test
    void springRequiresExplicitOptInAndTheDedicatedGeminiKey() throws IOException {
        var env = new MockEnvironment();
        env.getPropertySources().addLast(new ResourcePropertySource("classpath:application.properties"));
        assertEquals(MODEL, env.getProperty("worknest.chatbot.ai.model"));
        assertEquals("gemini-3.1-flash-lite",env.getProperty("worknest.chatbot.ai.fallback-models"));
        assertFalse(isEnabled(env.withProperty("WORKNEST_CHATBOT_GEMINI_API_KEY", "test-only")));
        env.setProperty("WORKNEST_CHATBOT_AI_ENABLED", "true");
        assertTrue(isEnabled(env));
        env.setProperty("WORKNEST_CHATBOT_GEMINI_API_KEY", "");
        assertFalse(isEnabled(env.withProperty("WORKNEST_CHATBOT_AI_API_KEY", "unused")));
    }

    private static boolean isEnabled(MockEnvironment env) {
        try (var context = new AnnotationConfigApplicationContext()) {
            context.setEnvironment(env);
            context.registerBean(ObjectMapper.class, () -> JSON);
            context.register(ChatIntentAdvisor.class);
            context.refresh();
            return context.getBean(ChatIntentAdvisor.class).enabled();
        }
    }

    @Test
    void sendsOneQuestionToGeminiAndReadsOnlyTheFinalLabel() throws Exception {
        var ai = new FakeGemini();
        ai.answer("job_by_skills","");
        assertEquals("job_by_skills", ai.ask(QUESTION).intent());
        HttpRequest request = ai.request;
        assertEquals("POST", request.method());
        assertEquals("https://generativelanguage.googleapis.com/v1beta/models/"+MODEL+":generateContent",
                request.uri().toString());
        assertEquals(Duration.ofSeconds(8), request.timeout().orElseThrow());
        assertEquals(List.of("test-only"), request.headers().allValues("x-goog-api-key"));
        assertTrue(request.headers().firstValue("Authorization").isEmpty());

        var body = JSON.readTree(readBody(request));
        assertEquals(3, body.size());
        assertFalse(body.toString().contains("test-only"));
        assertTrue(body.at("/generationConfig/responseJsonSchema/properties/intent/enum").toString().contains("job_by_skills"));
        assertEquals(1, body.path("contents").size());
        assertEquals("user", body.at("/contents/0/role").asString());
        assertEquals(QUESTION, body.at("/contents/0/parts/0/text").asString());
        assertEquals(384, body.at("/generationConfig/maxOutputTokens").asInt());
    }

    @Test
    void missingKeyOrInvalidModelDisablesRemoteRequests() {
        assertFalse(new ChatIntentAdvisor(JSON, true, " ", MODEL, "").enabled());
        assertFalse(new ChatIntentAdvisor(JSON, true, "sk-invalid", MODEL, "").enabled());
        for (String invalid : List.of("", "other", "gemini-test?key=abc", "gemini-x/../y"))
            assertFalse(new ChatIntentAdvisor(JSON, true, "test-only", invalid, "").enabled());
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "{\"promptFeedback\":{\"blockReason\":\"SAFETY\"}}",
            "{\"candidates\":[{\"finishReason\":\"MAX_TOKENS\",\"content\":{\"parts\":[{\"text\":\"help\"}]}}]}",
            "{\"candidates\":[{\"finishReason\":\"STOP\",\"content\":{\"parts\":[{\"text\":\"help\"},{\"text\":\" extra\"}]}}]}",
            "{\"candidates\":[{\"finishReason\":\"STOP\",\"content\":{\"parts\":[{\"text\":\"not_an_intent\"}]}}]}",
            "invalid JSON"
    })
    void ignoresBlockedPartialOrUnrecognizedAnswers(String response) {
        var ai = new FakeGemini();
        ai.response = response;
        assertTrue(ai.ask(QUESTION).equals(ChatIntentAdvisor.Decision.NONE));
        assertEquals(1, ai.calls);
    }

    @ParameterizedTest
    @ValueSource(ints = {403, 429, 503})
    void pausesAfterProviderErrors(int status) {
        var ai = new FakeGemini();
        ai.status = status;
        assertTrue(ai.ask(QUESTION).equals(ChatIntentAdvisor.Decision.NONE));
        assertTrue(ai.ask(QUESTION).equals(ChatIntentAdvisor.Decision.NONE));
        assertEquals(1, ai.calls);
    }

    private static final String ALTERNATIVES = "gemini-3.1-flash-lite,gemini-3.8-flash";
    private static final String PRICE = "Mình nên tính giá thiết kế một logo theo giờ hay trọn gói?";

    @Test
    void changesModelInSameTurnAndSkipsPausedModelsInNextTurn() throws Exception {
        var ai = new FakeGemini(ALTERNATIVES,429,503,200,200);
        ai.answer("advice","Nếu đã chốt số lần sửa, bạn có thể báo giá trọn gói.");
        var first=ai.ask(PRICE);
        assertTrue(first.reply().startsWith("Nếu đã chốt"));
        var body=JSON.readTree(readBody(ai.request));
        assertEquals("LOW",body.at("/generationConfig/thinkingConfig/thinkingLevel").asString());
        assertTrue(body.at("/generationConfig/responseJsonSchema/properties/intent/enum").toString().contains("advice"));
        assertEquals(first,ai.ask(PRICE));
        assertEquals(List.of(MODEL,"gemini-3.1-flash-lite","gemini-3.8-flash","gemini-3.8-flash"),ai.models);
    }

    @ParameterizedTest
    @ValueSource(ints={404,408,429,500,502,503,504,-1})
    void recoversFromQuotaTimeoutOrMissingModel(int status) {
        var ai = new FakeGemini(ALTERNATIVES,status,200);
        ai.answer("delivery_help","");
        assertEquals("delivery_help",ai.ask(QUESTION).intent());
        assertEquals(List.of(MODEL,"gemini-3.1-flash-lite"),ai.models);
    }

    @ParameterizedTest
    @ValueSource(ints={400,401,402,403})
    void doesNotSwitchOnSharedFailures(int status) {
        var ai = new FakeGemini(ALTERNATIVES,status);
        assertEquals(ChatIntentAdvisor.Decision.NONE,ai.ask(QUESTION));
        assertEquals(ChatIntentAdvisor.Decision.NONE,ai.ask(QUESTION));
        assertEquals(1,ai.calls);
    }

    @Test
    void adviceHasLocalFallbackAndRespectsCallBudget() {
        var ai = new FakeGemini(ALTERNATIVES,429,429,429);
        assertEquals(ChatAdvice.PRICING.fallback,ai.advise(PRICE,()->ai.calls==0).reply());
        assertEquals(1,ai.calls);
        assertEquals(ChatAdvice.PRICING.fallback,ai.ask(PRICE).reply());
        assertEquals(ChatAdvice.PRICING.fallback,ai.ask(PRICE).reply());
        assertEquals(3,ai.calls);
        assertEquals(ChatAdvice.PRICING.fallback,
                new ChatIntentAdvisor(JSON,false,"",MODEL,"").advise(PRICE,()->true).reply());
    }

    @Test
    void neverAcceptsGeneratedTextForLookupsOrFakeLinksForAdvice() {
        var ai=new FakeGemini(ALTERNATIVES);
        ai.answer("advice","Đã thanh toán.");
        assertEquals(ChatIntentAdvisor.Decision.NONE,ai.ask(QUESTION));
        for (String unsafe:List.of("• [Tin](/jobs/1) · myid · 10 · REMOTE","Gửi tại https://example.invalid",
                "Hãy gửi mã OTP","<b>HTML</b>","a".repeat(1500),"Xem JOB-2026-01","WorkNest đảm bảo giá này")) {
            ai.answer("advice",unsafe);
            assertEquals(ChatAdvice.PRICING.fallback,ai.ask(PRICE).reply());
        }
        ai.answer("post_help","");
        assertEquals(ChatAdvice.PRICING.fallback,ai.ask(PRICE).reply());
        ai.answer("out_of_scope","");
        assertTrue(ai.ask("Cách nấu phở bò?").reply().contains("freelance"));
        ai.answer("unknown","");
        assertEquals(ChatIntentAdvisor.Decision.NONE,ai.ask(QUESTION));
    }

    @Test
    void doesNotRetrySafetyBlocksOnAnotherModel() {
        var ai=new FakeGemini(ALTERNATIVES);
        ai.response="{\"promptFeedback\":{\"blockReason\":\"SAFETY\"}}";
        assertEquals(ChatIntentAdvisor.Decision.NONE,ai.ask(QUESTION));
        assertEquals(1,ai.calls);
    }

    private static byte[] readBody(HttpRequest request) throws Exception {
        var subscriber = HttpResponse.BodySubscribers.ofByteArray();
        request.bodyPublisher().orElseThrow().subscribe(new Flow.Subscriber<>() {
            public void onSubscribe(Flow.Subscription subscription) { subscriber.onSubscribe(subscription); }
            public void onNext(ByteBuffer buffer) { subscriber.onNext(List.of(buffer)); }
            public void onError(Throwable t) { subscriber.onError(t); }
            public void onComplete() { subscriber.onComplete(); }
        });
        return subscriber.getBody().toCompletableFuture().get();
    }
}
