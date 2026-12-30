-- Ảnh bìa độc lập với ảnh đại diện và logo. Hồ sơ chưa chọn ảnh nhận NULL.
ALTER TABLE company ADD COLUMN cover_image VARCHAR(1024) NULL;
ALTER TABLE users ADD COLUMN cover_image VARCHAR(1024) NULL;
