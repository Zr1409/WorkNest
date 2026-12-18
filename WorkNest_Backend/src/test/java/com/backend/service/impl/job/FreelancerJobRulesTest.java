package com.backend.service.impl.job;

import com.backend.dto.request.job.ClientReviewDTORequest;
import com.backend.dto.request.job.FreelancerJobDTORequest;
import com.backend.dto.request.job.FreelancerReviewDTORequest;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.entity.child.account.client.ClientReview;
import com.backend.entity.child.job.FreelancerJob;
import com.backend.entity.child.job.Job;
import com.backend.enums.StatusFreelancerJob;
import com.backend.enums.StatusJob;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.repository.ClientReviewRepository;
import com.backend.repository.FreelancerJobRepository;
import com.backend.repository.JobRepository;
import com.backend.service.OwnershipGuard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.util.Date;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** Quy tắc nghiệp vụ ứng tuyển và đánh giá. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class FreelancerJobRulesTest {

    @Mock FreelancerJobRepository freelancerJobRepository;
    @Mock JobRepository jobRepository;
    @Mock ClientReviewRepository clientReviewRepository;
    @Mock OwnershipGuard ownershipGuard;
    @Mock com.backend.repository.WorkProjectRepository workProjectRepository;
    @Mock com.backend.repository.FreelancerReviewRepository freelancerReviewRepository;
    @InjectMocks FreelancerJobServiceImpl service;

    Job job;
    FreelancerJob fj;

    @BeforeEach
    void setUp() {
        job = new Job();
        job.setId(10L);
        job.setStatus(StatusJob.OPEN);
        job.setEndDate(new Date(System.currentTimeMillis() + 86_400_000L));
        Freelancer freelancer = new Freelancer();
        freelancer.setId(200L);
        fj = new FreelancerJob();
        fj.setId(5L);
        fj.setJob(job);
        fj.setFreelancer(freelancer);
        when(jobRepository.findById(10L)).thenReturn(Optional.of(job));
        when(freelancerJobRepository.findByFreelancer_IdAndJob_Id(200L, 10L)).thenReturn(Optional.of(fj));
        when(freelancerJobRepository.findById(5L)).thenReturn(Optional.of(fj));
    }

    private FreelancerJobDTORequest applyRequest() {
        FreelancerJobDTORequest r = new FreelancerJobDTORequest();
        r.setJobId(10L);
        r.setFreelancerId(200L);
        r.setCvId(1L);
        return r;
    }

    @Test
    void cannotReapplyAfterApprovedOrRejected() {
        for (StatusFreelancerJob decided : new StatusFreelancerJob[]{StatusFreelancerJob.Approved, StatusFreelancerJob.Rejected}) {
            fj.setStatus(decided);
            assertThrows(BadRequestException.class, () -> service.applyJob(applyRequest()), decided.name());
            assertEquals(decided, fj.getStatus());
        }
        verify(freelancerJobRepository, never()).save(any());
    }

    @Test
    void cannotApplyAfterDeadlineOrToClosedJob() {
        fj.setStatus(StatusFreelancerJob.Viewed);
        job.setEndDate(new Date(System.currentTimeMillis() - 1000));
        assertThrows(BadRequestException.class, () -> service.applyJob(applyRequest()));
        job.setEndDate(null);
        job.setStatus(StatusJob.CLOSED);
        assertThrows(BadRequestException.class, () -> service.applyJob(applyRequest()));
        verify(freelancerJobRepository, never()).save(any());
    }

    @Test
    void reviewRequiresApprovedApplicationAndOnlyOnce() {
        ClientReviewDTORequest review = new ClientReviewDTORequest();
        review.setRating(5f);
        review.setNote("Làm việc đúng hạn");

        fj.setStatus(StatusFreelancerJob.Applied);
        assertThrows(BadRequestException.class, () -> service.freelancerReview(5L, review));

        fj.setStatus(StatusFreelancerJob.Approved);
        fj.setClientReview(new ClientReview());
        assertThrows(BadRequestException.class, () -> service.freelancerReview(5L, review));
        verify(clientReviewRepository, never()).save(any());
        verify(ownershipGuard, atLeastOnce()).jobOwner(10L);
    }

    @Test
    void ratingMustBeOneToFiveAndUnknownIdIs404() {
        ClientReviewDTORequest bad = new ClientReviewDTORequest();
        bad.setRating(9f);
        bad.setNote("x");
        assertThrows(BadRequestException.class, () -> service.freelancerReview(5L, bad));

        FreelancerReviewDTORequest ok = new FreelancerReviewDTORequest();
        ok.setRating(4f);
        ok.setNote("Khách hàng rõ ràng");
        assertThrows(NotFoundException.class, () -> service.clientReview(999L, ok));
    }

    @Test
    void reviewWaitsForProjectCompletionWhenApplicationHasProject() {
        fj.setStatus(StatusFreelancerJob.Approved);
        ClientReviewDTORequest review = new ClientReviewDTORequest(5f, "Tốt");
        FreelancerReviewDTORequest back = new FreelancerReviewDTORequest(5f, "Tốt");
        when(workProjectRepository.existsByFreelancerJobAndStatusNot(5L, com.backend.enums.WorkProjectStatus.COMPLETED))
                .thenReturn(true);

        BadRequestException e = assertThrows(BadRequestException.class, () -> service.freelancerReview(5L, review));
        assertEquals("review.projectNotCompleted", e.getMessage());
        assertThrows(BadRequestException.class, () -> service.clientReview(5L, back));
        verify(clientReviewRepository, never()).save(any());
        verify(freelancerReviewRepository, never()).save(any());
    }
}
