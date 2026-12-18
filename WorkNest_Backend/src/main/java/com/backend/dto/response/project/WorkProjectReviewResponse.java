package com.backend.dto.response.project;

/**
 * Trạng thái đánh giá hai chiều của một dự án.
 *
 * @param myRole       vai trò của người gọi trong dự án: CLIENT, FREELANCER hoặc null (ADMIN chỉ xem)
 * @param canReview    true khi dự án đã COMPLETED và người gọi (client hoặc freelancer) chưa đánh giá
 * @param byClient     đánh giá client viết về freelancer (null nếu chưa có)
 * @param byFreelancer đánh giá freelancer viết về client (null nếu chưa có)
 */
public record WorkProjectReviewResponse(
        Long projectId,
        String projectStatus,
        Long freelancerJobId,
        String myRole,
        boolean canReview,
        Review byClient,
        Review byFreelancer) {

    public record Review(Long id, Float rating, String note) {
    }

    /** Body của POST /api/v1/work-projects/{id}/reviews. */
    public record Request(Float rating, String note) {
    }
}
