package com.backend.service.impl.project;

import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.service.chat.ChatAttachmentFiles;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DeliveryFilesTest {
    @TempDir Path root;

    @Test
    void streamsExactly100MiBAndCleansUpOnRollback() throws Exception {
        var storage = new DeliveryFiles(root.toString());
        var input = root.resolve("input.pdf");
        try (var out = new java.io.RandomAccessFile(input.toFile(), "rw")) {
            out.writeBytes("%PDF-1.5");
            out.setLength(100L * 1024 * 1024);
        }
        var file = mock(MultipartFile.class);
        when(file.getSize()).thenReturn(Files.size(input));
        when(file.getOriginalFilename()).thenReturn("../Đồ án.pdf");
        when(file.getInputStream()).thenAnswer(inv -> Files.newInputStream(input));
        assertThrows(BadRequestException.class, () -> ChatAttachmentFiles.requireSupported(file));
        TransactionSynchronizationManager.initSynchronization();
        try {
            String url = storage.store(5L, 8L, file);
            UUID key = UUID.fromString(url.substring(url.lastIndexOf('/') + 1, url.indexOf('#')));
            var download = storage.open(5L, 8L, key, url);
            assertEquals("Đồ án.pdf", download.name());
            assertEquals(-1L, Files.mismatch(input, download.resource().getFile().toPath()));
            verify(file, never()).getBytes();
            assertThrows(NotFoundException.class, () -> storage.open(5L, 9L, key, url));
            assertThrows(NotFoundException.class, () -> storage.open(5L, 8L, key, "https://example.org"));
            TransactionSynchronizationManager.getSynchronizations().forEach(
                    sync -> sync.afterCompletion(TransactionSynchronization.STATUS_ROLLED_BACK));
            assertFalse(download.resource().exists());
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
    }

    @Test
    void rejectsOversizeAndInvalidFiles() {
        var storage = new DeliveryFiles(root.toString());
        var file = mock(MultipartFile.class);
        when(file.getSize()).thenReturn(100L * 1024 * 1024 + 1);
        assertThrows(MaxUploadSizeExceededException.class, () -> storage.store(5L, 8L, file));
        var invalid = new MockMultipartFile("file", "a.pdf", "application/pdf", new byte[]{1});
        assertThrows(BadRequestException.class, () -> storage.store(5L, 8L, invalid));
    }
}
