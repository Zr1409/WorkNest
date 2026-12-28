package com.backend.service.chatbot;

import com.backend.exception.BadRequestException;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.*;

@Component
@RequiredArgsConstructor
public class ChatKnowledge {
    public record Topic(long id,String name,String title,List<String> examples) {}
    public record Snapshot(Map<String,Topic> topics, ChatSearch.Dictionary dictionary, long expires,
                           ChatMatcher.Index index) {
        public Snapshot(Map<String,Topic> topics, ChatSearch.Dictionary dictionary, long expires) {
            this(topics, dictionary, expires, ChatMatcher.Index.of(topics.values()));
        }
    }
    public record Settings(double confidenceThreshold, int maxResponses, String fallbackStrategy, boolean enableLearning) {
        public Map<String,Object> asMap() {
            return Map.of("confidenceThreshold",confidenceThreshold,"maxResponses",maxResponses,
                    "fallbackStrategy",fallbackStrategy,"enableLearning",enableLearning);
        }
    }
    private final JdbcTemplate jdbc;
    private volatile Snapshot cache;

    public Settings settings() {
        return readSettings(false);
    }

    private Settings readSettings(boolean lock) {
        return jdbc.queryForObject("SELECT * FROM chatbot_settings WHERE id=1" + (lock ? " FOR UPDATE" : ""),
                (r,i)->new Settings(r.getDouble("confidence_threshold"),r.getInt("max_responses"),
                        r.getString("fallback_strategy"),r.getBoolean("enable_learning")));
    }

    @Transactional
    public void update(Map<String,Object> changes) {
        Settings current = readSettings(true);
        Map<String,Object> v = new HashMap<>(current.asMap());
        if(!v.keySet().containsAll(changes.keySet())) throw new BadRequestException("Cấu hình chatbot không hợp lệ.");
        v.putAll(changes);
        if (!(v.get("confidenceThreshold") instanceof Number t) || !(t.doubleValue()>=0.5 && t.doubleValue()<=1)
                || !(v.get("maxResponses") instanceof Number n) || n.intValue()<1 || n.intValue()>10 || n.doubleValue()!=n.intValue()
                || !(v.get("fallbackStrategy") instanceof String s) || !Set.of("default","suggestions").contains(s)
                || !(v.get("enableLearning") instanceof Boolean learn)) {
            throw new BadRequestException("Ngưỡng 0,5–1, số kết quả 1–10, phương án default hoặc suggestions.");
        }
        jdbc.update("UPDATE chatbot_settings SET confidence_threshold=?,max_responses=?,fallback_strategy=?,enable_learning=? WHERE id=1",
                t.doubleValue(),n.intValue(),s,learn);
    }

    public Snapshot snapshot() {
        Snapshot current = cache;
        if (current!=null && current.expires()>System.currentTimeMillis()) return current;
        return load();
    }

    private synchronized Snapshot load() {
        if (cache!=null && cache.expires()>System.currentTimeMillis()) return cache;
        Map<String,Topic> topics=new LinkedHashMap<>();
        jdbc.query("""
                SELECT i.id,i.intent_name,i.description,p.phrase_text
                FROM chat_intents i LEFT JOIN chat_training_phrases p ON p.intent_id=i.id AND p.is_processed=TRUE
                WHERE i.intent_name<>'ignored_query' ORDER BY i.id,p.frequency DESC,p.id
                """, r->{
            long id=r.getLong(1);
            String name=r.getString(2), title=r.getString(3), example=r.getString(4);
            Topic t=topics.computeIfAbsent(name,k->new Topic(id,name,title,new ArrayList<>()));
            if (example!=null && !example.isBlank()) t.examples.add(example);
        });
        topics.replaceAll((k,t)->new Topic(t.id,t.name,t.title,List.copyOf(t.examples)));
        var skills=jdbc.queryForList("SELECT DISTINCT skill_name FROM skill WHERE skill_name IS NOT NULL ORDER BY skill_name",String.class);
        var categories=jdbc.queryForList("SELECT category_title FROM category ORDER BY id",String.class);
        cache=new Snapshot(Collections.unmodifiableMap(topics),ChatSearch.Dictionary.of(skills,categories),System.currentTimeMillis()+60_000);
        return cache;
    }

    public void invalidateAfterCommit() {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {invalidate(); return;}
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override public void afterCommit() {invalidate();}
        });
    }

    private synchronized void invalidate() {cache=null;}

    public List<Map<String,Object>> suggestions() {
        List<Map<String,Object>> result = new ArrayList<>();
        for (Topic topic:snapshot().topics.values()) {
            if ("greeting".equals(topic.name)) continue;
            String description = topic.title==null || topic.title.isBlank()?topic.name:topic.title;
            result.add(Map.of("id",topic.id,"name",topic.name,"description",description,"friendlyDescription",description));
        }
        return result;
    }

    public List<String> questions(long id) {
        return snapshot().topics.values().stream().filter(t->t.id==id).findFirst()
                .orElseThrow(()->new BadRequestException("Không tìm thấy chủ đề.")).examples.stream()
                .map(q->q.replace("{skills}","Java, Python").replace("{skill}","React").replace("{category}","Lập trình"))
                .distinct().limit(5).toList();
    }
}
