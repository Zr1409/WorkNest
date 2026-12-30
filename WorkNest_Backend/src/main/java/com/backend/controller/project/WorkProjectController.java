package com.backend.controller.project;

import com.backend.dto.ResponseObject;
import com.backend.dto.request.project.WorkProjectDTORequest.*;
import com.backend.dto.response.project.WorkProjectDTOResponse.*;
import com.backend.enums.WorkProjectStatus;
import com.backend.service.intf.project.WorkProjectService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

/**
 * API dự án thực tế giữa Client và Freelancer.
 * Mọi endpoint yêu cầu đăng nhập (kiểm tra trong service) và chỉ người tham gia dự án/Admin được truy cập.
 */
@RestController
@RequestMapping("/api/v1/work-projects")
@RequiredArgsConstructor
@Tag(name = "Work projects", description = "Dự án thực tế và vòng đời dự án")
public class WorkProjectController {

    private final WorkProjectService service;

    private static <T> ResponseEntity<ResponseObject<T>> ok(String message, T data) {
        return ResponseEntity.ok(ResponseObject.<T>builder().message(message).status(200).data(data).build());
    }

    @GetMapping
    @Operation(summary = "Danh sách dự án của tôi (Client: dự án đã tạo; Freelancer: dự án được giao; Admin: tất cả)")
    public ResponseEntity<ResponseObject<PageResponse<WorkProjectResponse>>> listMine(
            @RequestParam(required = false) List<WorkProjectStatus> status,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        return ok("OK", service.listMine(status, keyword, page, size));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> detail(@PathVariable Long id) {
        return ok("OK", service.getDetail(id));
    }

    @PostMapping
    @Operation(summary = "Client tạo dự án từ hồ sơ ứng tuyển đã duyệt")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> create(@Valid @RequestBody CreateRequest req) {
        WorkProjectDetailResponse data = service.create(req);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ResponseObject.<WorkProjectDetailResponse>builder().message("Đã tạo dự án").status(201).data(data).build());
    }

    @PutMapping("/{id}")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> update(@PathVariable Long id,
                                                                             @Valid @RequestBody UpdateRequest req) {
        return ok("Đã cập nhật dự án", service.update(id, req));
    }

    @PatchMapping("/{id}/progress")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> progress(@PathVariable Long id,
                                                                               @Valid @RequestBody ProgressRequest req) {
        return ok("Đã cập nhật tiến độ", service.updateProgress(id, req));
    }

    @PostMapping("/{id}/start")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> start(@PathVariable Long id) {
        return ok("Dự án đã bắt đầu", service.start(id));
    }

    @PostMapping("/{id}/pause")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> pause(@PathVariable Long id,
                                                                            @Valid @RequestBody(required = false) ReasonRequest req) {
        return ok("Dự án đã tạm dừng", service.pause(id, req));
    }

    @PostMapping("/{id}/resume")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> resume(@PathVariable Long id) {
        return ok("Dự án đã tiếp tục", service.resume(id));
    }

    @PostMapping("/{id}/submit")
    @Operation(summary = "Freelancer gửi nghiệm thu")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> submit(@PathVariable Long id,
                                                                             @Valid @RequestBody(required = false) ReasonRequest req) {
        return ok("Đã gửi yêu cầu nghiệm thu", service.submitForAcceptance(id, req));
    }

    @PostMapping("/{id}/accept")
    @Operation(summary = "Client nghiệm thu và hoàn thành dự án")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> accept(@PathVariable Long id,
                                                                             @Valid @RequestBody(required = false) ReasonRequest req) {
        return ok("Dự án đã hoàn thành", service.accept(id, req));
    }

    @PostMapping("/{id}/request-revision")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> requestRevision(@PathVariable Long id,
                                                                                      @Valid @RequestBody ReasonRequest req) {
        return ok("Đã yêu cầu chỉnh sửa", service.requestRevision(id, req));
    }

    @PostMapping("/{id}/cancel")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> cancel(@PathVariable Long id,
                                                                             @Valid @RequestBody ReasonRequest req) {
        return ok("Dự án đã hủy", service.cancel(id, req));
    }

    @PostMapping("/{id}/extensions")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> requestExtension(@PathVariable Long id,
                                                                                       @Valid @RequestBody ExtensionRequest req) {
        return ok("Đã gửi yêu cầu gia hạn", service.requestExtension(id, req));
    }

    @PostMapping("/{id}/extensions/{extensionId}/decision")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> decideExtension(@PathVariable Long id,
                                                                                      @PathVariable Long extensionId,
                                                                                      @Valid @RequestBody DecisionRequest req) {
        return ok("Đã xử lý yêu cầu gia hạn", service.decideExtension(id, extensionId, req));
    }

    @PostMapping("/{id}/milestones")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> addMilestone(@PathVariable Long id,
                                                                                   @Valid @RequestBody MilestoneRequest req) {
        return ok("Đã thêm milestone", service.addMilestone(id, req));
    }

    @PostMapping("/{id}/tasks")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> addTask(@PathVariable Long id,
                                                                              @Valid @RequestBody TaskRequest req) {
        return ok("Đã thêm công việc", service.addTask(id, req));
    }

    @PatchMapping("/{id}/tasks/{taskId}/status")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> taskStatus(@PathVariable Long id,
                                                                                 @PathVariable Long taskId,
                                                                                 @Valid @RequestBody TaskStatusRequest req) {
        return ok("Đã cập nhật công việc", service.updateTaskStatus(id, taskId, req));
    }

    @PostMapping("/{id}/deliverables")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> submitDeliverable(@PathVariable Long id,
                                                                                        @Valid @RequestBody DeliverableRequest req) {
        return ok("Đã nộp sản phẩm", service.submitDeliverable(id, req));
    }

    @PostMapping(value = "/{id}/deliverables", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> submitWithFile(
            @PathVariable Long id, @Valid @RequestPart("data") DeliverableRequest req,
            @RequestPart("file") MultipartFile file) {
        return ok("Đã nộp sản phẩm", service.submitDeliverable(id, req, file));
    }

    @GetMapping("/{id}/deliverables/{deliverableId}/file/{key}")
    public ResponseEntity<Resource> download(@PathVariable Long id, @PathVariable Long deliverableId,
                                             @PathVariable UUID key) {
        var download = service.downloadDeliverable(id, deliverableId, key);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
                        .filename(download.name(), StandardCharsets.UTF_8).build().toString())
                .body(download.resource());
    }

    @PostMapping("/{id}/deliverables/{deliverableId}/review")
    public ResponseEntity<ResponseObject<WorkProjectDetailResponse>> reviewDeliverable(@PathVariable Long id,
                                                                                        @PathVariable Long deliverableId,
                                                                                        @Valid @RequestBody DeliverableReviewRequest req) {
        return ok("Đã nghiệm thu sản phẩm", service.reviewDeliverable(id, deliverableId, req));
    }
}
