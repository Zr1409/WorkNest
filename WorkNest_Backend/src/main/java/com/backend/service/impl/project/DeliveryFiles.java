package com.backend.service.impl.project;

import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.service.chat.ChatAttachmentFiles;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.nio.file.Path;
import java.util.UUID;

/** Private files only. The original name never becomes part of a filesystem path. */
@Service
@Slf4j
public class DeliveryFiles {
    public static final long MAX_BYTES = 100L * 1024 * 1024;
    private final Path root;

    public DeliveryFiles(@Value("${worknest.delivery-dir:${file.upload.dir}/deliverables}") String directory) {
        root = Path.of(directory).toAbsolutePath().normalize();
    }

    public record Download(Resource resource, String name) {}

    private static String prefix(Long projectId, Long deliveryId, UUID key) {
        return "/api/v1/work-projects/" + projectId + "/deliverables/" + deliveryId + "/file/" + key + "#name=";
    }

    public String store(Long projectId, Long deliveryId, MultipartFile file) {
        if (file.getSize() > MAX_BYTES) throw new MaxUploadSizeExceededException(MAX_BYTES);
        ChatAttachmentFiles.requireSupportedFormat(file);
        String name = ChatAttachmentFiles.safeDisplayName(file.getOriginalFilename());
        // Reserve room for the URL prefix in file_url (1000 characters), keeping the extension.
        String encoded = URLEncoder.encode(name, StandardCharsets.UTF_8);
        UUID key = UUID.randomUUID();
        String prefix = prefix(projectId, deliveryId, key);
        while (prefix.length() + encoded.length() > 1000) {
            name = name.substring(name.offsetByCodePoints(0, 1));
            encoded = URLEncoder.encode(name, StandardCharsets.UTF_8);
        }
        Path destination = root.resolve(key.toString());
        try {
            Files.createDirectories(root);
            // CREATE_NEW ensures that rollback can only remove a file we created here.
            Files.createFile(destination);
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override public void afterCompletion(int status) {
                    if (status == STATUS_ROLLED_BACK) {
                        try {
                            Files.deleteIfExists(destination);
                        } catch (IOException e) {
                            log.warn("Unable to clean up rolled back delivery {}", deliveryId);
                        }
                    }
                }
            });
            try (var in = file.getInputStream(); var out = Files.newOutputStream(destination)) {
                if (in.transferTo(out) != file.getSize()) throw new BadRequestException("chat.attachmentInvalid");
            }
            return prefix + encoded;
        } catch (IOException e) {
            throw new UncheckedIOException("Could not store project delivery", e);
        }
    }

    public Download open(Long projectId, Long deliveryId, UUID key, String storedUrl) {
        String prefix = prefix(projectId, deliveryId, key);
        Path path = root.resolve(key.toString());
        if (storedUrl == null || !storedUrl.startsWith(prefix) || !Files.isRegularFile(path, LinkOption.NOFOLLOW_LINKS)) {
            throw new NotFoundException("error.path.notFound");
        }
        String name = URLDecoder.decode(storedUrl.substring(prefix.length()), StandardCharsets.UTF_8);
        return new Download(new FileSystemResource(path), ChatAttachmentFiles.safeDisplayName(name));
    }
}
