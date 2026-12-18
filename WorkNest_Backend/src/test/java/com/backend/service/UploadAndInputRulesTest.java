package com.backend.service;

import com.backend.dto.request.account.client.SoldPackageDTORequest;
import com.backend.dto.request.project.WorkProjectDTORequest.DeliverableRequest;
import com.backend.enums.TypePackage;
import com.backend.exception.BadRequestException;
import com.backend.service.impl.account.client.SoldPackageServiceImpl;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import static org.junit.jupiter.api.Assertions.*;

/** Hồi quy: kho ảnh dùng chung, link bàn giao, mua lại gói miễn phí. */
class UploadAndInputRulesTest {

    private static MockMultipartFile file(byte[] bytes) {
        return new MockMultipartFile("file", "a.png", "image/png", bytes);
    }

    @Test
    void onlyRasterImagesAreAccepted() {
        assertDoesNotThrow(() -> ImageFiles.requireImage(file(new byte[]{(byte) 0x89, 'P', 'N', 'G', 13, 10, 26, 10})));
        assertDoesNotThrow(() -> ImageFiles.requireImage(file(new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0})));
        assertDoesNotThrow(() -> ImageFiles.requireImage(file("RIFF1234WEBP".getBytes())));
        assertDoesNotThrow(() -> ImageFiles.requireImage(file("1234ftypavif".getBytes())));
        for (String bad : new String[]{"<svg onload=x>", "%PDF-1.7", "<html>"}) {
            assertThrows(BadRequestException.class, () -> ImageFiles.requireImage(file(bad.getBytes())), bad);
        }
    }

    @Test
    void callerCannotWriteIntoTheCvFolder() {
        for (String bad : new String[]{"worknest_cvPDF", "worknest_cvPDF/x", "../x", "/root", ""}) {
            assertEquals("worknest_images", ImageFiles.folder(bad), bad);
        }
        assertEquals("portfolio", ImageFiles.folder("portfolio"));
    }

    @Test
    void deliverableLinkMustBeHttp() {
        Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
        for (String ok : new String[]{null, "", "https://example.com/file.zip", "HTTP://example.com/a"}) {
            assertTrue(validator.validate(new DeliverableRequest("Bản giao", ok, null, null)).isEmpty(), String.valueOf(ok));
        }
        for (String bad : new String[]{"javascript:alert(1)", "data:text/html,x", "file:///etc/passwd"}) {
            assertFalse(validator.validate(new DeliverableRequest("Bản giao", bad, null, null)).isEmpty(), bad);
        }
    }

    @Test
    void freePlanCannotBeBoughtAgain() {
        SoldPackageDTORequest request = new SoldPackageDTORequest();
        request.setClientId(1L);
        request.setTypePackage(TypePackage.NORMAL);
        SoldPackageServiceImpl service = new SoldPackageServiceImpl(null, null, null, null, null);
        assertThrows(BadRequestException.class, () -> service.create(request));
    }
}
