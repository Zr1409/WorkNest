package com.backend.service;

import com.backend.exception.BadRequestException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Quy tắc cho ảnh tải lên kho dùng chung. */
public final class ImageFiles {

    public static final long MAX_BYTES = 10L * 1024 * 1024;
    private static final String DEFAULT_FOLDER = "worknest_images";
    private static final String CV_FOLDER = "worknest_cvpdf";

    private ImageFiles() {
    }

    /** Không nhận SVG và PDF: chỉ ảnh điểm, nhận dạng bằng byte đầu. */
    public static void requireImage(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BadRequestException("image.invalid");
        if (file.getSize() > MAX_BYTES) throw new BadRequestException("upload.tooLarge");
        byte[] head;
        try (InputStream in = file.getInputStream()) {
            head = in.readNBytes(12);
        } catch (IOException e) {
            throw new BadRequestException("image.invalid");
        }
        String h = new String(head, StandardCharsets.ISO_8859_1);
        boolean ok = h.startsWith("\u0089PNG")
                || h.startsWith("\u00ff\u00d8\u00ff")
                || h.startsWith("GIF8")
                || h.startsWith("RIFF") && h.endsWith("WEBP")
                || h.length() == 12 && h.startsWith("ftypavi", 4);
        if (!ok) throw new BadRequestException("image.invalid");
    }

    /** Chuỗi rỗng gỡ ảnh bìa. Chỉ chấp nhận ảnh Cloudinary hoặc ảnh mẫu nội bộ. */
    public static String cover(String value) {
        if (value == null || value.isBlank()) return null;
        if (value.length() > 1024 || value.contains("..")
                || !(value.matches("/assets/worknest/[a-zA-Z0-9_/-]+\\.webp")
                || value.matches("https://res\\.cloudinary\\.com/[\\w-]+/image/upload/[\\p{L}\\p{N}_/%.~-]+\\.(?:jpg|jpeg|png|webp)"))) {
            throw new BadRequestException("image.invalid");
        }
        return value;
    }

    /** Thư mục do trình duyệt gửi không được trỏ vào kho CV hay ra ngoài. */
    public static String folder(String requested) {
        if (requested == null || !requested.matches("[A-Za-z0-9_-]{1,64}(/[A-Za-z0-9_-]{1,64}){0,2}")
                || requested.toLowerCase(java.util.Locale.ROOT).startsWith(CV_FOLDER)) {
            return DEFAULT_FOLDER;
        }
        return requested;
    }
}
