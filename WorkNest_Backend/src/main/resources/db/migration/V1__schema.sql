-- =====================================================================================
-- WorkNest V1: CẤU TRÚC cơ sở dữ liệu (không có dữ liệu). Gộp V1–V5 cũ ngày 2026-11-27.
--
-- Sinh bằng mysqldump --no-data từ DB đã ở phiên bản V5 cũ (đã kiểm tra khớp entity), nên tương
-- đương hoàn toàn chuỗi migration cũ: tiền DECIMAL, account.token_valid_after,
-- UNIQUE(freelancer_id, job_id) cho freelancer_job, voucher_packages.account cho phép NULL.
-- Migration cũ lưu ở .backups/2026-11-27-old-migrations-V1-V5/.
--
-- Dữ liệu: V2 = dữ liệu tham chiếu (cần cho mọi môi trường); dữ liệu demo nằm ở
-- db/demo/demo_data.sql và CHỈ được nạp khi WORKNEST_DEMO_DATA=true (DemoDataSeeder).
-- Quy ước: tiền DECIMAL đơn vị VND; thời gian DATETIME(6) theo giờ máy chủ (Asia/Ho_Chi_Minh).
-- =====================================================================================
SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE `account` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `email` varchar(255) DEFAULT NULL,
  `is_o_auth_account` bit(1) DEFAULT NULL,
  `lat` double DEFAULT NULL,
  `lng` double DEFAULT NULL,
  `mfa_enabled` bit(1) DEFAULT NULL,
  `mfa_secret` varchar(255) DEFAULT NULL,
  `password` varchar(255) DEFAULT NULL,
  `role` enum('ADMIN','CLIENT','FREELANCER') DEFAULT NULL,
  `status` enum('ACTIVE','LOCKED') DEFAULT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `user_id` bigint DEFAULT NULL,
  `token_valid_after` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKh6dr47em6vg85yuwt4e2roca4` (`user_id`),
  UNIQUE KEY `uk_account_email` (`email`),
  CONSTRAINT `FKra7xoi9wtlcq07tmoxxe5jrh4` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `appointment_history` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `appointment_id` bigint NOT NULL,
  `action` enum('CREATED','UPDATED','RESCHEDULED','CONFIRMED','DECLINED','CANCELLED','COMPLETED') NOT NULL,
  `old_start_time` datetime(6) DEFAULT NULL,
  `new_start_time` datetime(6) DEFAULT NULL,
  `changed_by` bigint DEFAULT NULL COMMENT 'users.id',
  `note` varchar(500) DEFAULT NULL,
  `changed_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_appointment_history` (`appointment_id`,`changed_at`),
  KEY `fk_appointment_history_user` (`changed_by`),
  CONSTRAINT `fk_appointment_history_appt` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`),
  CONSTRAINT `fk_appointment_history_user` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `appointments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `description` varchar(255) DEFAULT NULL,
  `duration` bigint DEFAULT NULL,
  `is_completed` bit(1) DEFAULT NULL,
  `link` varchar(255) DEFAULT NULL,
  `start_time` datetime(6) DEFAULT NULL,
  `topic` varchar(255) DEFAULT NULL,
  `type` enum('OFFLINE','ONLINE') DEFAULT NULL,
  `client_id` bigint DEFAULT NULL,
  `freelancer_job_id` bigint DEFAULT NULL,
  `location` varchar(500) DEFAULT NULL COMMENT 'Địa điểm (hẹn trực tiếp)',
  `confirmation_status` enum('PENDING','CONFIRMED','DECLINED','CANCELLED','RESCHEDULED') NOT NULL DEFAULT 'PENDING',
  `cancelled_reason` varchar(500) DEFAULT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK198m4yb4bt22p6b9t3dd1ppbp` (`freelancer_job_id`),
  KEY `FK21ahd1jev5nvuumq6rjg8eg1t` (`client_id`),
  KEY `idx_appointments_start` (`start_time`),
  CONSTRAINT `FK21ahd1jev5nvuumq6rjg8eg1t` FOREIGN KEY (`client_id`) REFERENCES `client` (`id`),
  CONSTRAINT `FK9guc4hw9133smr9460mwg7l9m` FOREIGN KEY (`freelancer_job_id`) REFERENCES `freelancer_job` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `banner` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `duration` bigint DEFAULT NULL,
  `end_time` datetime(6) NOT NULL,
  `image` varchar(255) NOT NULL,
  `logo` varchar(255) DEFAULT NULL,
  `price` decimal(15,2) NOT NULL,
  `start_time` datetime(6) NOT NULL,
  `status` bit(1) NOT NULL,
  `title` varchar(255) NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `vendor` varchar(255) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `category` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `category_title` varchar(100) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `category_translations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `category_id` bigint NOT NULL,
  `lang` varchar(10) NOT NULL,
  `title` varchar(150) NOT NULL,
  `description` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_category_translations` (`category_id`,`lang`),
  CONSTRAINT `fk_category_translations` FOREIGN KEY (`category_id`) REFERENCES `category` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ck_category_translations_lang` CHECK ((`lang` in (_utf8mb4'vi',_utf8mb4'en',_utf8mb4'ko',_utf8mb4'ja',_utf8mb4'zhcn')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `chat_conversations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `ended_at` datetime(6) DEFAULT NULL,
  `satisfaction_rating` int DEFAULT NULL,
  `session_id` varchar(255) NOT NULL,
  `started_at` datetime(6) DEFAULT NULL,
  `user_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK40okueacd48n616c3r1nvjwpr` (`user_id`),
  CONSTRAINT `FK40okueacd48n616c3r1nvjwpr` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `chat_intents` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `description` varchar(255) DEFAULT NULL,
  `intent_name` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKmwtir80j6x84yerta0ga7tkjs` (`intent_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `chat_messages` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `content` text,
  `is_read` bit(1) DEFAULT NULL,
  `sent_at` datetime(6) DEFAULT NULL,
  `receiver_id` bigint DEFAULT NULL,
  `sender_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FKand7mh9iu4kt3n1tn2w9i9of0` (`receiver_id`),
  KEY `FKgiqeap8ays4lf684x7m0r2729` (`sender_id`),
  KEY `idx_chat_messages_pair_time` (`sender_id`,`receiver_id`,`sent_at`),
  KEY `idx_chat_messages_receiver_read` (`receiver_id`,`is_read`),
  CONSTRAINT `FKand7mh9iu4kt3n1tn2w9i9of0` FOREIGN KEY (`receiver_id`) REFERENCES `users` (`id`),
  CONSTRAINT `FKgiqeap8ays4lf684x7m0r2729` FOREIGN KEY (`sender_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `chat_responses` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `display_order` int DEFAULT NULL,
  `query_template` text,
  `requires_db_query` bit(1) DEFAULT NULL,
  `response_text` text NOT NULL,
  `intent_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FKiynspa3cmnyw4sbnmk3ww3eui` (`intent_id`),
  CONSTRAINT `FKiynspa3cmnyw4sbnmk3ww3eui` FOREIGN KEY (`intent_id`) REFERENCES `chat_intents` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `chat_training_phrases` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) DEFAULT NULL,
  `frequency` int DEFAULT NULL,
  `is_processed` bit(1) NOT NULL,
  `phrase_text` varchar(255) NOT NULL,
  `intent_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FKcxtuu8v2mjwbyb3d8yyh8e78b` (`intent_id`),
  CONSTRAINT `FKcxtuu8v2mjwbyb3d8yyh8e78b` FOREIGN KEY (`intent_id`) REFERENCES `chat_intents` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `chatbot_messages` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `confidence_score` float DEFAULT NULL,
  `is_from_bot` bit(1) NOT NULL,
  `message_text` text NOT NULL,
  `sent_at` datetime(6) DEFAULT NULL,
  `conversation_id` bigint DEFAULT NULL,
  `intent_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FKhhh5uq9q1wd7aerf5fuaw6gbp` (`conversation_id`),
  KEY `FKckrw0n69pgfhly9fty86w1yx0` (`intent_id`),
  CONSTRAINT `FKckrw0n69pgfhly9fty86w1yx0` FOREIGN KEY (`intent_id`) REFERENCES `chat_intents` (`id`),
  CONSTRAINT `FKhhh5uq9q1wd7aerf5fuaw6gbp` FOREIGN KEY (`conversation_id`) REFERENCES `chat_conversations` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `client` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `from_price` decimal(15,2) DEFAULT NULL,
  `to_price` decimal(15,2) DEFAULT NULL,
  `type_price` varchar(255) DEFAULT NULL,
  `user_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK1ixfyfepst9sjbo9op1v65fg0` (`user_id`),
  CONSTRAINT `FKbxisi412kym1baqfr00rxd8yo` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `client_review` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `note` varchar(255) DEFAULT NULL,
  `rating` float DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `community_comments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `target` varchar(80) NOT NULL,
  `body` varchar(500) NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_community_comment_target` (`target`,`id`),
  KEY `idx_community_comment_user` (`user_id`,`created_at`),
  CONSTRAINT `fk_community_comment_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `community_follows` (
  `user_id` bigint NOT NULL,
  `target` varchar(80) NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`user_id`,`target`),
  KEY `idx_community_follow_target` (`target`),
  CONSTRAINT `fk_community_follow_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `community_likes` (
  `user_id` bigint NOT NULL,
  `target` varchar(80) NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`user_id`,`target`),
  KEY `idx_community_like_target` (`target`),
  CONSTRAINT `fk_community_like_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `company` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `industry` varchar(255) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `company_image` varchar(255) DEFAULT NULL,
  `company_name` varchar(255) DEFAULT NULL,
  `phone_contact` varchar(255) DEFAULT NULL,
  `client_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKdqq07vqnn14gx4fxl49mkqk4d` (`client_id`),
  CONSTRAINT `FK3k9djig5g4qkjqx73u78o4p9j` FOREIGN KEY (`client_id`) REFERENCES `client` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `cv` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `status` bit(1) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `url` varchar(500) DEFAULT NULL,
  `freelancer_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK4jn9p9p37fm1rr9ted3ru4man` (`freelancer_id`),
  CONSTRAINT `FK4jn9p9p37fm1rr9ted3ru4man` FOREIGN KEY (`freelancer_id`) REFERENCES `freelancer` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `degree` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `degree_title` varchar(255) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `education` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `description` varchar(255) DEFAULT NULL,
  `end_date` datetime(6) DEFAULT NULL,
  `image` varchar(255) DEFAULT NULL,
  `start_date` datetime(6) DEFAULT NULL,
  `degree_id` bigint DEFAULT NULL,
  `freelancer_id` bigint DEFAULT NULL,
  `major_id` bigint DEFAULT NULL,
  `school_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK219774e368y2m1qe2610slpts` (`degree_id`),
  KEY `FKg9nqkqduvwmhp4nlrj4lv77dk` (`freelancer_id`),
  KEY `FK2iib571r2gqpdx5g4i9qdmo9u` (`major_id`),
  KEY `FKf51kqq9aj1hj0koa1a853cd7w` (`school_id`),
  CONSTRAINT `FK219774e368y2m1qe2610slpts` FOREIGN KEY (`degree_id`) REFERENCES `degree` (`id`),
  CONSTRAINT `FK2iib571r2gqpdx5g4i9qdmo9u` FOREIGN KEY (`major_id`) REFERENCES `major` (`id`),
  CONSTRAINT `FKf51kqq9aj1hj0koa1a853cd7w` FOREIGN KEY (`school_id`) REFERENCES `school` (`id`),
  CONSTRAINT `FKg9nqkqduvwmhp4nlrj4lv77dk` FOREIGN KEY (`freelancer_id`) REFERENCES `freelancer` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `employer_brand_images` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `brand_slug` varchar(50) NOT NULL,
  `path` varchar(255) NOT NULL,
  `kind` varchar(30) NOT NULL,
  `place` varchar(160) NOT NULL,
  `width` int NOT NULL,
  `height` int NOT NULL,
  `taken_year` varchar(4) DEFAULT NULL,
  `author` varchar(120) NOT NULL,
  `license` varchar(60) NOT NULL,
  `license_url` varchar(255) DEFAULT NULL,
  `source_url` varchar(500) NOT NULL,
  `sort_order` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_brand_image_path` (`path`),
  KEY `fk_brand_image_brand` (`brand_slug`),
  CONSTRAINT `fk_brand_image_brand` FOREIGN KEY (`brand_slug`) REFERENCES `employer_brands` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `employer_brands` (
  `slug` varchar(50) NOT NULL,
  `name` varchar(120) NOT NULL,
  `industry` varchar(30) NOT NULL,
  `website` varchar(255) NOT NULL,
  `careers_url` varchar(255) DEFAULT NULL,
  `founded` smallint DEFAULT NULL,
  `headquarters` varchar(120) DEFAULT NULL,
  `employee_count` int DEFAULT NULL,
  `employee_year` smallint DEFAULT NULL,
  `facts_url` varchar(255) DEFAULT NULL,
  `description_vi` varchar(500) NOT NULL,
  `description_en` varchar(500) NOT NULL,
  `logo_url` varchar(255) NOT NULL,
  `logo_source_url` varchar(500) NOT NULL,
  `verification` varchar(30) NOT NULL,
  `checked_on` date NOT NULL,
  `sort_order` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `experiences` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `company_name` varchar(255) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `end_date` date DEFAULT NULL,
  `position` varchar(255) NOT NULL,
  `start_date` date NOT NULL,
  `status` varchar(255) DEFAULT NULL,
  `freelancer_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKigaw731hle8ef82db2rdw1oc` (`freelancer_id`),
  CONSTRAINT `FKigaw731hle8ef82db2rdw1oc` FOREIGN KEY (`freelancer_id`) REFERENCES `freelancer` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `freelancer` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `description` varchar(255) DEFAULT NULL,
  `hourly_rate` decimal(10,2) DEFAULT NULL,
  `category_id` bigint DEFAULT NULL,
  `user_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKqwtjfoiyh6mlcjccvxuy9qfel` (`user_id`),
  KEY `FKjpa34d4ovn0411tl4b3kdfgwy` (`category_id`),
  CONSTRAINT `FKdktu0vi5arnpxjr8j1netonin` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `FKjpa34d4ovn0411tl4b3kdfgwy` FOREIGN KEY (`category_id`) REFERENCES `category` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `freelancer_job` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `applied_date` datetime(6) DEFAULT NULL,
  `is_saved` bit(1) DEFAULT NULL,
  `status` enum('Applied','Approved','Cancelled','Rejected','Viewed') DEFAULT NULL,
  `client_review_id` bigint DEFAULT NULL,
  `cv_id` bigint DEFAULT NULL,
  `freelancer_id` bigint DEFAULT NULL,
  `freelancer_review_id` bigint DEFAULT NULL,
  `job_id` bigint DEFAULT NULL,
  `cover_letter` text COMMENT 'Thư giới thiệu',
  `proposed_price` decimal(20,2) DEFAULT NULL COMMENT 'Giá đề xuất (VND)',
  `estimated_days` int DEFAULT NULL COMMENT 'Số ngày dự kiến hoàn thành',
  `rejection_reason` varchar(500) DEFAULT NULL COMMENT 'Lý do từ chối',
  `status_changed_at` datetime(6) DEFAULT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKmemp5iobg6gkmbhqo1eh5l08l` (`client_review_id`),
  UNIQUE KEY `UKsgvmgmvert1kynv7hdw7ajmtr` (`freelancer_review_id`),
  UNIQUE KEY `uk_freelancer_job_freelancer_job` (`freelancer_id`,`job_id`),
  KEY `FKnvkmgydxka73xltwhtex565do` (`cv_id`),
  KEY `FKk4nnfyj7w8usvbl9jumsm6e0d` (`freelancer_id`),
  KEY `FKaundu6s65t9kwgv3i8x7y89jv` (`job_id`),
  KEY `idx_freelancer_job_job_status` (`job_id`,`status`),
  KEY `idx_freelancer_job_freelancer_status` (`freelancer_id`,`status`),
  CONSTRAINT `FKaundu6s65t9kwgv3i8x7y89jv` FOREIGN KEY (`job_id`) REFERENCES `job` (`id`),
  CONSTRAINT `FKbyi7qp3ycjix7p6ri3ndduntm` FOREIGN KEY (`client_review_id`) REFERENCES `client_review` (`id`),
  CONSTRAINT `FKj3yuk8okja4yin635wlp5i1yr` FOREIGN KEY (`freelancer_review_id`) REFERENCES `freelancer_review` (`id`),
  CONSTRAINT `FKk4nnfyj7w8usvbl9jumsm6e0d` FOREIGN KEY (`freelancer_id`) REFERENCES `freelancer` (`id`),
  CONSTRAINT `FKnvkmgydxka73xltwhtex565do` FOREIGN KEY (`cv_id`) REFERENCES `cv` (`id`),
  CONSTRAINT `ck_freelancer_job_days` CHECK (((`estimated_days` is null) or (`estimated_days` > 0))),
  CONSTRAINT `ck_freelancer_job_price` CHECK (((`proposed_price` is null) or (`proposed_price` >= 0)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `freelancer_job_answers` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `freelancer_job_id` bigint NOT NULL,
  `question_id` bigint NOT NULL,
  `answer` text NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_fj_answers` (`freelancer_job_id`,`question_id`),
  KEY `idx_fj_answers_question` (`question_id`),
  CONSTRAINT `fk_fj_answers_fj` FOREIGN KEY (`freelancer_job_id`) REFERENCES `freelancer_job` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_fj_answers_question` FOREIGN KEY (`question_id`) REFERENCES `job_screening_questions` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Câu trả lời câu hỏi sàng lọc của ứng viên';
CREATE TABLE `freelancer_job_status_history` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `freelancer_job_id` bigint NOT NULL,
  `from_status` varchar(20) DEFAULT NULL,
  `to_status` varchar(20) NOT NULL,
  `changed_by` bigint DEFAULT NULL COMMENT 'users.id',
  `note` varchar(500) DEFAULT NULL,
  `changed_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_fjsh_fj_time` (`freelancer_job_id`,`changed_at`),
  KEY `fk_fjsh_user` (`changed_by`),
  CONSTRAINT `fk_fjsh_fj` FOREIGN KEY (`freelancer_job_id`) REFERENCES `freelancer_job` (`id`),
  CONSTRAINT `fk_fjsh_user` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `freelancer_review` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `note` varchar(255) DEFAULT NULL,
  `rating` float DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `freelancer_skill` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `freelancer_id` bigint DEFAULT NULL,
  `skill_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FKoukegfne2ou00n185prvx2559` (`freelancer_id`),
  KEY `FK2pm4nwsmaf0ycx12tc947adeg` (`skill_id`),
  CONSTRAINT `FK2pm4nwsmaf0ycx12tc947adeg` FOREIGN KEY (`skill_id`) REFERENCES `skill` (`id`),
  CONSTRAINT `FKoukegfne2ou00n185prvx2559` FOREIGN KEY (`freelancer_id`) REFERENCES `freelancer` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `job` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `description` text,
  `duration` bigint DEFAULT NULL,
  `end_date` datetime(6) DEFAULT NULL,
  `from_price` decimal(20,2) DEFAULT NULL,
  `hour_work` decimal(10,2) DEFAULT NULL,
  `job_opportunity` bit(1) DEFAULT NULL,
  `scope` enum('LARGE','MEDIUM','SMALL') DEFAULT NULL,
  `status` enum('BANNED','CLOSED','DRAFT','OPEN') DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `to_price` decimal(20,2) DEFAULT NULL,
  `type_payment` enum('FULL','HOURLY') DEFAULT NULL,
  `type_price` tinytext,
  `updated_at` datetime(6) DEFAULT NULL,
  `category_id` bigint DEFAULT NULL,
  `client_id` bigint DEFAULT NULL,
  `code` varchar(20) DEFAULT NULL COMMENT 'Mã tin tuyển dụng, vd. JOB-2026-000123',
  `work_mode` enum('REMOTE','ONSITE','HYBRID') NOT NULL DEFAULT 'REMOTE' COMMENT 'Hình thức làm việc',
  `location` varchar(255) DEFAULT NULL COMMENT 'Địa điểm (khi làm tại văn phòng/kết hợp)',
  `experience_level` enum('ENTRY','INTERMEDIATE','EXPERT') DEFAULT NULL COMMENT 'Cấp độ kinh nghiệm',
  `hires_needed` int NOT NULL DEFAULT '1' COMMENT 'Số freelancer cần tuyển',
  `weekly_hours` int DEFAULT NULL COMMENT 'Số giờ làm mỗi tuần dự kiến',
  `expected_start_date` datetime(6) DEFAULT NULL,
  `expected_duration_days` int DEFAULT NULL,
  `responsibilities` text COMMENT 'Công việc cụ thể',
  `requirements` text COMMENT 'Yêu cầu ứng viên',
  `deliverables` text COMMENT 'Sản phẩm bàn giao',
  `acceptance_criteria` text COMMENT 'Tiêu chí nghiệm thu',
  `benefits` text COMMENT 'Quyền lợi',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_job_code` (`code`),
  KEY `FK1jtisqv4yk9oxdk2a2qgdnwq6` (`category_id`),
  KEY `FK17amy3r92wfc4rwxm15q4t252` (`client_id`),
  KEY `idx_job_status_end` (`status`,`end_date`),
  KEY `idx_job_category_status` (`category_id`,`status`),
  KEY `idx_job_client_created` (`client_id`,`created_at`),
  CONSTRAINT `FK17amy3r92wfc4rwxm15q4t252` FOREIGN KEY (`client_id`) REFERENCES `client` (`id`),
  CONSTRAINT `FK1jtisqv4yk9oxdk2a2qgdnwq6` FOREIGN KEY (`category_id`) REFERENCES `category` (`id`),
  CONSTRAINT `ck_job_hires` CHECK ((`hires_needed` >= 1)),
  CONSTRAINT `ck_job_price` CHECK (((`from_price` is null) or (`to_price` is null) or (`from_price` <= `to_price`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `job_attachments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `job_id` bigint NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `file_url` varchar(1000) NOT NULL,
  `mime_type` varchar(100) DEFAULT NULL,
  `size_bytes` bigint DEFAULT NULL,
  `uploaded_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_job_attachments_job` (`job_id`),
  CONSTRAINT `fk_job_attachments_job` FOREIGN KEY (`job_id`) REFERENCES `job` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Tài liệu đính kèm tin tuyển dụng';
CREATE TABLE `job_milestones` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `job_id` bigint NOT NULL,
  `sort_order` int NOT NULL DEFAULT '0',
  `title` varchar(255) NOT NULL,
  `description` text,
  `percent` tinyint unsigned DEFAULT NULL COMMENT '% ngân sách',
  `amount` decimal(20,2) DEFAULT NULL COMMENT 'Số tiền dự kiến (VND)',
  `duration_days` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_job_milestones_job` (`job_id`,`sort_order`),
  CONSTRAINT `fk_job_milestones_job` FOREIGN KEY (`job_id`) REFERENCES `job` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ck_job_milestones_amount` CHECK (((`amount` is null) or (`amount` >= 0))),
  CONSTRAINT `ck_job_milestones_percent` CHECK (((`percent` is null) or (`percent` between 0 and 100)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Kế hoạch mốc thanh toán dự kiến của tin tuyển dụng';
CREATE TABLE `job_screening_questions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `job_id` bigint NOT NULL,
  `sort_order` int NOT NULL DEFAULT '0',
  `question` varchar(500) NOT NULL,
  `required` bit(1) NOT NULL DEFAULT b'1',
  PRIMARY KEY (`id`),
  KEY `idx_job_questions_job` (`job_id`,`sort_order`),
  CONSTRAINT `fk_job_questions_job` FOREIGN KEY (`job_id`) REFERENCES `job` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Câu hỏi sàng lọc ứng viên';
CREATE TABLE `job_skill` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `job_id` bigint DEFAULT NULL,
  `skill_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK9ix4wg520ii2gu2felxdhdup6` (`job_id`),
  KEY `FKj33qbbf3vk1lvhqpcosnh54u1` (`skill_id`),
  CONSTRAINT `FK9ix4wg520ii2gu2felxdhdup6` FOREIGN KEY (`job_id`) REFERENCES `job` (`id`),
  CONSTRAINT `FKj33qbbf3vk1lvhqpcosnh54u1` FOREIGN KEY (`skill_id`) REFERENCES `skill` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `major` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `major_name` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `notification` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) DEFAULT NULL,
  `is_read` bit(1) NOT NULL,
  `message` varchar(255) DEFAULT NULL,
  `url` varchar(255) DEFAULT NULL,
  `user_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_notification_user_read_time` (`user_id`,`is_read`,`created_at`),
  CONSTRAINT `fk_notification_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `password_reset_token` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `email` varchar(255) DEFAULT NULL,
  `expiry_date` datetime(6) DEFAULT NULL,
  `otp` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `payment` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `balance` decimal(38,2) DEFAULT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `account_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKbb2jorpfcqsbe92k4t6ao7m1g` (`account_id`),
  CONSTRAINT `FKqg9hvuj0jh5jkd3ejm3ibfn10` FOREIGN KEY (`account_id`) REFERENCES `account` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `projects` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `description` varchar(255) DEFAULT NULL,
  `image` varchar(255) DEFAULT NULL,
  `link` varchar(255) DEFAULT NULL,
  `tech` varchar(255) DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `freelancer_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKotlj6xpmbgw2xpx0ob43gmuhv` (`freelancer_id`),
  CONSTRAINT `FKotlj6xpmbgw2xpx0ob43gmuhv` FOREIGN KEY (`freelancer_id`) REFERENCES `freelancer` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `reported_job` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `created_at` datetime(6) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `image` varchar(255) NOT NULL,
  `reason_admin` varchar(255) DEFAULT NULL,
  `reason_freelancer` varchar(255) DEFAULT NULL,
  `status` enum('IN_PROGRESS','RESOLVED') NOT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `freelancer_id` bigint DEFAULT NULL,
  `job_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FKs1vaa89gcb5xordb4lxhohyhc` (`freelancer_id`),
  KEY `FKlvj44aeedar2d643et9ajvour` (`job_id`),
  CONSTRAINT `FKlvj44aeedar2d643et9ajvour` FOREIGN KEY (`job_id`) REFERENCES `job` (`id`),
  CONSTRAINT `FKs1vaa89gcb5xordb4lxhohyhc` FOREIGN KEY (`freelancer_id`) REFERENCES `freelancer` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `sample_media` (
  `source_url` varchar(255) NOT NULL,
  `kind` enum('COMPANY','PERSON') NOT NULL,
  `display_url` varchar(255) DEFAULT NULL,
  `cover_key` varchar(30) DEFAULT NULL,
  `brand_slug` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`source_url`),
  KEY `fk_sample_media_brand` (`brand_slug`),
  CONSTRAINT `fk_sample_media_brand` FOREIGN KEY (`brand_slug`) REFERENCES `employer_brands` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `school` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `school_name` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `skill` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `skill_name` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_skill_name` (`skill_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `skill_translations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `skill_id` bigint NOT NULL,
  `lang` varchar(10) NOT NULL,
  `name` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_skill_translations` (`skill_id`,`lang`),
  CONSTRAINT `fk_skill_translations` FOREIGN KEY (`skill_id`) REFERENCES `skill` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ck_skill_translations_lang` CHECK ((`lang` in (_utf8mb4'vi',_utf8mb4'en',_utf8mb4'ko',_utf8mb4'ja',_utf8mb4'zhcn')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `sold_packages` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `number_post` bigint DEFAULT NULL,
  `number_posted` bigint DEFAULT NULL,
  `end_date` datetime(6) DEFAULT NULL,
  `price` decimal(15,2) DEFAULT NULL,
  `start_date` datetime(6) NOT NULL,
  `status` bit(1) DEFAULT NULL,
  `client` bigint DEFAULT NULL,
  `voucher_packages` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FKh7mopag74068dl5yy8clb3dwn` (`client`),
  KEY `FKgy50uhxcil00yjhrttcjh13y9` (`voucher_packages`),
  CONSTRAINT `FKgy50uhxcil00yjhrttcjh13y9` FOREIGN KEY (`voucher_packages`) REFERENCES `voucher_packages` (`id`),
  CONSTRAINT `FKh7mopag74068dl5yy8clb3dwn` FOREIGN KEY (`client`) REFERENCES `client` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `text_translations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `source_hash` char(64) NOT NULL COMMENT 'SHA-256 của source_text',
  `lang` varchar(10) NOT NULL,
  `source_text` text NOT NULL COMMENT 'Câu gốc tiếng Việt',
  `translated_text` text NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_text_translations` (`source_hash`,`lang`),
  CONSTRAINT `ck_text_translations_lang` CHECK ((`lang` in (_utf8mb4'en',_utf8mb4'ko',_utf8mb4'ja',_utf8mb4'zhcn')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='Từ điển dịch nội dung theo câu gốc; sửa câu gốc thì bản dịch cũ tự hết hiệu lực';
CREATE TABLE `transactions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `transaction_code` varchar(64) DEFAULT NULL,
  `activity` enum('DEPOSIT','WITHDRAW') DEFAULT NULL,
  `created_at` datetime(6) DEFAULT NULL,
  `description` varchar(255) DEFAULT NULL,
  `money` decimal(38,2) DEFAULT NULL,
  `status` enum('FAILED','PENDING','SUCCESS') DEFAULT NULL,
  `payment_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_transactions_code` (`transaction_code`),
  KEY `FKek0wya9is9dogoj4kem55rx2p` (`payment_id`),
  KEY `idx_transactions_payment_time` (`payment_id`,`created_at`),
  CONSTRAINT `FKek0wya9is9dogoj4kem55rx2p` FOREIGN KEY (`payment_id`) REFERENCES `payment` (`id`),
  CONSTRAINT `ck_transactions_money` CHECK ((`money` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `users` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `first_name` varchar(255) DEFAULT NULL,
  `image` varchar(255) DEFAULT NULL,
  `introduction` varchar(255) DEFAULT NULL,
  `last_name` varchar(255) DEFAULT NULL,
  `phone_number` varchar(255) DEFAULT NULL,
  `province` varchar(255) DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `ward` varchar(255) DEFAULT NULL,
  `account_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UK1yov8c5ew74vlt8qra6cewq99` (`account_id`),
  CONSTRAINT `FK3pwaj86pwopu3ot96qlrfo2up` FOREIGN KEY (`account_id`) REFERENCES `account` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `voucher_package_translations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `voucher_package_id` bigint NOT NULL,
  `lang` varchar(10) NOT NULL,
  `name` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_voucher_package_translations` (`voucher_package_id`,`lang`),
  CONSTRAINT `fk_voucher_package_translations` FOREIGN KEY (`voucher_package_id`) REFERENCES `voucher_packages` (`id`) ON DELETE CASCADE,
  CONSTRAINT `ck_voucher_package_translations_lang` CHECK ((`lang` in (_utf8mb4'vi',_utf8mb4'en',_utf8mb4'ko',_utf8mb4'ja',_utf8mb4'zhcn')))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `voucher_packages` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `number_post` bigint DEFAULT NULL,
  `created_at` datetime(6) NOT NULL,
  `duration` bigint DEFAULT NULL,
  `name` varchar(255) DEFAULT NULL,
  `price` decimal(15,2) DEFAULT NULL,
  `status` bit(1) DEFAULT NULL,
  `type_package` enum('DIAMOND','GOLD','NORMAL','SILVER') DEFAULT NULL,
  `updated_at` datetime(6) DEFAULT NULL,
  `account` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `FK7jhphb6c0j5nvq3rkfo1goas1` (`account`),
  CONSTRAINT `FK7jhphb6c0j5nvq3rkfo1goas1` FOREIGN KEY (`account`) REFERENCES `account` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `work_project_deliverables` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `work_project_id` bigint NOT NULL,
  `milestone_id` bigint DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `file_url` varchar(1000) DEFAULT NULL,
  `note` text,
  `submitted_by` bigint NOT NULL,
  `submitted_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `review_status` enum('PENDING','ACCEPTED','REVISION_REQUESTED','REJECTED') NOT NULL DEFAULT 'PENDING',
  `reviewed_by` bigint DEFAULT NULL,
  `reviewed_at` datetime(6) DEFAULT NULL,
  `review_note` text,
  PRIMARY KEY (`id`),
  KEY `idx_wpd_project` (`work_project_id`,`submitted_at`),
  KEY `idx_wpd_milestone` (`milestone_id`),
  KEY `fk_wpd_submitted` (`submitted_by`),
  KEY `fk_wpd_reviewed` (`reviewed_by`),
  CONSTRAINT `fk_wpd_milestone` FOREIGN KEY (`milestone_id`) REFERENCES `work_project_milestones` (`id`),
  CONSTRAINT `fk_wpd_project` FOREIGN KEY (`work_project_id`) REFERENCES `work_projects` (`id`),
  CONSTRAINT `fk_wpd_reviewed` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_wpd_submitted` FOREIGN KEY (`submitted_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `work_project_extensions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `work_project_id` bigint NOT NULL,
  `previous_end_date` datetime(6) NOT NULL,
  `new_end_date` datetime(6) NOT NULL,
  `reason` varchar(500) DEFAULT NULL,
  `status` enum('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  `requested_by` bigint NOT NULL,
  `decided_by` bigint DEFAULT NULL,
  `requested_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `decided_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_wpe_project` (`work_project_id`,`requested_at`),
  KEY `fk_wpe_requested` (`requested_by`),
  KEY `fk_wpe_decided` (`decided_by`),
  CONSTRAINT `fk_wpe_decided` FOREIGN KEY (`decided_by`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_wpe_project` FOREIGN KEY (`work_project_id`) REFERENCES `work_projects` (`id`),
  CONSTRAINT `fk_wpe_requested` FOREIGN KEY (`requested_by`) REFERENCES `users` (`id`),
  CONSTRAINT `ck_wpe_dates` CHECK ((`new_end_date` > `previous_end_date`))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `work_project_members` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `work_project_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `role` enum('OWNER','MANAGER','FREELANCER','MEMBER','VIEWER') NOT NULL DEFAULT 'MEMBER',
  `joined_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `left_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_wpm_project_user` (`work_project_id`,`user_id`),
  KEY `idx_wpm_user` (`user_id`),
  CONSTRAINT `fk_wpm_project` FOREIGN KEY (`work_project_id`) REFERENCES `work_projects` (`id`),
  CONSTRAINT `fk_wpm_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `work_project_milestones` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `work_project_id` bigint NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text,
  `sort_order` int NOT NULL DEFAULT '0',
  `amount` decimal(20,2) NOT NULL DEFAULT '0.00' COMMENT 'Số tiền thanh toán cho milestone',
  `due_date` datetime(6) DEFAULT NULL,
  `status` enum('PENDING','IN_PROGRESS','SUBMITTED','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  `completed_at` datetime(6) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_wpms_project` (`work_project_id`,`sort_order`),
  CONSTRAINT `fk_wpms_project` FOREIGN KEY (`work_project_id`) REFERENCES `work_projects` (`id`),
  CONSTRAINT `ck_wpms_amount` CHECK ((`amount` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `work_project_pauses` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `work_project_id` bigint NOT NULL,
  `paused_at` datetime(6) NOT NULL,
  `resumed_at` datetime(6) DEFAULT NULL,
  `reason` varchar(500) DEFAULT NULL,
  `paused_by` bigint DEFAULT NULL,
  `resumed_by` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_wpp_project` (`work_project_id`,`paused_at`),
  KEY `fk_wpp_paused` (`paused_by`),
  KEY `fk_wpp_resumed` (`resumed_by`),
  CONSTRAINT `fk_wpp_paused` FOREIGN KEY (`paused_by`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_wpp_project` FOREIGN KEY (`work_project_id`) REFERENCES `work_projects` (`id`),
  CONSTRAINT `fk_wpp_resumed` FOREIGN KEY (`resumed_by`) REFERENCES `users` (`id`),
  CONSTRAINT `ck_wpp_order` CHECK (((`resumed_at` is null) or (`resumed_at` >= `paused_at`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `work_project_status_history` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `work_project_id` bigint NOT NULL,
  `from_status` varchar(30) DEFAULT NULL,
  `to_status` varchar(30) NOT NULL,
  `changed_by` bigint DEFAULT NULL COMMENT 'users.id',
  `reason` varchar(500) DEFAULT NULL,
  `changed_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_wpsh_project_time` (`work_project_id`,`changed_at`),
  KEY `fk_wpsh_user` (`changed_by`),
  CONSTRAINT `fk_wpsh_project` FOREIGN KEY (`work_project_id`) REFERENCES `work_projects` (`id`),
  CONSTRAINT `fk_wpsh_user` FOREIGN KEY (`changed_by`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `work_project_tasks` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `work_project_id` bigint NOT NULL,
  `milestone_id` bigint DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `description` text,
  `assignee_user_id` bigint DEFAULT NULL,
  `status` enum('TODO','IN_PROGRESS','IN_REVIEW','DONE') NOT NULL DEFAULT 'TODO',
  `sort_order` int NOT NULL DEFAULT '0',
  `due_date` datetime(6) DEFAULT NULL,
  `completed_at` datetime(6) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_wpt_project_status` (`work_project_id`,`status`),
  KEY `idx_wpt_milestone` (`milestone_id`),
  KEY `idx_wpt_assignee` (`assignee_user_id`,`status`),
  CONSTRAINT `fk_wpt_assignee` FOREIGN KEY (`assignee_user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `fk_wpt_milestone` FOREIGN KEY (`milestone_id`) REFERENCES `work_project_milestones` (`id`),
  CONSTRAINT `fk_wpt_project` FOREIGN KEY (`work_project_id`) REFERENCES `work_projects` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
CREATE TABLE `work_projects` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `code` varchar(20) NOT NULL COMMENT 'Mã dự án hiển thị, vd. WN-2026-000123',
  `job_id` bigint NOT NULL COMMENT 'Tin tuyển dụng gốc',
  `freelancer_job_id` bigint DEFAULT NULL COMMENT 'Hồ sơ ứng tuyển được chấp nhận',
  `client_id` bigint NOT NULL,
  `freelancer_id` bigint NOT NULL COMMENT 'Freelancer được giao dự án',
  `manager_user_id` bigint DEFAULT NULL COMMENT 'Người quản lý dự án (mặc định là user của Client)',
  `title` varchar(255) NOT NULL,
  `overview` text,
  `objectives` text,
  `scope_of_work` text,
  `requirements` text,
  `technologies` varchar(500) DEFAULT NULL COMMENT 'Công nghệ sử dụng',
  `deliverables_summary` text,
  `acceptance_criteria` text,
  `priority` enum('LOW','MEDIUM','HIGH','URGENT') NOT NULL DEFAULT 'MEDIUM',
  `budget` decimal(20,2) NOT NULL DEFAULT '0.00',
  `payment_type` enum('FULL','HOURLY','MILESTONE') NOT NULL DEFAULT 'FULL',
  `status` enum('NOT_STARTED','IN_PROGRESS','PAUSED','PENDING_ACCEPTANCE','COMPLETED','CANCELLED','EXPIRED') NOT NULL DEFAULT 'NOT_STARTED',
  `progress_percent` int NOT NULL,
  `start_date` datetime(6) DEFAULT NULL COMMENT 'Ngày bắt đầu thực tế',
  `planned_end_date` datetime(6) DEFAULT NULL COMMENT 'Ngày kết thúc dự kiến (đã cộng các lần gia hạn)',
  `original_end_date` datetime(6) DEFAULT NULL COMMENT 'Ngày kết thúc dự kiến ban đầu',
  `actual_end_date` datetime(6) DEFAULT NULL COMMENT 'Ngày kết thúc thực tế',
  `paused_at` datetime(6) DEFAULT NULL COMMENT 'Thời điểm tạm dừng hiện tại (NULL nếu không tạm dừng)',
  `total_paused_seconds` bigint NOT NULL DEFAULT '0' COMMENT 'Tổng thời gian tạm dừng đã kết thúc',
  `extension_count` int NOT NULL DEFAULT '0',
  `accepted_at` datetime(6) DEFAULT NULL COMMENT 'Thời điểm Client nghiệm thu',
  `cancelled_reason` varchar(500) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `deleted_at` datetime(6) DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0' COMMENT 'Khóa lạc quan chống cập nhật đè',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_work_projects_code` (`code`),
  UNIQUE KEY `uk_work_projects_freelancer_job` (`freelancer_job_id`),
  KEY `idx_work_projects_client_status` (`client_id`,`status`),
  KEY `idx_work_projects_freelancer_status` (`freelancer_id`,`status`),
  KEY `idx_work_projects_status_end` (`status`,`planned_end_date`),
  KEY `idx_work_projects_job` (`job_id`),
  KEY `fk_work_projects_manager` (`manager_user_id`),
  CONSTRAINT `fk_work_projects_client` FOREIGN KEY (`client_id`) REFERENCES `client` (`id`),
  CONSTRAINT `fk_work_projects_fj` FOREIGN KEY (`freelancer_job_id`) REFERENCES `freelancer_job` (`id`),
  CONSTRAINT `fk_work_projects_freelancer` FOREIGN KEY (`freelancer_id`) REFERENCES `freelancer` (`id`),
  CONSTRAINT `fk_work_projects_job` FOREIGN KEY (`job_id`) REFERENCES `job` (`id`),
  CONSTRAINT `fk_work_projects_manager` FOREIGN KEY (`manager_user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `ck_work_projects_budget` CHECK ((`budget` >= 0)),
  CONSTRAINT `ck_work_projects_dates` CHECK (((`planned_end_date` is null) or (`start_date` is null) or (`planned_end_date` >= `start_date`))),
  CONSTRAINT `ck_work_projects_paused` CHECK ((`total_paused_seconds` >= 0)),
  CONSTRAINT `ck_work_projects_progress` CHECK ((`progress_percent` between 0 and 100))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

SET FOREIGN_KEY_CHECKS = 1;
