-- Không thay đổi lịch sử hội thoại, câu trả lời và mẫu SQL đã lưu của quản trị viên.
CREATE TABLE chatbot_settings (
    id TINYINT NOT NULL PRIMARY KEY,
    confidence_threshold DOUBLE NOT NULL,
    max_responses INT NOT NULL,
    fallback_strategy VARCHAR(32) NOT NULL,
    enable_learning BOOLEAN NOT NULL
);
INSERT INTO chatbot_settings VALUES (1, 0.6, 3, 'default', TRUE);

CREATE INDEX idx_chat_session_owner ON chat_conversations(session_id,user_id,id);
CREATE INDEX idx_chat_recent ON chatbot_messages(conversation_id,id);
CREATE INDEX idx_chat_phrase_lookup ON chat_training_phrases(phrase_text,is_processed);
CREATE INDEX idx_chat_question ON chatbot_messages(message_text(128),is_from_bot,id);
CREATE INDEX idx_chat_pending ON chat_training_phrases(is_processed,frequency);

-- Đăng ký tài khoản. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'account_signup', 'Đăng ký tài khoản' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='account_signup');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Tôi muốn đăng ký tài khoản' AS phrase
    UNION ALL SELECT 'Tạo tài khoản WorkNest' AS phrase
    UNION ALL SELECT 'Đăng ký có cần OTP không?' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, FALSE, NULL, 'Chọn Đăng ký, chọn vai trò người thuê hoặc người làm tự do và điền thông tin. WorkNest hiện không yêu cầu OTP email khi đăng ký. Sau đó hãy làm theo hướng dẫn ghi nhận khuôn mặt.' WHERE @new_topic IS NOT NULL;

-- Đăng nhập Google. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'google_login', 'Đăng nhập Google' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='google_login');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Đăng nhập bằng Google thế nào?' AS phrase
    UNION ALL SELECT 'Lần đầu đăng nhập Google' AS phrase
    UNION ALL SELECT 'Đăng ký bằng Gmail' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, FALSE, NULL, 'Chọn Google ở trang đăng nhập và dùng địa chỉ đã được Google xác minh. Nếu là tài khoản mới, hãy chọn vai trò rồi đăng ký khuôn mặt. WorkNest không gửi thêm OTP đăng ký qua email.' WHERE @new_topic IS NOT NULL;

-- Quên mật khẩu và OTP. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'password_help', 'Quên mật khẩu và OTP' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='password_help');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Quên mật khẩu' AS phrase
    UNION ALL SELECT 'Không nhận được OTP thì làm sao?' AS phrase
    UNION ALL SELECT 'Đặt lại mật khẩu' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, FALSE, NULL, 'Tại Đăng nhập, chọn Quên mật khẩu và nhập email đã đăng ký. Kiểm tra thư rác và dùng mã mới nhất trong 5 phút. Mã xác thực hai lớp khi đăng nhập lấy từ ứng dụng xác thực. Đừng gửi mã cho chatbot.' WHERE @new_topic IS NOT NULL;

-- Xác thực khuôn mặt. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'face_help', 'Xác thực khuôn mặt' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='face_help');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Camera không nhận diện được khuôn mặt' AS phrase
    UNION ALL SELECT 'Lỗi nhận diện FaceID' AS phrase
    UNION ALL SELECT 'Đăng ký khuôn mặt' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, FALSE, NULL, 'Cho phép trình duyệt dùng camera, nhìn thẳng và tránh ngược sáng. Lần đầu cần 3 ảnh mỗi hướng, chính diện, phải và trái. Nếu dịch vụ chưa sẵn sàng, chọn Thử lại hoặc Về trang chủ. Đừng gửi ảnh qua chat.' WHERE @new_topic IS NOT NULL;

-- Nạp tiền và lịch sử giao dịch. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'wallet_help', 'Nạp tiền và lịch sử giao dịch' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='wallet_help');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Làm sao để nạp tiền vào ví?' AS phrase
    UNION ALL SELECT 'Nạp tiền qua VNPay' AS phrase
    UNION ALL SELECT 'MoMo chưa cộng tiền' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, FALSE, NULL, 'Vào Ví, chọn Nạp tiền và cổng thanh toán đang khả dụng. Xem Nhật ký giao dịch sau khi quay lại. Nếu đã bị trừ tiền nhưng giao dịch còn chờ, đừng nạp lại ngay. Liên hệ hỗ trợ qua mục Liên hệ. Chatbot không xác nhận được số dư hay giao dịch cá nhân.' WHERE @new_topic IS NOT NULL;

-- Ứng tuyển và CV. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'apply_help', 'Ứng tuyển và CV' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='apply_help');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Tôi muốn ứng tuyển công việc' AS phrase
    UNION ALL SELECT 'Cách nộp hồ sơ' AS phrase
    UNION ALL SELECT 'Ứng tuyển bằng CV' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, FALSE, NULL, 'Đăng nhập với vai trò người làm tự do, chuẩn bị CV trong hồ sơ, mở tin còn tuyển rồi chọn Ứng tuyển. Chọn CV và trả lời câu hỏi sàng lọc nếu có. Theo dõi kết quả trong danh sách ứng tuyển.' WHERE @new_topic IS NOT NULL;

-- Đăng tin tuyển dụng. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'post_help', 'Đăng tin tuyển dụng' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='post_help');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Cách đăng tin tuyển dụng' AS phrase
    UNION ALL SELECT 'Mua gói đăng tin' AS phrase
    UNION ALL SELECT 'Đăng dự án' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, FALSE, NULL, 'Dùng tài khoản người thuê và kiểm tra lượt đăng còn lại. Nếu cần, mua gói đăng tin bằng số dư ví. Khi tạo tin, hãy nêu rõ phạm vi, kỹ năng, ngân sách, hạn ứng tuyển và tiêu chí nghiệm thu.' WHERE @new_topic IS NOT NULL;

-- Bàn giao và nghiệm thu. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'delivery_help', 'Bàn giao và nghiệm thu' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='delivery_help');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Làm thế nào để nghiệm thu dự án?' AS phrase
    UNION ALL SELECT 'Nộp sản phẩm theo mốc' AS phrase
    UNION ALL SELECT 'Đánh giá dự án' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, FALSE, NULL, 'Trong dự án, người làm tự do nộp sản phẩm theo từng mốc. Người thuê kiểm tra và duyệt hoặc yêu cầu chỉnh sửa. Khi tất cả các mốc đã được duyệt, người thuê nghiệm thu dự án. Hai bên có thể đánh giá nhau sau khi hoàn thành.' WHERE @new_topic IS NOT NULL;

-- Liên hệ hỗ trợ. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'support_help', 'Liên hệ hỗ trợ' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='support_help');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Gặp nhân viên hỗ trợ' AS phrase
    UNION ALL SELECT 'Liên hệ quản trị viên' AS phrase
    UNION ALL SELECT 'Tôi muốn báo cáo vi phạm' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, FALSE, NULL, 'Vào Liên hệ để gửi mô tả vấn đề và thời điểm xảy ra. Với tin tuyển dụng vi phạm, dùng chức năng báo cáo tại tin. Không gửi mật khẩu, OTP, ảnh khuôn mặt hoặc thông tin thẻ.' WHERE @new_topic IS NOT NULL;

-- Tìm người làm tự do. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'freelancer_lookup', 'Tìm người làm tự do' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='freelancer_lookup');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Tìm freelancer React' AS phrase
    UNION ALL SELECT 'Tìm người biết Python' AS phrase
    UNION ALL SELECT 'Tôi cần thuê freelancer Figma' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, TRUE, 'freelancer_lookup', '{{summary}}. {{results}}' WHERE @new_topic IS NOT NULL;

-- Việc phù hợp với hồ sơ. Nếu cùng tên đã tồn tại, tôn trọng cấu hình của quản trị viên.
INSERT INTO chat_intents (intent_name, description)
SELECT 'profile_jobs', 'Việc phù hợp với hồ sơ' WHERE NOT EXISTS (SELECT 1 FROM chat_intents WHERE intent_name='profile_jobs');
SET @new_topic = IF(ROW_COUNT()=1, LAST_INSERT_ID(), NULL);
INSERT INTO chat_training_phrases (intent_id, phrase_text, is_processed, frequency, created_at)
SELECT @new_topic, phrase, TRUE, 1, CURRENT_TIMESTAMP FROM (
    SELECT 'Việc phù hợp với hồ sơ của tôi' AS phrase
    UNION ALL SELECT 'Gợi ý việc theo CV của tôi' AS phrase
    UNION ALL SELECT 'Việc theo kỹ năng của tôi' AS phrase
) examples WHERE @new_topic IS NOT NULL;
INSERT INTO chat_responses (intent_id, display_order, requires_db_query, query_template, response_text)
SELECT @new_topic, 0, TRUE, 'profile_jobs', '{{summary}}. {{results}}' WHERE @new_topic IS NOT NULL;
