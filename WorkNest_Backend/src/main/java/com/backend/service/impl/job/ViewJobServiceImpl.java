package com.backend.service.impl.job;

import lombok.RequiredArgsConstructor;
import com.backend.dto.request.job.ViewJobDTORequest;
import com.backend.dto.response.job.ViewJobDTOResponse;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.entity.child.job.FreelancerJob;
import com.backend.entity.child.job.Job;
import com.backend.enums.StatusFreelancerJob;
import com.backend.exception.BadRequestException;
import com.backend.repository.FreelancerJobRepository;
import com.backend.repository.FreelancerRepository;
import com.backend.repository.JobRepository;
import com.backend.service.intf.job.ViewJobService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ViewJobServiceImpl implements ViewJobService {
    private final FreelancerJobRepository freelancerJobRepository;
    private final FreelancerRepository freelancerRepository;
    private final JobRepository jobRepository;

    /**
     * Ghi nhận freelancer đã xem việc (tạo dòng freelancer_job trạng thái Viewed nếu chưa có).
     * Trang chi tiết có thể gọi hai lần gần như cùng lúc (StrictMode, hai tab); bảng chưa có UNIQUE
     * (freelancer_id, job_id) nên khóa dòng freelancer TRƯỚC rồi mới đọc. Thứ tự này quan trọng với
     * REPEATABLE READ của MySQL: snapshot được tạo ở lần đọc thường đầu tiên, nên đọc sau khi đã giữ khóa
     * mới thấy dòng mà request song song vừa commit.
     */
    @Override
    @Transactional
    public ViewJobDTOResponse viewJob(ViewJobDTORequest request) {
        Freelancer freelancer = freelancerRepository.findForUpdateById(request.getFreelancerId())
                .orElseThrow(() -> new BadRequestException("FreelancerId is not found"));
        Optional<FreelancerJob> existingFreelancerJob = freelancerJobRepository.findByFreelancer_IdAndJob_Id(
                request.getFreelancerId(), request.getJobId());
        if (existingFreelancerJob.isPresent()) {
            return toResponse(existingFreelancerJob.get());
        }
        Job job = jobRepository.findById(request.getJobId())
                .orElseThrow(() -> new BadRequestException("JobId is not found"));

        FreelancerJob newFreelancerJob = new FreelancerJob();
        newFreelancerJob.setFreelancer(freelancer);
        newFreelancerJob.setJob(job);
        newFreelancerJob.setIsSaved(false);
        newFreelancerJob.setStatus(StatusFreelancerJob.Viewed);

        return toResponse(freelancerJobRepository.save(newFreelancerJob));
    }

    private static ViewJobDTOResponse toResponse(FreelancerJob freelancerJob) {
        return new ViewJobDTOResponse(
                freelancerJob.getId(),
                freelancerJob.getIsSaved(),
                freelancerJob.getStatus(),
                freelancerJob.getJob().getId(),
                freelancerJob.getFreelancer().getId()
        );
    }
}
