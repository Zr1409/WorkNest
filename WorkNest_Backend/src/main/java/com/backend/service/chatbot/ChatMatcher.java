package com.backend.service.chatbot;

import java.util.*;
import static com.backend.service.chatbot.ChatSearch.*;

/** Các câu chính xác do quản trị viên duyệt được ưu tiên. Câu mẫu là văn bản, không phải regex. */
public final class ChatMatcher {
    public record Match(String name, float confidence) {}
    public static final Match UNKNOWN = new Match("",0f);

    private ChatMatcher() {}

    // Chuẩn hóa một lần khi nạp lại từ điển, không biên dịch biểu thức do admin nhập.
    record Example(String topic, Set<String> words) {}
    record Template(String topic, String prefix, String suffix, boolean category) {
        boolean matches(String q, ChatSearch filters) {
            if (category ? filters.category()==null : filters.skills().isEmpty()) return false;
            return q.startsWith(prefix) && q.endsWith(suffix) && q.length()>prefix.length()+suffix.length();
        }
    }

    record Index(Map<String,String> exact, List<Example> examples, List<Template> templates) {
        static Index of(Collection<ChatKnowledge.Topic> topics) {
            Map<String,String> exact = new LinkedHashMap<>();
            List<Template> templates = new ArrayList<>();
            for (var topic : topics) {
                for (String phrase : topic.examples()) {
                    int start = phrase.indexOf('{'), end = phrase.indexOf('}');
                    if (start<0) {
                        exact.putIfAbsent(normalize(phrase),topic.name());
                    } else if (end>start) {
                        String field = phrase.substring(start+1,end);
                        if (!Set.of("skills","skill","category").contains(field)) continue;
                        String left = normalize(phrase.substring(0,start));
                        String right = normalize(phrase.substring(end+1));
                        if (!left.isBlank() || !right.isBlank())
                            templates.add(new Template(topic.name(),left.isEmpty()?"":left+" ",
                                    right.isEmpty()?"":" "+right,"category".equals(field)));
                    }
                }
            }
            var examples = exact.entrySet().stream()
                    .map(e -> new Example(e.getValue(),Set.copyOf(List.of(e.getKey().split(" "))))).toList();
            return new Index(Map.copyOf(exact),examples,List.copyOf(templates));
        }
    }

    public static Match classify(String raw, ChatSearch filters, ChatKnowledge.Snapshot snapshot, String previous) {
        String q = normalize(raw);
        if (q.isBlank()) return UNKNOWN;
        var topics=snapshot.topics();
        var index = snapshot.index();
        String exact = index.exact().get(q);
        if (exact!=null) return new Match(exact,1);
        for (var template : index.templates())
            if (template.matches(q,filters)) return new Match(template.topic(),1);
        // Những câu xin soạn thư hoặc tư vấn có thể chứa từ "ứng tuyển", "việc" hay tên kỹ năng.
        if (ChatAdvice.detect(q)!=null) return UNKNOWN;
        String rule=route(q,filters,previous);
        if (rule!=null && topics.containsKey(rule)) return new Match(rule,0.96f);
        if (q.length()<3) return UNKNOWN;
        Set<String> tokens = new HashSet<>(List.of(q.split(" ")));
        Match best=UNKNOWN;
        for (var example : index.examples()) {
            int common=0;
            for (String word:example.words()) if (tokens.contains(word)) common++;
            if (common<2) continue;
            float score=(float)common/(example.words().size()+tokens.size()-common);
            if (score>best.confidence()) best=new Match(example.topic(),score);
        }
        return best;
    }

    private static String route(String q,ChatSearch f,String previous) {
        if (has(q,"google","gmail") && has(q,"dang ky","dang ki","dang nhap","login")) return "google_login";
        if (has(q,"khuon mat","guong mat","face id","faceid","camera","webcam","sinh trac","nhan dien mat")) return "face_help";
        if (has(q,"google","gmail") && has(q,"tai khoan")) return "google_login";
        if (has(q,"dang ky","dang ki","tao tai khoan","signup","sign up")) return "account_signup";
        if (has(q,"quen mat khau","dat lai mat khau","otp","2fa","totp","ma xac thuc","khoi phuc mat khau")) return "password_help";
        if (has(q,"nap tien","nap vi","so du","vnpay","vn pay","momo","giao dich","bi tru tien","vi dien tu")) return "wallet_help";
        if (has(q,"ho tro truc tiep","lien he","nhan vien ho tro","bao cao vi pham","khieu nai","gap admin")) return "support_help";
        if (has(q,"ung tuyen","nop ho so","nop cv","apply","gui cv")) return "apply_help";
        if (has(q,"dang viec","dang bai tuyen","dang tin","tao tin","goi tin","luot dang","dang du an")) return "post_help";
        if (has(q,"nghiem thu","ban giao","nop san pham","nop ket qua","danh gia du an","moc du an")) return "delivery_help";
        if (has(q,"theo cv","cv cua toi","ho so cua toi","ky nang cua toi","goi y cho toi") && has(q,"viec","job","goi y")) return "profile_jobs";
        if (has(q,"tim freelancer","thue freelancer","tim nguoi","can thue","tim lap trinh vien","thue lap trinh vien","hire","find freelancer"))
            return "freelancer_lookup";
        if (!has(q,"bao nhieu","co bn","so luong") && has(q,"hot","xu huong","san don","pho bien","top","nhieu nhat","nhieu viec","nhu cau cao","thinh hanh")) {
            if (has(q,"ky nang","skill","skills","cong nghe")) return "trending_skills";
            if (has(q,"nganh","nganh nghe","linh vuc","danh muc")) return "popular_categories";
        }
        if (has(q,"tro giup","help","huong dan su dung","lam duoc gi","giup gi","hoi gi")) return "help";
        if (previous!=null && f.any() && followUp(q)) {
            if (previous.equals("freelancer_lookup")) return previous;
            if (previous.equals("job_count_by_category") && f.skills().isEmpty()) return previous;
            return previous.equals("job_by_skills") ? previous : "job_count_by_skill";
        }
        boolean count=has(q,"bao nhieu","so luong","may cong viec","dem","co bn","tong so","how many","cho toi danh sach","cong viec voi skill");
        if (count) {
            if (has(q,"danh muc","linh vuc","nganh") || (f.category()!=null && f.skills().isEmpty())) return "job_count_by_category";
            if (f.any() || has(q,"viec","job","jobs","skill")) return "job_count_by_skill";
        }
        if (has(q,"tim viec","tim cong viec","viec lam","cong viec","ai can nguoi","ai can","tuyen dung","jobs","job","viec nao")
                || (f.any() && has(q,"tim","biet","viec","tuyen","can","ky nang","cong viec","remote","lam gi"))
                || (!f.skills().isEmpty() && q.split(" ").length<=3)) return "job_by_skills";
        return null;
    }
}
