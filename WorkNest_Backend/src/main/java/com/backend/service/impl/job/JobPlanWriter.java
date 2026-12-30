package com.backend.service.impl.job;

import com.backend.dto.request.job.JobPlanDTORequest;
import com.backend.dto.request.job.JobPlanDTORequest.Details;
import com.backend.entity.child.job.Job;
import com.backend.entity.child.job.JobMilestone;
import com.backend.entity.child.job.JobScreeningQuestion;
import com.backend.exception.BadRequestException;
import com.backend.repository.JobMilestoneRepository;
import com.backend.repository.JobScreeningQuestionRepository;
import com.backend.repository.JobRepository;
import com.backend.repository.WorkProjectRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Objects;

/**
 * Ghi phần "chi tiết như thực tế" của tin tuyển dụng (hình thức, địa điểm, cấp độ, mô tả trách nhiệm,
 * mốc dự kiến, câu hỏi sàng lọc...) khi client đăng mới hoặc cập nhật.
 *
 * <p>Quy ước: danh sách mốc/câu hỏi = {@code null} nghĩa là "không đổi"; danh sách rỗng nghĩa là "xóa hết".
 * Mọi lời gọi phải nằm trong transaction của service gọi nó.
 */
@Component
@RequiredArgsConstructor
public class JobPlanWriter {

    private final JobRepository jobRepository;
    private final JobMilestoneRepository jobMilestoneRepository;
    private final JobScreeningQuestionRepository jobScreeningQuestionRepository;
    private final WorkProjectRepository workProjectRepository;

    /** Giữ nguyên các cam kết đã sao chép sang dự án. Danh sách null giữ kế hoạch hiện có. */
    public void validateUpdate(Job job, com.backend.dto.request.job.JobDetailDTORequest request) {
        var min = request.getFromPrice();
        var max = request.getToPrice();
        validate(request, min, max);
        var before = milestonesOf(job.getId());
        var after = request.getMilestonePlan();
        if (after == null) PaymentPlan.resolve(before, min, max);
        if (!workProjectRepository.existsByJob_IdAndDeletedAtIsNull(job.getId())) return;
        if (after == null) after = before;
        String message = "Tin đã có dự án. Vui lòng giữ nguyên ngân sách và các mốc thanh toán đã chốt.";
        if (min.compareTo(job.getFromPrice()) != 0 || max.compareTo(job.getToPrice()) != 0
                || before.size() != after.size()) throw new BadRequestException(message);
        for (int i = 0; i < before.size(); i++) {
            var a = before.get(i);
            var b = after.get(i);
            if (!Objects.equals(a.getTitle(), b.getTitle().trim()) || !Objects.equals(a.getPercent(), b.getPercent())
                    || !Objects.equals(a.getDurationDays(), b.getDurationDays())
                    || !Objects.equals(blankToNull(a.getDescription()), blankToNull(b.getDescription()))
                    || a.getAmount() == null || a.getAmount().compareTo(b.getAmount()) != 0) {
                throw new BadRequestException(message);
            }
        }
        request.setMilestonePlan(null); // Không tạo lại ID các mốc khi chỉ sửa mô tả tin.
    }

    /** Kiểm tra dữ liệu; sai → 400 kèm thông báo tiếng Việt. */
    public void validate(Details d, java.math.BigDecimal fromPrice, java.math.BigDecimal toPrice) {
        if (d.getHiresNeeded() != null && d.getHiresNeeded() < 1) {
            throw new BadRequestException("Số người cần tuyển tối thiểu là 1.");
        }
        if (d.getWeeklyHours() != null && (d.getWeeklyHours() < 1 || d.getWeeklyHours() > 168)) {
            throw new BadRequestException("Số giờ mỗi tuần phải từ 1 đến 168.");
        }
        if (d.getExpectedDurationDays() != null && d.getExpectedDurationDays() < 1) {
            throw new BadRequestException("Thời lượng dự kiến tối thiểu 1 ngày.");
        }
        parseDate(d.getExpectedStart());

        List<JobPlanDTORequest.Milestone> ms = d.getMilestonePlan();
        if (ms != null) {
            if (ms.size() > JobPlanDTORequest.MAX_MILESTONES) {
                throw new BadRequestException("Tối đa " + JobPlanDTORequest.MAX_MILESTONES + " mốc.");
            }
            for (JobPlanDTORequest.Milestone m : ms) {
                if (m == null || m.getTitle() == null || m.getTitle().isBlank()) {
                    throw new BadRequestException("Mỗi mốc cần có tên.");
                }
                if (m.getDurationDays() != null && m.getDurationDays() < 1) {
                    throw new BadRequestException("Thời lượng mỗi mốc tối thiểu 1 ngày.");
                }
            }
        }
        PaymentPlan.resolve(ms, fromPrice, toPrice);
        List<JobPlanDTORequest.Question> qs = d.getScreeningQuestions();
        if (qs != null) {
            if (qs.size() > JobPlanDTORequest.MAX_QUESTIONS) {
                throw new BadRequestException("Tối đa " + JobPlanDTORequest.MAX_QUESTIONS + " câu hỏi.");
            }
            for (JobPlanDTORequest.Question q : qs) {
                if (q == null || q.getQuestion() == null || q.getQuestion().isBlank()) {
                    throw new BadRequestException("Câu hỏi sàng lọc không được để trống.");
                }
            }
        }
    }

    /** Chép các trường chi tiết vào entity (trước khi lưu). */
    public void applyFields(Job job, Details d) {
        // work_mode NOT NULL trong DB (mặc định REMOTE): tin kiểu cũ không gửi trường này
        job.setWorkMode(d.getWorkMode() != null ? d.getWorkMode() : com.backend.enums.WorkMode.REMOTE);
        job.setLocation(blankToNull(d.getLocation()));
        job.setExperienceLevel(d.getExperienceLevel());
        job.setHiresNeeded(d.getHiresNeeded() != null ? d.getHiresNeeded() : 1);
        job.setWeeklyHours(d.getWeeklyHours());
        LocalDate start = parseDate(d.getExpectedStart());
        job.setExpectedStartDate(start == null ? null : Date.from(start.atStartOfDay(ZoneId.systemDefault()).toInstant()));
        job.setExpectedDurationDays(d.getExpectedDurationDays());
        job.setResponsibilities(blankToNull(d.getResponsibilities()));
        job.setRequirements(blankToNull(d.getRequirements()));
        job.setDeliverables(blankToNull(d.getDeliverables()));
        job.setAcceptanceCriteria(blankToNull(d.getAcceptanceCriteria()));
        job.setBenefits(blankToNull(d.getBenefits()));
    }

    /** Sau khi job đã có id: tạo mã tin (nếu chưa có) và thay danh sách mốc / câu hỏi. */
    public void afterSave(Job saved, Details d) {
        if (saved.getCode() == null || saved.getCode().isBlank()) {
            int year = LocalDate.now().getYear();
            saved.setCode(String.format("JOB-%d-%06d", year, saved.getId()));
            jobRepository.save(saved);
        }
        if (d.getMilestonePlan() != null) {
            jobMilestoneRepository.deleteAll(jobMilestoneRepository.findByJob_IdOrderBySortOrderAscIdAsc(saved.getId()));
            List<JobMilestone> rows = new ArrayList<>();
            int order = 1;
            for (JobPlanDTORequest.Milestone m : d.getMilestonePlan()) {
                JobMilestone row = new JobMilestone();
                row.setJob(saved);
                row.setSortOrder(order++);
                row.setTitle(m.getTitle().trim());
                row.setDescription(blankToNull(m.getDescription()));
                row.setPercent(m.getPercent());
                row.setAmount(m.getAmount());
                row.setDurationDays(m.getDurationDays());
                rows.add(row);
            }
            jobMilestoneRepository.saveAll(rows);
        }
        if (d.getScreeningQuestions() != null) {
            jobScreeningQuestionRepository.deleteAll(
                    jobScreeningQuestionRepository.findByJob_IdOrderBySortOrderAscIdAsc(saved.getId()));
            List<JobScreeningQuestion> rows = new ArrayList<>();
            int order = 1;
            for (JobPlanDTORequest.Question q : d.getScreeningQuestions()) {
                JobScreeningQuestion row = new JobScreeningQuestion();
                row.setJob(saved);
                row.setSortOrder(order++);
                row.setQuestion(q.getQuestion().trim());
                row.setRequired(!Objects.equals(q.getRequired(), Boolean.FALSE));
                rows.add(row);
            }
            jobScreeningQuestionRepository.saveAll(rows);
        }
    }

    /** Dữ liệu hiện có để nạp vào form sửa tin. */
    public List<JobPlanDTORequest.Milestone> milestonesOf(Long jobId) {
        return jobMilestoneRepository.findByJob_IdOrderBySortOrderAscIdAsc(jobId).stream()
                .map(m -> new JobPlanDTORequest.Milestone(m.getTitle(), m.getDescription(), m.getPercent(),
                        m.getAmount(), m.getDurationDays()))
                .toList();
    }

    public List<JobPlanDTORequest.Question> questionsOf(Long jobId) {
        return jobScreeningQuestionRepository.findByJob_IdOrderBySortOrderAscIdAsc(jobId).stream()
                .map(q -> new JobPlanDTORequest.Question(q.getQuestion(), q.getRequired()))
                .toList();
    }

    public static String formatDate(Date date) {
        return date == null ? null : date.toInstant().atZone(ZoneId.systemDefault()).toLocalDate().toString();
    }

    private static LocalDate parseDate(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException e) {
            throw new BadRequestException("Ngày bắt đầu dự kiến không hợp lệ (cần dạng yyyy-MM-dd).");
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
