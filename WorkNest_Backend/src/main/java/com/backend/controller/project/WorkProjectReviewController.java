package com.backend.controller.project;

import com.backend.dto.ResponseObject;
import com.backend.dto.response.project.WorkProjectReviewResponse;
import com.backend.service.impl.project.WorkProjectReviewService;
import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Đánh giá client ⇄ freelancer sau khi dự án hoàn thành. */
@RestController
@RequestMapping("/api/v1/work-projects/{id}/reviews")
@RequiredArgsConstructor
public class WorkProjectReviewController {

    private final WorkProjectReviewService service;

    @GetMapping
    @Operation(summary = "Trạng thái đánh giá của dự án (ai đã đánh giá, tôi còn được đánh giá không)")
    public ResponseEntity<ResponseObject<WorkProjectReviewResponse>> get(@PathVariable Long id) {
        return ok("OK", service.get(id));
    }

    @PostMapping
    @Operation(summary = "Client đánh giá freelancer hoặc freelancer đánh giá client (dự án phải COMPLETED, mỗi bên 1 lần)")
    public ResponseEntity<ResponseObject<WorkProjectReviewResponse>> review(@PathVariable Long id,
                                                                            @RequestBody WorkProjectReviewResponse.Request req) {
        return ok("Đánh giá thành công", service.review(id, req));
    }

    private static <T> ResponseEntity<ResponseObject<T>> ok(String message, T data) {
        return ResponseEntity.ok(ResponseObject.<T>builder().message(message).status(200).data(data).build());
    }
}
