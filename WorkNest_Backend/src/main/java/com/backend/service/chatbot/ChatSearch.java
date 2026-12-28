package com.backend.service.chatbot;

import java.text.Normalizer;
import java.math.BigDecimal;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Chỉ giữ các tiêu chí tìm kiếm công khai. Không đưa câu chat vào câu lệnh SQL. */
public record ChatSearch(List<String> skills, String category, String mode, String city,
                         Long floor, Long ceiling, boolean strictFloor, boolean strictCeiling, String keyword) {
    private static final Pattern ACCENTS = Pattern.compile("\\p{M}+");
    private static final Pattern SEPARATORS = Pattern.compile("[^\\p{L}\\p{N}+#]+");
    private static final Set<String> PAGE_WORDS = Set.of(
            "ban","hay","vui","long","lam","on","cho","giup","minh","toi","em","muon","xin","co","the",
            "goi","y","gui","hien","thi","tim","lay","xem","dua","ra","con","them","cac","nhung","vai",
            "cong","viec","tin","tuyen","dung","job","jobs","ket","qua","du","an","trang","nao","gi",
            "khac","nua","tiep","theo","ke","lai","tuong","tu","duoc","khong","ko","k","di","nhe","nha","voi","a","ak");
    private static final Pattern MONEY = Pattern.compile(
            "\\b(duoi|toi da|khong qua|den|toi|tu|tren|it nhat|khoang)?\\s*(\\d{1,4}(?:[.,]\\d{1,2})?)(?:\\s*(?:-|–|den|toi)\\s*(\\d{1,4}(?:[.,]\\d{1,2})?))?\\s*(?:trieu|tr|million)\\b");
    private static final Pattern KEYWORD = Pattern.compile(
            "\\b(?:viec(?: lam)?|job|con|biet|ky nang|skill|yeu cau|freelancer) ([a-z][a-z0-9+#]{1,24})(?=$| (?:thi sao|khong|nao|remote|hybrid|onsite|tai|o|tu|duoi|tren|toi da|online|luong|ngan sach)\\b)");
    private static final Map<String,String> CITIES = Map.ofEntries(
            Map.entry("tp hcm","Hồ Chí Minh"),Map.entry("tphcm","Hồ Chí Minh"),Map.entry("hcm","Hồ Chí Minh"),
            Map.entry("sai gon","Hồ Chí Minh"), Map.entry("ho chi minh","Hồ Chí Minh"),
            Map.entry("ha noi","Hà Nội"),Map.entry("da nang","Đà Nẵng"),Map.entry("can tho","Cần Thơ"),
            Map.entry("hai phong","Hải Phòng"),Map.entry("hue","Huế"),Map.entry("binh duong","Bình Dương"));
    private static final Map<String,String> CATEGORIES = Map.ofEntries(
            Map.entry("web development","lap trinh"),  Map.entry("phan mem","lap trinh"),
            Map.entry("lap trinh","lap trinh"), Map.entry("thiet ke","thiet ke do hoa"), Map.entry("do hoa","thiet ke do hoa"),
            Map.entry("dich thuat","viet lach"), Map.entry("viet lach","viet lach"), Map.entry("marketing","marketing"),
            Map.entry("quang cao","marketing"),Map.entry("noi dung","seo"), Map.entry("cham soc khach hang","dich vu khach hang"),
            Map.entry("tai chinh","tu van kinh doanh"),Map.entry("quan ly du an","quan ly du an"),
            Map.entry("video","san xuat video"), Map.entry("nhap lieu","nhap lieu"));

    private static String fold(String s) {
        return ACCENTS.matcher(Normalizer.normalize(s, Normalizer.Form.NFKD))
                .replaceAll("").toLowerCase(Locale.ROOT).replace('đ','d');
    }

    public static String normalize(String s) {
        return SEPARATORS.matcher(fold(s)).replaceAll(" ").strip();
    }

    static boolean has(String s, String... values) {
        String padded = " " + s + " ";
        for (String value : values) if (padded.contains(" " + value + " ")) return true;
        return false;
    }

    public boolean any() {
        return !skills.isEmpty() || category != null || mode != null || city != null || floor != null || ceiling != null || keyword != null;
    }

    public static boolean followUp(String normalized) {
        return normalized.matches("^(con|the|neu|vay|doi sang|chi lay|chi tim|o|tai|loc|duoi|tren|tu|remote|hybrid|onsite)\\b.*")
                || normalized.endsWith("thi sao");
    }

    /** Không coi “thêm 3 công việc khác” là một tìm kiếm theo từ khóa “khác”. */
    public static int moreJobs(String normalized, int maxResponses) {
        if (!has(normalized,"them","khac","nua","tiep","con lai","con viec nao","con cong viec nao")) return 0;
        if (has(normalized,"viec lam them")) return 0;
        int requested = 0;
        for (String word : normalized.split(" ")) {
            if (PAGE_WORDS.contains(word)) continue;
            // Nếu có kỹ năng, địa điểm hoặc điều kiện mới, chuyển cho bộ phân tích tìm kiếm.
            if (requested!=0 || !word.matches("[1-9][0-9]{0,2}")) return 0;
            requested=Integer.parseInt(word);
        }
        return requested==0 ? maxResponses : Math.min(requested,maxResponses);
    }

    public ChatSearch refine(ChatSearch older) {
        boolean subject = !skills.isEmpty() || category != null || keyword != null;
        boolean budget = floor != null || ceiling != null;
        return new ChatSearch(subject ? skills : older.skills, subject ? category : older.category,
                mode != null ? mode : older.mode, city != null ? city : older.city,
                budget ? floor : older.floor, budget ? ceiling : older.ceiling,
                budget ? strictFloor : older.strictFloor, budget ? strictCeiling : older.strictCeiling,
                subject ? keyword : older.keyword);
    }

    private static long toDong(String amount) {
        return new BigDecimal(amount.replace(',','.')).movePointRight(6).longValueExact();
    }

    private static String millions(long dong) {
        return BigDecimal.valueOf(dong,6).stripTrailingZeros().toPlainString().replace('.',',') + " triệu";
    }

    public String describe() {
        List<String> parts = new ArrayList<>();
        if (skills.size()==1) parts.add(skills.getFirst());
        if (skills.size()>1)
            parts.add(String.join(", ",skills.subList(0,skills.size()-1))+" hoặc "+skills.getLast());
        if (keyword != null) parts.add(keyword);
        if (category != null) parts.add(category);
        if (mode != null) parts.add(mode);
        if (city != null) parts.add(city);
        if (floor != null) parts.add((strictFloor ? "trên " : "từ ") + millions(floor));
        if (ceiling != null) parts.add((strictCeiling ? "dưới " : "tối đa ") + millions(ceiling));
        return String.join(", ", parts);
    }

    public record Dictionary(Map<String,String> skills, Map<String,String> categories) {
        public static Dictionary of(List<String> skillNames, List<String> categoryNames) {
            Map<String,String> skills = new HashMap<>();
            for (String name : skillNames) {
                String key = normalize(name);
                if (key.length() > 1 && key.length() <= 65) skills.putIfAbsent(key, name);
            }
            for (String[] group : List.of(new String[]{"reactjs","react","react js"},
                    new String[]{"vue js","vue","vuejs"}, new String[]{"node js","node","nodejs"},
                    new String[]{"javascript","js"},new String[]{"typescript","ts"},
                    new String[]{"seo optimization","seo"},new String[]{"net core","dotnet","net"},
                    new String[]{"adobe photoshop","photoshop"},new String[]{"spring boot","springboot"})) {
                for (String key : group) if (skills.containsKey(key)) {
                    for (String alias : group) skills.putIfAbsent(alias,skills.get(key));
                    break;
                }
            }
            Map<String,String> categories = new LinkedHashMap<>();
            for (String name : categoryNames) categories.put(normalize(name), name);
            CATEGORIES.forEach((alias, prefix) -> categoryNames.stream()
                    .filter(n -> normalize(n).startsWith(prefix)).findFirst().ifPresent(n -> categories.putIfAbsent(alias,n)));
            return new Dictionary(Map.copyOf(skills),Map.copyOf(categories));
        }

        public ChatSearch parse(String raw) {
            String text = normalize(raw);
            Map<String, Integer> positions = new HashMap<>();
            String remaining = " " + text + " ";
            // Chọn cụm dài trước (React Native khác ReactJS, Java khác JavaScript).
            for (String key : skills.keySet().stream().filter(k -> has(text,k))
                    .sorted(Comparator.comparingInt(String::length).reversed().thenComparing(String::compareTo)).toList()) {
                if (remaining.contains(" " + key + " ")) {
                    String skill = skills.get(key);
                    positions.merge(skill, (" "+text+" ").indexOf(" "+key+" "), Math::min);
                    remaining = remaining.replace(" " + key + " ", " ");
                }
            }
            List<String> found = positions.keySet().stream()
                    .sorted(Comparator.comparingInt(positions::get)).limit(6).toList();
            String category = categories.keySet().stream().filter(k -> has(text,k))
                    .max(Comparator.comparingInt(String::length)).map(categories::get).orElse(null);
            if (category==null && (has(text,"danh muc it","nganh it","linh vuc it"))) category=categories.get("lap trinh");
            if (category != null && !found.isEmpty() && !has(text,"nganh","linh vuc","danh muc")) category = null;
            String mode = has(text,"remote","tu xa","tai nha","online") ? "REMOTE" :
                    has(text,"hybrid","ket hop") ? "HYBRID" : has(text,"onsite","tai van phong") ? "ONSITE" : null;
            String city = CITIES.entrySet().stream().filter(e -> has(text,e.getKey())).map(Map.Entry::getValue).findFirst().orElse(null);
            Matcher money = MONEY.matcher(fold(raw));
            Long min = null, max = null;
            boolean strictMin = false, strictMax = false;
            if (money.find()) {
                long amount = toDong(money.group(2));
                if (money.group(3) != null) {
                    min = amount;
                    max = toDong(money.group(3));
                } else if (Set.of("tu","tren","it nhat").contains(Objects.toString(money.group(1),""))) {
                    min = amount;
                    strictMin = "tren".equals(money.group(1));
                } else {
                    max = amount;
                    strictMax = "duoi".equals(money.group(1));
                }
            }
            String keyword = null;
            if (found.isEmpty() && category == null) {
                Matcher other = KEYWORD.matcher(text);
                if (other.find() && !has("lam gi nao phu hop tu cong moi nhat cho duoc khong sao tai remote hybrid onsite online hot it duoi tren luong viec khac nua them tiep",other.group(1))
                        && !ChatIntentAdvisor.sensitive(raw)) keyword = other.group(1);
            }
            return new ChatSearch(List.copyOf(found),category,mode,city,min,max,strictMin,strictMax,keyword);
        }
    }
}
