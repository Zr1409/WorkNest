package com.backend.service;

import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;

/** Quy tắc an toàn cho file CV, dùng chung cho lưu trữ cục bộ và Cloudinary. */
public final class CvFiles {

    public static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final byte[] PDF_MAGIC = "%PDF-".getBytes(StandardCharsets.US_ASCII);
    private static final String CLOUDINARY_HOST = "res.cloudinary.com";

    private CvFiles() {
    }

    /** Không tin tên file hay content type do trình duyệt gửi: đọc byte đầu của file. */
    public static void requirePdf(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BadRequestException("cv.pdfOnly");
        if (file.getSize() > MAX_BYTES) throw new BadRequestException("cv.tooLarge");
        try (InputStream in = file.getInputStream()) {
            if (!Arrays.equals(in.readNBytes(PDF_MAGIC.length), PDF_MAGIC)) throw new BadRequestException("cv.pdfOnly");
        } catch (IOException e) {
            throw new BadRequestException("cv.pdfOnly");
        }
    }

    /** Tên hiển thị của CV: bỏ thư mục và ký tự điều khiển, vừa cột varchar(255). */
    public static String displayName(String original) {
        String name = original == null ? "" : original.replace('\\', '/');
        name = name.substring(name.lastIndexOf('/') + 1).replaceAll("\\p{Cntrl}", "").trim();
        if (name.isEmpty()) name = "CV.pdf";
        return name.length() > 255 ? name.substring(0, 255) : name;
    }

    /** Đường dẫn luôn nằm trong thư mục lưu CV. */
    public static Path inside(String root, String name) {
        if (name == null || name.isBlank()) throw new NotFoundException("cv.notFound");
        Path base = Paths.get(root).toAbsolutePath().normalize();
        Path file;
        try {
            file = base.resolve(name).normalize();
        } catch (java.nio.file.InvalidPathException e) {
            throw new NotFoundException("cv.notFound");
        }
        if (!file.startsWith(base) || file.equals(base)) throw new NotFoundException("cv.notFound");
        return file;
    }

    /** Server chỉ tải file từ Cloudinary qua HTTPS, không tải hộ địa chỉ khác. */
    public static URI cloudinaryUri(String value) {
        try {
            URI uri = URI.create(value);
            if ("https".equalsIgnoreCase(uri.getScheme()) && CLOUDINARY_HOST.equalsIgnoreCase(uri.getHost())
                    && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443)) {
                return uri;
            }
        } catch (IllegalArgumentException | NullPointerException ignored) {
            // địa chỉ hỏng: coi như không có file
        }
        throw new NotFoundException("cv.notFound");
    }
}
