package com.backend.service.chatbot;

import java.util.regex.Pattern;

import static com.backend.service.chatbot.ChatSearch.has;

/** Chỉ các câu xin tư vấn nghề nghiệp mới được nhận văn bản do mô hình soạn. */
enum ChatAdvice {
    PRICING("Chọn cách báo giá theo phạm vi công việc, không báo giá thị trường.",
            "Nếu số sản phẩm và số lần chỉnh sửa đã rõ, bạn có thể báo giá trọn gói. Nếu yêu cầu còn thay đổi, hãy tính theo giờ và thống nhất trần chi phí.\n\nHãy ghi rõ phần việc, thời hạn, số lần sửa và cách tính phí cho phần phát sinh."),
    PROPOSAL("Soạn lời ứng tuyển theo hướng đề xuất cách làm và hỏi về yêu cầu. Không tự nhận kinh nghiệm, kỹ năng hay thành tích chưa được cung cấp.",
            "Bạn có thể mở đầu như sau\n\nChào anh/chị, mình quan tâm đến dự án này. Mình muốn trao đổi thêm về kết quả mong đợi và thời hạn để đề xuất cách thực hiện phù hợp.\n\nHãy thêm một kỹ năng và một sản phẩm có thật liên quan trực tiếp đến yêu cầu."),
    SAFETY("Phòng tránh lừa đảo trong công việc freelance, không đưa hướng dẫn chuyển tiền.",
            "Hãy xác minh bên thuê, thống nhất phạm vi và chia công việc thành từng mốc có tiêu chí rõ ràng. Không gửi mã xác thực hay đóng phí để nhận việc. Nếu có dấu hiệu bất thường, hãy lưu bằng chứng và báo cáo tin."),
    CAREER("Tư vấn nghề freelance, kỹ năng, portfolio và dự án thực hành. Không khẳng định có tin tuyển dụng.",
            "Hãy chọn một kỹ năng bạn đã dùng được, làm một sản phẩm nhỏ có kết quả dễ kiểm tra rồi đưa vào portfolio. Với dự án đầu tiên, ưu tiên phạm vi hẹp và thời hạn rõ. Bạn muốn phát triển kỹ năng nào?");

    final String instruction;
    final String fallback;

    ChatAdvice(String instruction, String fallback) {
        this.instruction = instruction;
        this.fallback = fallback;
    }

    static ChatAdvice detect(String q) {
        if (has(q,"tai khoan","ho so","vi dien tu","so du","mat khau","nap tien","rut tien","giao dich",
                "chuyen tien","otp","xac thuc","khuon mat","dang nhap","dang ky","goi tin","bao cao vi pham",
                "tim viec","tim cong viec","tim freelancer","viec dang mo","dang tuyen","co bao nhieu viec",
                "dang tin","dang du an","nghiem thu","ban giao","nop san pham","phi dich vu","phi worknest",
                "gia goi","bang gia goi","danh gia du an","tim du an","xem them viec","tim nguoi","mua goi")) return null;
        if (has(q,"tranh lua dao","phong tranh lua dao","lua dao","khach bom hang","bi quyt","phong tranh rui ro")
                && has(q,"freelance","freelancer","du an","nhan viec","viec","khach","nguoi thue","ben thue","worknest"))
            return SAFETY;
        if (has(q,"viet","soan","mau","cai thien","chinh sua","goi y","draft","write")
                && has(q,"ung tuyen","thu xin viec","loi gioi thieu","proposal","thu chao gia","cover letter"))
            return PROPOSAL;
        if (has(q,"bao gia","dinh gia","tinh gia","nen tinh phi","nen lay bao nhieu","theo gio hay tron goi",
                "tinh cong","chao gia","how much should i charge","how to price")
                || (has(q,"gia bao nhieu","gia the nao","gia nao","gia hop ly","lay phi")
                && has(q,"thiet ke","lap trinh","du an","logo","website","freelance","freelancer"))) return PRICING;
        if (has(q,"nen hoc","hoc them","lo trinh","moi hoc","tu hoc","moi bat dau","nen nhan","bat dau tu dau",
                "nen lam","can chuan bi","tang thu nhap","phat trien","kinh nghiem","cai thien","tu van","nen chon",
                "lam sao de","lam the nao de","nen tap trung","xay dung","how to","how can i","should i")
                && has(q,"freelance","freelancer","lap trinh","du an","ky nang","nghe","portfolio","khach hang",
                "thu nhap","kiem viec","phong van","thiet ke","career","skills","developer","java","python","reactjs"))
            return CAREER;
        return null;
    }

    private static final Pattern UNSAFE = Pattern.compile(
            "(?iu)https?:|www\\.|\\b[a-z0-9-]+\\.(?:com|vn|io|net|org|dev)\\b|/jobs/|job-\\d|\\]\\(|[<>]|"
            + "javascript:|\\p{Cf}|[\\p{Cc}&&[^\\n\\r\\t]]|\\b(?:select\\s+.+?\\s+from|insert\\s+into|delete\\s+from|drop\\s+table)\\b");

    static boolean canDisplay(String text) {
        if (text.isBlank() || text.length()>1400 || UNSAFE.matcher(text).find() || ChatIntentAdvisor.sensitive(text))
            return false;
        return !has(ChatSearch.normalize(text),"worknest","dang tuyen","viec dang mo","so du","nap tien","rut tien",
                "otp","mat khau","chuyen khoan","tai khoan ngan hang","da gui don","da ung tuyen","da thanh toan");
    }
}
