-- Bài đăng trên bảng tin do client/freelancer tự viết (trước đây bảng tin chỉ dựng từ tin tuyển, hồ sơ, cẩm nang).
-- Lượt thích/bình luận của bài dùng chung bảng community_* với target 'post:<id>'.
CREATE TABLE `community_posts` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `body` text NOT NULL,
  `image_url` varchar(1000) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) DEFAULT NULL,
  `deleted_at` datetime(6) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_community_post_feed` (`deleted_at`,`id`),
  KEY `idx_community_post_user` (`user_id`,`created_at`),
  CONSTRAINT `fk_community_post_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Cổng nạp tiền của giao dịch: VNPAY, MOMO; NULL với giao dịch nội bộ và dữ liệu cũ.
ALTER TABLE `transactions` ADD COLUMN `payment_method` varchar(20) DEFAULT NULL AFTER `transaction_code`;
UPDATE `transactions` SET `payment_method` = 'VNPAY'
 WHERE `activity` = 'DEPOSIT' AND `transaction_code` IS NOT NULL AND `payment_method` IS NULL;
