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

    /** Kiểm tra dữ liệu; sai → 400 kèm thông báo tiếng Việt. */
    public void validate(Details d, java.math.BigDecimal fromPrice, java.math.BigDecimal toPrice) {
        if (fromPrice != null && toPrice != null && fromPrice.compareTo(toPrice) > 0) {
            throw new BadRequestException("Ngân sách tối thiểu không được lớn hơn ngân sách tối đa.");
        }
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
            int totalPercent = 0;
            boolean anyPercent = false;
            for (JobPlanDTORequest.Milestone m : ms) {
                if (m == null || m.getTitle() == null || m.getTitle().isBlank()) {
                    throw new BadRequestException("Mỗi mốc cần có tên.");
                }
                if (m.getPercent() != null) {
                    if (m.getPercent() < 0 || m.getPercent() > 100) {
                        throw new BadRequestException("Tỷ lệ mỗi mốc phải từ 0 đến 100%.");
                    }
                    anyPercent = true;
                    totalPercent += m.getPercent();
                }
                if (m.getAmount() != null && m.getAmount().signum() < 0) {
                    throw new BadRequestException("Số tiền mốc không được âm.");
                }
                if (m.getDurationDays() != null && m.getDurationDays() < 1) {
                    throw new BadRequestException("Thời lượng mỗi mốc tối thiểu 1 ngày.");
                }
            }
            if (anyPercent && totalPercent != 100) {
                throw new BadRequestException("Tổng tỷ lệ các mốc phải bằng 100% (hiện là " + totalPercent + "%).");
            }
        }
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
