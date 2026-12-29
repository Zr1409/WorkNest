package com.backend.service;

import com.backend.dto.GuideDto.*;
import com.backend.exception.BadRequestException;
import com.backend.repository.GuideRepository;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GuideServiceTest {
    private final GuideRepository repository = mock(GuideRepository.class);
    private final GuideService service = new GuideService(repository);

    @Test
    void validatesBeforeWriting() {
        var content = new Content("Tiêu đề", "Mô tả", List.of(new Section("Phần 1", "Nội dung")));
        for (Edit invalid : List.of(
                new Edit("invalid", "guideApply", true, null, Map.of("vi", content)),
                new Edit("all", "http://example.org/image", true, null, Map.of("vi", content)),
                new Edit("all", "guideScope", true, null, Map.of("en", content)),
                new Edit("all", "guideScope", true, null, Map.of("vi", new Content("A", "B", List.of()))),
                new Edit("all", "guideScope", true, null, Map.of("vi", new Content("A", "B",
                        List.of(new Section("Heading", "  "))))))) {
            assertThrows(BadRequestException.class, () -> service.create(invalid));
        }
        assertThrows(BadRequestException.class, () -> service.published("vi", 0));
        assertThrows(BadRequestException.class, () -> service.published("vi", 101));
        verifyNoInteractions(repository);
    }

    @Test
    void slugsFitCommunityTargetsAndReadingTimeScales() {
        assertTrue(GuideService.slug("Đăng tin ".repeat(20)).matches("dang-tin-[a-z0-9-]{1,51}"));
        assertTrue(GuideService.slug("工作").startsWith("cam-nang-"));
        assertEquals(3, GuideService.minutes(new Content("A", "B", List.of(new Section("C", "từ ".repeat(600))))));
    }
}
