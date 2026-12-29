package com.backend.controller;

import com.backend.dto.GuideDto.*;
import com.backend.dto.ResponseObject;
import com.backend.service.GuideService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class GuideController {
    private final GuideService service;

    @GetMapping("/guides")
    public ResponseObject<List<Summary>> published(@RequestHeader(value = "X-Lang", defaultValue = "vi") String language,
                                                    @RequestParam(required = false) Integer limit) {
        return ok(service.published(language, limit));
    }

    @GetMapping("/guides/{slug}")
    public ResponseObject<Article> article(@PathVariable String slug,
                                            @RequestHeader(value = "X-Lang", defaultValue = "vi") String language) {
        return ok(service.article(slug, language));
    }

    @GetMapping("/admin/guides")
    public ResponseObject<List<Summary>> adminList() {
        return ok(service.adminList());
    }

    @GetMapping("/admin/guides/{slug}")
    public ResponseObject<Edit> editor(@PathVariable String slug) {
        return ok(service.editor(slug));
    }

    @PostMapping("/admin/guides")
    public ResponseObject<String> create(@RequestBody Edit edit) {
        return ok(service.create(edit));
    }

    @PutMapping("/admin/guides/{slug}")
    public ResponseObject<String> update(@PathVariable String slug, @RequestBody Edit edit) {
        return ok(service.update(slug, edit));
    }

    private static <T> ResponseObject<T> ok(T data) {
        return ResponseObject.<T>builder().message("OK").status(200).data(data).build();
    }
}
