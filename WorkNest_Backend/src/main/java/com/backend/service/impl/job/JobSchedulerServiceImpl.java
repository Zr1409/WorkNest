package com.backend.service.impl.job;

import lombok.RequiredArgsConstructor;
import com.backend.repository.JobRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Date;

@lombok.extern.slf4j.Slf4j
@Service
@RequiredArgsConstructor
public class JobSchedulerServiceImpl {
    private final JobRepository jobRepository;

    @Scheduled(cron = "0 */1 * * * ?")
    @Transactional
    public void checkAndCloseExpiredJobs() {
        int closed = jobRepository.closeExpiredOpenJobs(new Date());
        if (closed > 0) {
            log.info("Đã đóng {} tin tuyển dụng hết hạn", closed);
        }
    }
}
