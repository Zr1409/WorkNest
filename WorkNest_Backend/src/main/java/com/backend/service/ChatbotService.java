package com.backend.service;

import com.backend.entity.child.account.User;
import com.backend.entity.child.chatbot.*;
import com.backend.exception.BadRequestException;
import com.backend.repository.*;
import com.backend.service.chatbot.*;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ChatbotService {
    private static final Logger log = LoggerFactory.getLogger(ChatbotService.class);
    private static final String UNAVAILABLE = "Hiện mình chưa tra cứu được dữ liệu. Bạn vui lòng thử lại sau.";
    private final ChatIntentRepository chatIntentRepository;
    private final ChatTrainingPhraseRepository chatTrainingPhraseRepository;
    private final ChatResponseRepository chatResponseRepository;
    private final ChatConversationRepository chatConversationRepository;
    private final ChatBotMessageRepository chatBotMessageRepository;
    private final ChatbotGuard guard;
    private final CurrentUserService currentUser;
    private final ChatHistory history;
    private final ChatKnowledge knowledge;
    private final ChatCatalog catalog;
    private final ChatIntentAdvisor advisor;

    // Không giữ giao dịch ghi trong lúc chờ dịch vụ phân loại tùy chọn.
    public ChatBotMessage processUserMessage(String sessionId, String message, Long ignoredUserId) {
        guard.check(sessionId, message);
        String raw = message.strip();
        var auth = SecurityContextHolder.getContext().getAuthentication();
        User owner = auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof Jwt
                ? currentUser.requireCurrentUser().getUser() : null;
        ChatKnowledge.Settings settings = knowledge.settings();
        ChatKnowledge.Snapshot snapshot = knowledge.snapshot();
        ChatConversation conversation = history.conversation(sessionId,owner).orElse(null);
        String normalized = ChatSearch.normalize(raw);
        int more = ChatSearch.moreJobs(normalized,settings.maxResponses());
        var context = more>0 || ChatSearch.followUp(normalized) ? history.recent(conversation,snapshot.dictionary())
                : Optional.<ChatHistory.Context>empty();
        ChatSearch filters;
        ChatMatcher.Match match;
        Set<Long> shown = Set.of();
        if (more>0) {
            var previous = context.orElse(null);
            if (previous==null || previous.shownJobs().isEmpty()
                    || (!previous.search().any() && !"profile_jobs".equals(previous.topic()))) {
                return history.record(sessionId,owner,conversation,raw,null,0f,
                        "Mình chưa có danh sách việc để xem tiếp. Bạn muốn tìm việc theo kỹ năng nào? Ví dụ “Tìm việc Java, Python”.",false);
            }
            filters=previous.search();
            shown=previous.shownJobs();
            match=new ChatMatcher.Match(previous.topic(),1f);
        } else {
            filters=snapshot.dictionary().parse(raw);
            match=ChatMatcher.classify(raw,filters,snapshot,context.map(ChatHistory.Context::topic).orElse(null));
            if (context.isPresent() && ChatCatalog.TEMPLATES.contains(match.name()))
                filters=filters.refine(context.get().search());
        }

        ChatKnowledge.Topic topic = match.confidence()>=settings.confidenceThreshold()
                ? snapshot.topics().get(match.name()) : null;
        boolean advised = false;
        if (topic==null && more==0 && raw.length()>2) {
            var decision=advisor.advise(raw,guard::allowAi);
            if (decision.reply()!=null) {
                // Tư vấn và câu hướng dẫn ngoài phạm vi không phải mẫu huấn luyện hay dữ liệu tuyển dụng.
                return history.record(sessionId,owner,conversation,raw,null,0f,decision.reply(),false);
            }
            if (decision.intent()!=null) topic=snapshot.topics().get(decision.intent());
            advised=topic!=null;
        }

        String reply;
        if (topic==null) {
            reply = settings.fallbackStrategy().equals("suggestions")
                    ? "Bạn thử hỏi “Tìm việc React”, “Nạp tiền vào ví” hoặc “Cách ứng tuyển”. Nếu vẫn cần hỗ trợ, hãy vào Liên hệ."
                    : "Mình chưa hiểu rõ. Bạn có thể nêu kỹ năng, ngân sách hoặc chọn một câu hỏi gợi ý bên dưới.";
        } else {
            try {
                reply=answer(topic,filters,owner,more>0?more:settings.maxResponses(),shown);
            } catch (DataAccessException | BadRequestException e) {
                log.warn("Chatbot không thể tra cứu chủ đề {} ({})",topic.id(),e.getClass().getSimpleName());
                reply=UNAVAILABLE;
            }
        }
        // Không gán điểm tin cậy giả cho AI. Chỉ báo điểm khớp cục bộ.
        return history.record(sessionId,owner,conversation,raw,topic,advised?0f:match.confidence(),reply,
                topic==null && settings.enableLearning());
    }

    private String answer(ChatKnowledge.Topic topic, ChatSearch filters, User owner, int limit, Set<Long> shown) {
        List<ChatResponse> replies = chatResponseRepository.findByIntentIdOrderByDisplayOrderAsc(topic.id());
        if (replies.isEmpty()) return "Chủ đề này chưa có hướng dẫn. Bạn có thể gửi câu hỏi qua mục Liên hệ.";
        for (ChatResponse r : replies) {
            if (Boolean.TRUE.equals(r.getRequiresDbQuery())) {
                String key = ChatCatalog.storedTemplate(r.getQueryTemplate(),topic.name());
                boolean legacy = r.getQueryTemplate().stripLeading().regionMatches(true, 0, "SELECT ", 0, 7);
                return catalog.answer(key, filters, limit, owner == null ? null : owner.getId(),
                        legacy ? null : r.getResponseText(), shown);
            }
        }
        return replies.get(ThreadLocalRandom.current().nextInt(replies.size())).getResponseText();
    }

    public List<Map<String,Object>> executeTestQuery(String template) {return catalog.preview(template);}
    public List<ChatTrainingPhrase> getUnprocessedQueries(int limit) {
        return chatTrainingPhraseRepository.findTopUnprocessedPhrases(Math.clamp(limit,1,100));
    }
    public ChatBotMessage findOriginalMessage(String text) {
        return chatBotMessageRepository.findFirstByMessageTextAndIsFromBotFalseOrderByIdDesc(text).orElse(null);
    }
    public Map<String,Object> getSettings() {return knowledge.settings().asMap();}
    public void updateSettings(Map<String,Object> settings) {knowledge.update(settings);}
    public List<Map<String,Object>> getSuggestedIntents() {return knowledge.suggestions();}
    public List<String> getSuggestedQuestionsForIntent(Long intentId) {return knowledge.questions(intentId);}

    @Transactional
    public void processUnrecognizedQuery(Long queryId, String intentName, String responseText, boolean requiresDbQuery, String queryTemplate) {
        knowledge.invalidateAfterCommit();

        if (requiresDbQuery) queryTemplate = ChatCatalog.validate(queryTemplate);
        ChatTrainingPhrase phrase = chatTrainingPhraseRepository.findById(queryId)
                .orElseThrow(() -> {
                    return new RuntimeException("Không tìm thấy câu hỏi với ID: " + queryId);
                });

        if ("ignored_query".equals(intentName)) {
            // Chỉ đánh dấu là đã xử lý mà không thêm vào intent
            phrase.setIsProcessed(true);
            chatTrainingPhraseRepository.save(phrase);
            return;
        }

        // Tìm hoặc tạo intent
        ChatIntent intent = chatIntentRepository.findByIntentName(intentName)
                .orElseGet(() -> {
                    ChatIntent newIntent = new ChatIntent();
                    newIntent.setIntentName(intentName);
                    return chatIntentRepository.save(newIntent);
                });

        // Cập nhật phrase
        phrase.setIntent(intent);
        phrase.setIsProcessed(true);
        chatTrainingPhraseRepository.save(phrase);

        // Thêm phản hồi nếu có
        if (responseText != null && !responseText.isEmpty()) {
            ChatResponse response = new ChatResponse();
            response.setResponseText(responseText);
            response.setIntent(intent);
            response.setRequiresDbQuery(requiresDbQuery);

            if (requiresDbQuery) {
                response.setQueryTemplate(queryTemplate);
            }

            chatResponseRepository.save(response);
        }
    }

    /**
     * Thêm intent mới
     */
    @Transactional
    public ChatIntent addIntent(String intentName, String description, List<String> trainingPhrases,
                                List<String> responses, boolean requiresDbQuery, String dbQuery) {
        knowledge.invalidateAfterCommit();
        if (requiresDbQuery) dbQuery = ChatCatalog.validate(dbQuery);
        // Kiểm tra xem intent đã tồn tại chưa
        Optional<ChatIntent> existingIntent = chatIntentRepository.findByIntentName(intentName);

        if (existingIntent.isPresent()) {
            throw new RuntimeException("Intent với tên " + intentName + " đã tồn tại");
        }

        // Tạo intent mới
        ChatIntent intent = new ChatIntent();
        intent.setIntentName(intentName);
        intent.setDescription(description);
        intent = chatIntentRepository.save(intent);

        // Thêm các câu training
        if (trainingPhrases != null && !trainingPhrases.isEmpty()) {
            for (String phraseText : trainingPhrases) {
                ChatTrainingPhrase phrase = new ChatTrainingPhrase();
                phrase.setPhraseText(phraseText);
                phrase.setIsProcessed(true);
                phrase.setIntent(intent);
                chatTrainingPhraseRepository.save(phrase);
            }
        }

        // Thêm các phản hồi
        if (responses != null && !responses.isEmpty()) {
            int order = 0;
            for (String responseText : responses) {
                ChatResponse response = new ChatResponse();
                response.setResponseText(responseText);
                response.setDisplayOrder(order++);
                response.setIntent(intent);

                // Nếu là response đầu tiên và có yêu cầu truy vấn DB
                if (order == 1 && requiresDbQuery && dbQuery != null && !dbQuery.isEmpty()) {
                    response.setRequiresDbQuery(true);
                    response.setQueryTemplate(dbQuery);
                }

                chatResponseRepository.save(response);
            }
        }

        return intent;
    }

    /**
     * Cập nhật intent hiện có
     */
    @Transactional
    public ChatIntent updateIntent(Long intentId, String intentName, String description, List<String> trainingPhrases) {
        knowledge.invalidateAfterCommit();
        ChatIntent intent = chatIntentRepository.findById(intentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy intent với ID: " + intentId));

        // Cập nhật thông tin intent
        intent.setIntentName(intentName);
        intent.setDescription(description);

        // Xóa các câu training cũ và thêm câu mới
        if (trainingPhrases != null) {
            List<ChatTrainingPhrase> existingPhrases = chatTrainingPhraseRepository.findByIntentId(intentId);
            chatTrainingPhraseRepository.deleteAll(existingPhrases);

            for (String phraseText : trainingPhrases) {
                ChatTrainingPhrase phrase = new ChatTrainingPhrase();
                phrase.setPhraseText(phraseText);
                phrase.setIsProcessed(true);
                phrase.setIntent(intent);
                chatTrainingPhraseRepository.save(phrase);
            }
        }

        return chatIntentRepository.save(intent);
    }

    /**
     * Xóa intent
     */
    @Transactional
    public void deleteIntent(Long intentId) {
        knowledge.invalidateAfterCommit();
        chatIntentRepository.deleteById(intentId);
    }

    /**
     * Lấy chi tiết intent
     */
    public Map<String, Object> getIntentDetails(Long intentId) {
        ChatIntent intent = chatIntentRepository.findById(intentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy intent với ID: " + intentId));

        Map<String, Object> details = new HashMap<>();
        details.put("id", intent.getId());
        details.put("intentName", intent.getIntentName());
        details.put("description", intent.getDescription());

        // Lấy danh sách câu training
        List<ChatTrainingPhrase> phrases = chatTrainingPhraseRepository.findByIntentId(intentId);
        List<Map<String, Object>> phrasesList = phrases.stream()
                .map(phrase -> {
                    Map<String, Object> phraseMap = new HashMap<>();
                    phraseMap.put("id", phrase.getId());
                    phraseMap.put("text", phrase.getPhraseText());
                    phraseMap.put("frequency", phrase.getFrequency());
                    return phraseMap;
                })
                .collect(Collectors.toList());
        details.put("trainingPhrases", phrasesList);

        // Lấy danh sách phản hồi
        List<ChatResponse> responses = chatResponseRepository.findByIntentIdOrderByDisplayOrderAsc(intentId);
        List<Map<String, Object>> responsesList = responses.stream()
                .map(response -> {
                    Map<String, Object> responseMap = new HashMap<>();
                    responseMap.put("id", response.getId());
                    String key = response.getQueryTemplate();
                    boolean legacy = key != null && key.stripLeading().regionMatches(true, 0, "SELECT ", 0, 7);
                    if (legacy) key = ChatCatalog.TEMPLATES.contains(intent.getIntentName()) ? intent.getIntentName() : "";
                    responseMap.put("text", legacy ? "{{summary}}.\n{{results}}" : response.getResponseText());
                    responseMap.put("requiresDbQuery", response.getRequiresDbQuery());
                    responseMap.put("queryTemplate", key);
                    responseMap.put("displayOrder", response.getDisplayOrder());
                    return responseMap;
                })
                .collect(Collectors.toList());
        details.put("responses", responsesList);

        return details;
    }

    /**
     * Thêm phản hồi cho intent
     */
    @Transactional
    public ChatResponse addResponseToIntent(Long intentId, String responseText, boolean requiresDbQuery, String queryTemplate) {
        knowledge.invalidateAfterCommit();
        if (requiresDbQuery) queryTemplate = ChatCatalog.validate(queryTemplate);
        ChatIntent intent = chatIntentRepository.findById(intentId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy intent với ID: " + intentId));

        // Tìm display order cao nhất hiện tại
        List<ChatResponse> existingResponses = chatResponseRepository.findByIntentIdOrderByDisplayOrderAsc(intentId);
        int displayOrder = existingResponses.isEmpty() ? 0 :
                existingResponses.get(existingResponses.size() - 1).getDisplayOrder() + 1;

        ChatResponse response = new ChatResponse();
        response.setResponseText(responseText);
        response.setIntent(intent);
        response.setDisplayOrder(displayOrder);

        if (requiresDbQuery && queryTemplate != null && !queryTemplate.isEmpty()) {
            response.setRequiresDbQuery(true);
            response.setQueryTemplate(queryTemplate);
        }

        return chatResponseRepository.save(response);
    }

    /**
     * Cập nhật phản hồi
     */
    @Transactional
    public ChatResponse updateResponse(Long responseId, String responseText, boolean requiresDbQuery, String queryTemplate) {
        knowledge.invalidateAfterCommit();
        if (requiresDbQuery) queryTemplate = ChatCatalog.validate(queryTemplate);
        ChatResponse response = chatResponseRepository.findById(responseId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy phản hồi với ID: " + responseId));

        response.setResponseText(responseText);
        response.setRequiresDbQuery(requiresDbQuery);

        if (requiresDbQuery && queryTemplate != null && !queryTemplate.isEmpty()) {
            response.setQueryTemplate(queryTemplate);
        } else {
            response.setQueryTemplate(null);
        }

        return chatResponseRepository.save(response);
    }

    /**
     * Xóa phản hồi
     */
    @Transactional
    public void deleteResponse(Long responseId) {
        knowledge.invalidateAfterCommit();
        chatResponseRepository.deleteById(responseId);
    }

    /**
     * Lấy thống kê chatbot
     */
    public Map<String, Object> getChatbotStatistics() {
        Map<String, Object> statistics = new HashMap<>();

        // Tổng số cuộc hội thoại
        Long totalConversations = chatConversationRepository.countTotalConversations();
        statistics.put("totalConversations", totalConversations);

        // Tổng số tin nhắn
        Long totalMessages = chatBotMessageRepository.countTotalMessages();
        statistics.put("totalMessages", totalMessages);

        // Độ hài lòng trung bình
        Double avgSatisfaction = chatConversationRepository.getAverageSatisfactionRating();
        statistics.put("averageSatisfaction", avgSatisfaction);

        // Số câu hỏi chưa nhận dạng
        Long unrecognizedQueries = chatTrainingPhraseRepository.countByIsProcessedFalse();
        statistics.put("unrecognizedQueries", unrecognizedQueries);

        // Top intents phổ biến
        List<Object[]> popularIntents = chatBotMessageRepository.getPopularIntents();
        List<Map<String, Object>> topIntents = new ArrayList<>();

        int count = 0;
        for (Object[] row : popularIntents) {
            if (count >= 5) break; // Chỉ lấy top 5

            Map<String, Object> intent = new HashMap<>();
            intent.put("intent", row[0]);
            intent.put("count", row[1]);
            topIntents.add(intent);
            count++;
        }

        statistics.put("topIntents", topIntents);

        return statistics;
    }

}
