package com.backend.service.intf.project;

import com.backend.dto.request.project.WorkProjectDTORequest.*;
import com.backend.dto.response.project.WorkProjectDTOResponse.*;
import com.backend.enums.WorkProjectStatus;
import com.backend.service.impl.project.DeliveryFiles;
import org.springframework.web.multipart.MultipartFile;

import java.util.Collection;
import java.util.UUID;

/**
 * Nghiệp vụ dự án thực tế giữa Client và Freelancer (dùng chung cho cả hai vai trò; Admin xem tất cả).
 * Cài đặt: {@link com.backend.service.impl.project.WorkProjectServiceImpl}.
 */
public interface WorkProjectService {

    /** Client: dự án đã tạo; Freelancer: dự án được giao; Admin: tất cả. */
    PageResponse<WorkProjectResponse> listMine(Collection<WorkProjectStatus> statuses, String keyword, int page, int size);

    WorkProjectDetailResponse getDetail(Long id);

    WorkProjectDetailResponse create(CreateRequest req);

    WorkProjectDetailResponse update(Long id, UpdateRequest req);

    WorkProjectDetailResponse updateProgress(Long id, ProgressRequest req);

    WorkProjectDetailResponse start(Long id);

    WorkProjectDetailResponse pause(Long id, ReasonRequest req);

    WorkProjectDetailResponse resume(Long id);

    WorkProjectDetailResponse submitForAcceptance(Long id, ReasonRequest req);

    WorkProjectDetailResponse accept(Long id, ReasonRequest req);

    WorkProjectDetailResponse requestRevision(Long id, ReasonRequest req);

    WorkProjectDetailResponse cancel(Long id, ReasonRequest req);

    WorkProjectDetailResponse requestExtension(Long id, ExtensionRequest req);

    WorkProjectDetailResponse decideExtension(Long id, Long extensionId, DecisionRequest req);

    WorkProjectDetailResponse addMilestone(Long id, MilestoneRequest req);

    WorkProjectDetailResponse addTask(Long id, TaskRequest req);

    WorkProjectDetailResponse updateTaskStatus(Long id, Long taskId, TaskStatusRequest req);

    WorkProjectDetailResponse submitDeliverable(Long id, DeliverableRequest req);

    WorkProjectDetailResponse submitDeliverable(Long id, DeliverableRequest req, MultipartFile file);

    DeliveryFiles.Download downloadDeliverable(Long id, Long deliverableId, UUID key);

    WorkProjectDetailResponse reviewDeliverable(Long id, Long deliverableId, DeliverableReviewRequest req);
}
