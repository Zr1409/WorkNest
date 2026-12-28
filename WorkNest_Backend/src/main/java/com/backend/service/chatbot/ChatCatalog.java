package com.backend.service.chatbot;

import com.backend.exception.BadRequestException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.util.*;

/** Chỉ ghép các mệnh đề cố định của ứng dụng. Tất cả giá trị là tham số JDBC. */
@Component
public class ChatCatalog {
    public static final Set<String> TEMPLATES = Set.of("job_by_skills","job_count_by_skill","job_count_by_category",
            "popular_categories","trending_skills","freelancer_lookup","profile_jobs");
    private static final String OPEN = """
             FROM job j JOIN client cl ON cl.id=j.client_id JOIN users u ON u.id=cl.user_id
             JOIN account a ON a.id=u.account_id LEFT JOIN category c ON c.id=j.category_id
            """;
    private static final String VISIBLE = """
             WHERE a.status='ACTIVE' AND j.status='OPEN' AND (j.end_date IS NULL OR j.end_date>CURRENT_TIMESTAMP)
            """;
    private final NamedParameterJdbcTemplate query;

    public ChatCatalog(javax.sql.DataSource source) {
        JdbcTemplate jdbc = new JdbcTemplate(source);
        jdbc.setQueryTimeout(4);
        query = new NamedParameterJdbcTemplate(jdbc);
    }

    public static String validate(String key) {
        if (key == null || !TEMPLATES.contains(key.strip()))
            throw new BadRequestException("Chọn một mẫu tra cứu WorkNest đã duyệt.");
        return key.strip();
    }

    public static String storedTemplate(String key, String intent) {
        // Các mẫu V2 lưu SQL. Chỉ dùng tên nghiệp vụ gốc, tuyệt đối không thi hành chuỗi cũ.
        if (key != null && key.stripLeading().regionMatches(true,0,"SELECT ",0,7) && TEMPLATES.contains(intent))
            return intent;
        return validate(key);
    }

    public List<Map<String,Object>> preview(String template) {
        String key = validate(template);
        if ("profile_jobs".equals(key)) throw new BadRequestException("Thử gợi ý cá nhân qua hội thoại đã đăng nhập.");
        return lookup(key, new ChatSearch(List.of(),null,null,null,null,null,false,false,null), 3, Set.of());
    }

    private List<Map<String,Object>> lookup(String key, ChatSearch filters, int limit, Set<Long> shown) {
        Map<String,Object> p = new HashMap<>();
        p.put("limit",limit);
        if ("trending_skills".equals(key) || "popular_categories".equals(key)) {
            boolean skill = "trending_skills".equals(key);
            String group = skill ? "s.skill_name" : "c.category_title";
            String joins = skill ? " JOIN job_skill js ON js.job_id=j.id JOIN skill s ON s.id=js.skill_id " : "";
            return query.queryForList("SELECT "+group+" AS label, COUNT(DISTINCT j.id) AS total "+
                    OPEN+joins+VISIBLE+
                    " AND "+group+" IS NOT NULL GROUP BY "+group+" ORDER BY total DESC, label LIMIT :limit",p);
        }
        if ("freelancer_lookup".equals(key)) {
            String sql = """
                    SELECT f.id, CONCAT_WS(' ', u.last_name,u.first_name) AS label, COUNT(*) OVER() AS total
                    FROM freelancer f JOIN users u ON u.id=f.user_id JOIN account a ON a.id=u.account_id
                    LEFT JOIN category c ON c.id=f.category_id WHERE a.status='ACTIVE'
                    """;
            if (!filters.skills().isEmpty()) {
                sql+=" AND EXISTS (SELECT 1 FROM freelancer_skill fs JOIN skill s ON s.id=fs.skill_id "+
                        "WHERE fs.freelancer_id=f.id AND s.skill_name IN (:skills))";
                p.put("skills",filters.skills());
            }
            if (filters.category()!=null) {
                sql+=" AND c.category_title=:category";
                p.put("category",filters.category());
            }
            return query.queryForList(sql+" ORDER BY f.id DESC LIMIT :limit",p);
        }

        boolean bySkill = !filters.skills().isEmpty();
        StringBuilder sql = new StringBuilder("""
                SELECT j.id, j.title AS label, j.code, j.work_mode, j.location, j.from_price, j.to_price, j.type_payment,
                       COUNT(*) OVER() AS total
                """);
        if (bySkill) sql.append(", matched.skills AS matched_skills ");
        sql.append(OPEN);
        if (bySkill) {
            // Một dòng cho mỗi tin, kể cả khi khớp nhiều kỹ năng. Ưu tiên tin khớp nhiều nhất.
            sql.append("""
                    JOIN (
                        SELECT js.job_id, COUNT(DISTINCT s.skill_name) AS hits,
                               GROUP_CONCAT(DISTINCT s.skill_name ORDER BY s.skill_name SEPARATOR ', ') AS skills
                        FROM job_skill js JOIN skill s ON s.id=js.skill_id
                        WHERE s.skill_name IN (:skills) GROUP BY js.job_id
                    ) matched ON matched.job_id=j.id
                    """);
            p.put("skills",filters.skills());
        }
        sql.append(VISIBLE);
        if (!shown.isEmpty()) {
            sql.append(" AND j.id NOT IN (:shown)");
            p.put("shown",shown);
        }
        if (filters.keyword()!=null) {
            sql.append(" AND (LOCATE(:term, j.title)>0 OR EXISTS (SELECT 1 FROM job_skill js JOIN skill s ON s.id=js.skill_id")
                    .append(" WHERE js.job_id=j.id AND s.skill_name=:term))");
            p.put("term",filters.keyword());
        }
        if (filters.category()!=null) {
            sql.append(" AND c.category_title=:category");
            p.put("category",filters.category());
        }
        if (filters.mode()!=null) {
            sql.append(" AND j.work_mode=:mode");
            p.put("mode",filters.mode());
        }
        if (filters.city()!=null) {
            sql.append("Hồ Chí Minh".equals(filters.city())
                    ? " AND (LOCATE(:city,j.location)>0 OR LOCATE('HCM',j.location)>0 OR LOCATE('Sài Gòn',j.location)>0)"
                    : " AND LOCATE(:city,j.location)>0");
            p.put("city",filters.city());
        }
        if (filters.floor()!=null || filters.ceiling()!=null) sql.append(" AND j.type_payment='FULL'");
        if (filters.floor()!=null) {
            sql.append(filters.strictFloor() ? " AND j.from_price>:minimum" : " AND j.from_price>=:minimum");
            p.put("minimum",filters.floor());
        }
        if (filters.ceiling()!=null) {
            sql.append(filters.strictCeiling() ? " AND j.to_price<:maximum" : " AND j.to_price<=:maximum");
            p.put("maximum",filters.ceiling());
        }
        sql.append(" ORDER BY ");
        if (bySkill) sql.append("matched.hits DESC, ");
        sql.append("j.created_at DESC, j.id DESC LIMIT :limit");
        return query.queryForList(sql.toString(),p);
    }

    public String answer(String key, ChatSearch filters, int limit, Long owner, String template, Set<Long> shown) {
        validate(key);
        boolean people = key.equals("freelancer_lookup");
        boolean trend = key.equals("trending_skills") || key.equals("popular_categories");
        if (key.equals("profile_jobs")) {
            if (owner==null) return "Hãy đăng nhập tài khoản Freelancer để tìm việc theo kỹ năng trong hồ sơ. Hoặc nhập kỹ năng, ví dụ “Tìm việc Java”.";
            List<String> skills = query.queryForList("""
                    SELECT DISTINCT s.skill_name FROM freelancer f JOIN freelancer_skill fs ON fs.freelancer_id=f.id
                    JOIN skill s ON s.id=fs.skill_id WHERE f.user_id=:owner AND s.skill_name IS NOT NULL
                    ORDER BY s.skill_name LIMIT 20
                    """, Map.of("owner",owner),String.class);
            if (skills.isEmpty()) return "Chưa có kỹ năng trong hồ sơ Freelancer của bạn. Hãy cập nhật hồ sơ hoặc nhập kỹ năng cần tìm.";
            filters = new ChatSearch(skills,null,filters.mode(),filters.city(),filters.floor(),filters.ceiling(),
                    filters.strictFloor(),filters.strictCeiling(),null);
        }
        if (!trend && (!filters.any() || (people && filters.skills().isEmpty() && filters.category()==null)))
            return people ? "Bạn muốn thuê freelancer có kỹ năng nào? Ví dụ “Tìm freelancer React”." :
                    "Bạn cần kỹ năng, ngành hoặc hình thức làm việc nào? Ví dụ “Tìm việc Java remote”.";
        if (!trend && filters.floor()!=null && filters.ceiling()!=null && filters.floor()>filters.ceiling())
            return "Mức tối thiểu đang cao hơn mức tối đa. Bạn thử nhập lại khoảng ngân sách nhé.";
        if (people && (filters.mode()!=null || filters.city()!=null || filters.floor()!=null || filters.ceiling()!=null))
            return "Mình có thể lọc freelancer theo kỹ năng hoặc ngành. Bạn hãy bỏ điều kiện địa điểm, hình thức và ngân sách rồi thử lại.";
        var rows=lookup(key,filters,limit,shown);
        String criteria = filters.describe();
        if (rows.isEmpty()) {
            if (trend) return "Chưa có đủ tin đang mở để xếp hạng.";
            if (!shown.isEmpty()) return "Bạn đã xem hết các việc đang mở phù hợp với "+criteria+". Bạn có thể đổi kỹ năng hoặc bớt điều kiện tìm kiếm.";
            return "Chưa tìm thấy "+(people?"freelancer":"việc đang mở")+" phù hợp với "+criteria+". Bạn thử đổi kỹ năng hoặc giảm bớt bộ lọc nhé.";
        }
        long total = ((Number)rows.getFirst().get("total")).longValue();
        StringJoiner list = new StringJoiner("\n");
        for (var row: rows) {
            String label = field(row.get("label"));
            if (trend) list.add("• "+label+" · "+row.get("total")+" tin");
            else if (people) list.add("• "+label+" (#"+row.get("id")+")");
            else list.add(jobLine(row, label));
        }
        String heading = trend ? (key.equals("trending_skills")?"Kỹ năng được yêu cầu nhiều nhất":"Ngành có nhiều tin tuyển dụng nhất")+" trong các tin đang mở" :
                "Mình tìm thấy "+total+(people?" freelancer":" việc đang mở")+" phù hợp với "+criteria;
        if (!trend && !people) {
            if (!shown.isEmpty()) heading="Đây là "+rows.size()+" việc tiếp theo phù hợp với "+criteria;
            else if (total>rows.size()) heading+=". Mình gợi ý "+rows.size()+" tin đầu tiên";
            long remaining=total-rows.size();
            if (remaining>0) list.add("Còn "+remaining+" tin chưa xem. Nhắn “xem thêm” để xem tiếp.");
            else if (!shown.isEmpty()) list.add("Bạn đã xem hết các tin phù hợp với lần tìm này.");
        }
        // Bỏ các tên cột bị cắt dở trong dữ liệu V2. Mẫu mới chỉ có các trường công khai.
        if (template == null || template.isBlank()) return heading+".\n"+list;
        String summary = template.replace("{{criteria}}",criteria).replace("{{count}}",Long.toString(total))
                .replace("{{summary}}",heading);
        if (!template.contains("{{summary}}")) summary += "\n"+heading+".";
        return template.contains("{{results}}") ? summary.replace("{{results}}","\n"+list+"\n")
                .replaceAll("[ \\t]*\\n+", "\n").strip() : summary+"\n"+list;
    }

    private static String field(Object value) {
        return Objects.toString(value,"").strip().replaceAll("(?U)\\s+"," ").replace('·','–');
    }

    // Giữ tin nhắn ở dạng văn bản. Mỗi dòng có một liên kết nội bộ theo ID thật của tin.
    private static String jobLine(Map<String,Object> row, String title) {
        long id = ((Number)row.get("id")).longValue();
        String code = field(row.get("code"));
        String label = title.isBlank() ? "Công việc #"+id : title;
        label = label.replace("\\","\\\\").replace("[","\\[").replace("]","\\]");
        String rate = "Chưa có mức giá";
        if (row.get("from_price") instanceof BigDecimal from && row.get("to_price") instanceof BigDecimal to) {
            NumberFormat money = NumberFormat.getIntegerInstance(Locale.forLanguageTag("vi-VN"));
            rate = money.format(from)+(from.compareTo(to)==0 ? "" : "–"+money.format(to))
                    +" đ"+("HOURLY".equals(row.get("type_payment"))?"/giờ":"");
        }
        String location = field(row.get("location"));
        String skills = field(row.get("matched_skills"));
        return "• ["+label+"](/jobs/"+id+") · "+(code.isBlank() ? "#"+id : code)+" · "+rate+" · "+row.get("work_mode")
                +(location.isBlank() ? "" : " – "+location)+(skills.isBlank() ? "" : " · "+skills);
    }
}
