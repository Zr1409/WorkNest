package com.backend.service.chat;

import com.backend.exception.BadRequestException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ChatAttachmentFilesTest {

    @Test
    void acceptsZipWithZipSignature() {
        byte[] zipHeader = {'P', 'K', 0x03, 0x04, 0x14, 0x00, 0x00, 0x00};
        MockMultipartFile file = new MockMultipartFile("file", "worknest-notes.zip", "application/zip", zipHeader);

        assertEquals("zip", ChatAttachmentFiles.requireSupported(file));
    }

    @Test
    void rejectsExecutableRenamedAsZip() {
        byte[] executable = {0x4D, 0x5A, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00};
        MockMultipartFile file = new MockMultipartFile("file", "program.zip", "application/zip", executable);

        assertThrows(BadRequestException.class, () -> ChatAttachmentFiles.requireSupported(file));
    }

    @Test
    void rejectsUnsupportedExtensionAndOversizedFile() {
        MockMultipartFile unsupported = new MockMultipartFile("file", "notes.exe", "application/octet-stream", new byte[]{1});
        assertThrows(BadRequestException.class, () -> ChatAttachmentFiles.requireSupported(unsupported));

        byte[] oversized = new byte[(int) ChatAttachmentFiles.MAX_BYTES + 1];
        oversized[0] = 'P'; oversized[1] = 'K'; oversized[2] = 3; oversized[3] = 4;
        MockMultipartFile tooLarge = new MockMultipartFile("file", "large.zip", "application/zip", oversized);
        assertThrows(BadRequestException.class, () -> ChatAttachmentFiles.requireSupported(tooLarge));
    }

    @Test
    void acceptsUtf8TextAndSanitizesDisplayName() {
        MockMultipartFile file = new MockMultipartFile("file", "notes.csv", "text/csv", "name,value\n".getBytes(StandardCharsets.UTF_8));
        assertEquals("csv", ChatAttachmentFiles.requireSupported(file));
        assertEquals("my_notes.zip", ChatAttachmentFiles.safeDisplayName("../my_notes.zip"));
    }
}
