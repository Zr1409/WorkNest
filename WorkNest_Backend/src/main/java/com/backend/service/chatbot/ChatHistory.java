package com.backend.service.chatbot;

import com.backend.entity.child.account.User;
import com.backend.entity.child.chatbot.*;
import com.backend.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.*;
import java.util.regex.Pattern;

@Component
@RequiredArgsConstructor
public class ChatHistory {
    private final ChatBotMessageRepository messages;
    private final ChatConversationRepository conversations;
    private final ChatIntentRepository intents;
    private final ChatTrainingPhraseRepository phrases;
    private final JdbcTemplate jdbc;

    private static final Set<String> SEARCH_TOPICS = Set.of("job_by_skills","job_count_by_skill",
            "job_count_by_category","profile_jobs","freelancer_lookup");
    // Chỉ đọc đường dẫn trên thẻ do máy chủ tạo, không lấy ID từ câu người dùng gửi.
    private static final Pattern JOB_LINK = Pattern.compile("(?m)^• \\[.*?\\]\\(/jobs/([1-9][0-9]{0,18})\\) · ");
    public record Context(String topic, ChatSearch search, Set<Long> shownJobs) {}

    public Optional<ChatConversation> conversation(String session, User owner) {
        return owner==null?conversations.findFirstBySessionIdAndUserIsNullOrderByIdDesc(session):
                conversations.findFirstBySessionIdAndUserIdOrderByIdDesc(session,owner.getId());
    }

    public Optional<Context> recent(ChatConversation c, ChatSearch.Dictionary dictionary) {
        if (c==null) return Optional.empty();
        var since = LocalDateTime.now().minusMinutes(10);
        long before = Long.MAX_VALUE;
        Set<Long> shown = new HashSet<>();
        ChatSearch combined=null;
        String topic=null;
        int searches=0;
        // Các lượt xem thêm không làm mất bộ lọc gốc sau bốn lần hỏi.
        history:
        while (searches<4) {
            var rows=jdbc.queryForList("""
                    SELECT m.id, m.is_from_bot AS bot, m.message_text AS msg, i.intent_name AS topic
                    FROM chatbot_messages m LEFT JOIN chat_intents i ON i.id=m.intent_id
                    WHERE m.conversation_id=? AND m.sent_at>=? AND m.id<? ORDER BY m.id DESC LIMIT 20
                    """,c.getId(),since,before);
            for(int i=0;i+1<rows.size();i+=2) {
                var answer=rows.get(i);
                var question=rows.get(i+1);
                String name=Objects.toString(answer.get("topic"),"");
                if (!SEARCH_TOPICS.contains(name) || !Boolean.TRUE.equals(answer.get("bot"))
                        || !Boolean.FALSE.equals(question.get("bot"))) break history;
                String raw=question.get("msg").toString();
                String normalized=ChatSearch.normalize(raw);
                if (topic==null) topic=name;
                if (searches==0) {
                    var links=JOB_LINK.matcher(answer.get("msg").toString());
                    while (links.find()) shown.add(Long.parseLong(links.group(1)));
                }
                if (ChatSearch.moreJobs(normalized,1)>0) continue;
                var parsed=dictionary.parse(raw);
                combined=combined==null?parsed:combined.refine(parsed);
                if (++searches==4 || !ChatSearch.followUp(normalized)) break history;
            }
            if (rows.size()<20) break;
            before=((Number)rows.getLast().get("id")).longValue();
        }
        return combined==null?Optional.empty():Optional.of(new Context(topic,combined,Set.copyOf(shown)));
    }

    @Transactional
    public ChatBotMessage record(String session, User owner, ChatConversation existing, String raw,
                                 ChatKnowledge.Topic topic, float score, String reply, boolean learn) {
        ChatConversation c=existing;
        if (c==null) {
            c=new ChatConversation();
            c.setUser(owner);
            c.setSessionId(session);
            c.setStartedAt(LocalDateTime.now());
            c=conversations.save(c);
        }
        boolean privateMessage=ChatIntentAdvisor.sensitive(raw);
        save(c,false,privateMessage?"[Đã ẩn thông tin riêng tư]":raw,null,null);
        ChatIntent intent=topic==null?null:intents.getReferenceById(topic.id());
        ChatBotMessage result=save(c,true,reply,intent,score);
        if (learn && !privateMessage && raw.length()>=3 && raw.length()<=255) {
            var found=phrases.findFirstByPhraseTextAndIsProcessedFalseOrderByIdAsc(raw);
            if (found.isPresent()) {
                jdbc.update("UPDATE chat_training_phrases SET frequency=COALESCE(frequency,0)+1 WHERE id=? AND is_processed=FALSE",found.get().getId());
            } else {
                ChatTrainingPhrase phrase=new ChatTrainingPhrase();
                phrase.setPhraseText(raw);
                phrase.setFrequency(1);
                phrase.setIsProcessed(false);
                phrases.save(phrase);
            }
        }
        // Không tuần tự hóa quan hệ JPA, câu mẫu hoặc mẫu truy vấn qua API công khai.
        ChatBotMessage view=new ChatBotMessage();
        view.setId(result.getId());
        view.setMessageText(reply);
        view.setSentAt(result.getSentAt());
        view.setIsFromBot(true);
        view.setConfidenceScore(score);
        if (topic!=null) {
            ChatIntent summary=new ChatIntent();
            summary.setId(topic.id());
            summary.setIntentName(topic.name());
            summary.setDescription(topic.title());
            view.setDetectedIntent(summary);
        }
        return view;
    }

    private ChatBotMessage save(ChatConversation c,boolean bot,String text,ChatIntent intent,Float score) {
        ChatBotMessage row=new ChatBotMessage();
        row.setConversation(c);
        row.setIsFromBot(bot);
        row.setMessageText(text);
        row.setDetectedIntent(intent);
        row.setConfidenceScore(score);
        row.setSentAt(LocalDateTime.now());
        return messages.save(row);
    }
}
