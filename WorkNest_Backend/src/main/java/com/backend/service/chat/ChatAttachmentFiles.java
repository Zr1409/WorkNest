package com.backend.service.chat;

import com.backend.exception.BadRequestException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.Locale;
import java.util.Set;

/** File type checks shared by direct messages and project deliveries. */
public final class ChatAttachmentFiles {

    public static final long MAX_BYTES = 10L * 1024 * 1024;
    private static final Set<String> ALLOWED_EXTENSIONS = Set.of(
            "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx",
            "zip", "rar", "7z", "txt", "csv");
    private static final byte[] PDF = { '%', 'P', 'D', 'F', '-' };
    private static final byte[] OLE = { (byte) 0xD0, (byte) 0xCF, 0x11, (byte) 0xE0,
            (byte) 0xA1, (byte) 0xB1, 0x1A, (byte) 0xE1 };

    private ChatAttachmentFiles() { }

    /** Checks both the allow-listed extension and the file signature where the format has one. */
    public static String requireSupported(MultipartFile file) {
        if (file != null && file.getSize() > MAX_BYTES) throw new BadRequestException("chat.attachmentTooLarge");
        return requireSupportedFormat(file);
    }

    public static String requireSupportedFormat(MultipartFile file) {
        if (file == null || file.isEmpty()) throw new BadRequestException("chat.attachmentInvalid");

        String originalName = file.getOriginalFilename();
        if (originalName == null) throw new BadRequestException("chat.attachmentInvalid");
        String name = originalName.replace('\\', '/');
        name = name.substring(name.lastIndexOf('/') + 1);
        int dot = name.lastIndexOf('.');
        if (dot <= 0 || dot == name.length() - 1) throw new BadRequestException("chat.attachmentInvalid");
        String extension = name.substring(dot + 1).toLowerCase(Locale.ROOT);
        if (!ALLOWED_EXTENSIONS.contains(extension)) throw new BadRequestException("chat.attachmentInvalid");

        try (InputStream input = file.getInputStream()) {
            byte[] header = input.readNBytes(8);
            if (!signatureMatches(extension, header)) throw new BadRequestException("chat.attachmentInvalid");
            if ((extension.equals("txt") || extension.equals("csv")) && containsNullByte(header)) {
                throw new BadRequestException("chat.attachmentInvalid");
            }
        } catch (IOException e) {
            throw new BadRequestException("chat.attachmentInvalid");
        }
        return extension;
    }

    /** Makes a URL-safe display name while preserving its extension. */
    public static String safeDisplayName(String originalName) {
        String name = originalName == null ? "file" : originalName.replace('\\', '/');
        name = name.substring(name.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}/\\\\]", "_");
        name = name.replaceAll("[^\\p{L}\\p{N}._ -]", "_").trim();
        if (name.isBlank() || name.equals(".") || name.equals("..")) name = "file";
        return name.length() > 120 ? name.substring(name.length() - 120) : name;
    }

    private static boolean signatureMatches(String extension, byte[] header) {
        return switch (extension) {
            case "pdf" -> startsWith(header, PDF);
            case "doc", "xls", "ppt" -> startsWith(header, OLE);
            case "docx", "xlsx", "pptx", "zip" -> isZip(header);
            case "rar" -> startsWith(header, new byte[]{'R', 'a', 'r', '!', 0x1A, 0x07})
                    && (header.length < 7 || header[6] == 0x00 || header[6] == 0x01);
            case "7z" -> startsWith(header, new byte[]{'7', 'z', (byte) 0xBC, (byte) 0xAF, 0x27, 0x1C});
            case "txt", "csv" -> header.length > 0 && !containsNullByte(header);
            default -> false;
        };
    }

    private static boolean isZip(byte[] header) {
        return startsWith(header, new byte[]{'P', 'K', 0x03, 0x04})
                || startsWith(header, new byte[]{'P', 'K', 0x05, 0x06})
                || startsWith(header, new byte[]{'P', 'K', 0x07, 0x08});
    }

    private static boolean startsWith(byte[] value, byte[] prefix) {
        if (value.length < prefix.length) return false;
        for (int i = 0; i < prefix.length; i++) if (value[i] != prefix[i]) return false;
        return true;
    }

    private static boolean containsNullByte(byte[] value) {
        for (byte b : value) if (b == 0) return true;
        return false;
    }
}
