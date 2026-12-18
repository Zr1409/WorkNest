package com.backend.service;

import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.freelancer.CV;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.exception.BadRequestException;
import com.backend.repository.AppointmentRepository;
import com.backend.repository.CVRepository;
import com.backend.repository.ClientRepository;
import com.backend.repository.CompanyRepository;
import com.backend.repository.EducationRepository;
import com.backend.repository.ExperienceRepository;
import com.backend.repository.FreelancerJobRepository;
import com.backend.repository.FreelancerRepository;
import com.backend.repository.FreelancerSkillRepository;
import com.backend.repository.JobRepository;
import com.backend.repository.NotificationRepository;
import com.backend.repository.PaymentRepository;
import com.backend.repository.ProjectRepository;
import com.backend.repository.ReportedJobRepository;
import com.backend.service.CurrentUserService.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Kiểm tra "dữ liệu có thuộc về người gọi không" (chống đổi id để xem/sửa dữ liệu người khác).
 *
 * <p>SecurityConfig chỉ biết người gọi đã đăng nhập và có vai trò gì; lớp này kiểm tra quyền sở hữu
 * theo id trong đường dẫn/body. ADMIN luôn được phép. Vi phạm → 403 (UnauthorizedException).
 *
 * <p>Nếu bản ghi không tồn tại thì KHÔNG chặn ở đây: để service trả 404/400 như cũ.
 */
@Component
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class OwnershipGuard {

    private final CurrentUserService currentUserService;
    private final ClientRepository clientRepository;
    private final FreelancerRepository freelancerRepository;
    private final JobRepository jobRepository;
    private final AppointmentRepository appointmentRepository;
    private final EducationRepository educationRepository;
    private final ExperienceRepository experienceRepository;
    private final ProjectRepository projectRepository;
    private final FreelancerSkillRepository freelancerSkillRepository;
    private final CVRepository cvRepository;
    private final FreelancerJobRepository freelancerJobRepository;
    private final CompanyRepository companyRepository;
    private final PaymentRepository paymentRepository;
    private final ReportedJobRepository reportedJobRepository;
    private final NotificationRepository notificationRepository;

    // ---------- người gọi ----------

    private CurrentUser me() {
        return currentUserService.requireCurrentUser();
    }

    private boolean admin(CurrentUser me) {
        return currentUserService.isAdmin(me);
    }

    private Long myUserId(CurrentUser me) {
        return me.user() != null ? me.user().getId() : null;
    }

    private Long myClientId(CurrentUser me) {
        Long uid = myUserId(me);
        return uid == null ? null : clientRepository.findByUserId(uid).map(Client::getId).orElse(null);
    }

    private Long myFreelancerId(CurrentUser me) {
        Long uid = myUserId(me);
        return uid == null ? null : freelancerRepository.findByUserId(uid).map(Freelancer::getId).orElse(null);
    }

    private static void deny(String what) {
        throw CurrentUserService.forbidden("auth.forbidden"); // what: loại dữ liệu, chỉ để đọc mã
    }

    // ---------- theo id người dùng / vai trò ----------

    /** userId = users.id của chính người gọi. */
    public void user(Long userId) {
        CurrentUser me = me();
        if (!admin(me) && !Objects.equals(userId, myUserId(me))) deny("dữ liệu");
    }

    /** Một trong hai người là người gọi (cuộc trò chuyện giữa hai người). */
    public void userIsOneOf(Long userA, Long userB) {
        CurrentUser me = me();
        Long mine = myUserId(me);
        if (!admin(me) && !Objects.equals(userA, mine) && !Objects.equals(userB, mine)) deny("cuộc trò chuyện");
    }

    public void email(String email) {
        CurrentUser me = me();
        if (!admin(me) && (email == null || !email.equalsIgnoreCase(me.account().getEmail()))) deny("tài khoản");
    }

    public void client(Long clientId) {
        CurrentUser me = me();
        if (!admin(me) && !Objects.equals(clientId, myClientId(me))) deny("dữ liệu khách hàng");
    }

    public void freelancer(Long freelancerId) {
        CurrentUser me = me();
        if (!admin(me) && !Objects.equals(freelancerId, myFreelancerId(me))) deny("dữ liệu freelancer");
    }

    // ---------- theo bản ghi ----------

    /** Việc làm do chính client đang đăng nhập đăng. */
    public void jobOwner(Long jobId) {
        CurrentUser me = me();
        if (admin(me) || jobId == null) return;
        jobRepository.findById(jobId).ifPresent(job -> {
            Long owner = job.getClient() != null ? job.getClient().getId() : null;
            if (!Objects.equals(owner, myClientId(me))) deny("việc làm");
        });
    }

    /** Chính freelancer đó, hoặc client sở hữu việc làm (xem CV ứng viên của việc mình đăng). */
    public void freelancerOrJobOwner(Long freelancerId, Long jobId) {
        CurrentUser me = me();
        if (admin(me) || Objects.equals(freelancerId, myFreelancerId(me))) return;
        Long myClient = myClientId(me);
        boolean owner = jobId != null && myClient != null && jobRepository.findById(jobId)
                .map(j -> j.getClient() != null && Objects.equals(j.getClient().getId(), myClient))
                .orElse(false);
        if (!owner) deny("hồ sơ ứng tuyển");
    }

    /** Lịch hẹn mà người gọi là client hoặc freelancer tham gia. */
    public void appointment(Long appointmentId) {
        CurrentUser me = me();
        if (admin(me) || appointmentId == null) return;
        appointmentRepository.findById(appointmentId).ifPresent(a -> {
            Long clientId = a.getClient() != null ? a.getClient().getId() : null;
            Long freelancerId = a.getFreelancerJob() != null && a.getFreelancerJob().getFreelancer() != null
                    ? a.getFreelancerJob().getFreelancer().getId() : null;
            if (!Objects.equals(clientId, myClientId(me)) && !Objects.equals(freelancerId, myFreelancerId(me))) {
                deny("lịch hẹn");
            }
        });
    }

    public void education(Long id) {
        ownedByFreelancer(educationRepository.findById(id).map(e -> fid(e.getFreelancer())), "học vấn");
    }

    public void experience(Long id) {
        ownedByFreelancer(experienceRepository.findById(id).map(e -> fid(e.getFreelancer())), "kinh nghiệm");
    }

    public void project(Long id) {
        ownedByFreelancer(projectRepository.findById(id).map(p -> fid(p.getFreelancer())), "dự án portfolio");
    }

    public void freelancerSkill(Long id) {
        ownedByFreelancer(freelancerSkillRepository.findById(id).map(s -> fid(s.getFreelancer())), "kỹ năng");
    }

    public void cv(Long id) {
        ownedByFreelancer(cvRepository.findById(id).map(c -> fid(c.getFreelancer())), "CV");
    }

    /**
     * Mở file CV: chủ CV, ADMIN, hoặc client có đơn ứng tuyển dùng đúng CV đó vào việc của mình.
     * Giá trị không trùng bản ghi CV nào thì từ chối, kể cả ADMIN: đường dẫn hay URL tự đặt
     * không bao giờ tới được tầng đọc file.
     */
    public void cvFile(String url) {
        CurrentUser me = me();
        List<CV> found = url == null || url.isBlank() ? List.of() : cvRepository.findAllByUrl(url);
        // So lại từng ký tự: collation của MySQL bỏ qua hoa thường và khoảng trắng cuối
        List<CV> exact = found.stream().filter(c -> url.equals(c.getUrl())).toList();
        if (exact.isEmpty()) deny("CV");
        if (admin(me)) return;
        Long myFreelancer = myFreelancerId(me);
        if (myFreelancer != null && exact.stream().anyMatch(c -> myFreelancer.equals(fid(c.getFreelancer())))) return;
        Long myClient = myClientId(me);
        if (myClient == null || exact.stream().noneMatch(
                c -> freelancerJobRepository.existsByCv_IdAndJob_Client_Id(c.getId(), myClient))) {
            deny("CV");
        }
    }

    /** CV đã nộp vào một việc là một phần của đơn đó nên không xóa được. */
    public void cvDeletable(Long id) {
        cv(id);
        if (freelancerJobRepository.existsByCv_Id(id)) throw new BadRequestException("cv.inUse");
    }

    /** Chính người đó hoặc ADMIN: được xem số điện thoại và thông tin riêng. */
    public boolean seesPrivate(Long userId) {
        CurrentUser me = me();
        return admin(me) || Objects.equals(userId, myUserId(me));
    }

    public void adminOnly() {
        if (!admin(me())) deny("chức năng quản trị");
    }

    public void company(Long id) {
        CurrentUser me = me();
        if (admin(me) || id == null) return;
        companyRepository.findById(id).ifPresent(c -> {
            Long owner = c.getClient() != null ? c.getClient().getId() : null;
            if (!Objects.equals(owner, myClientId(me))) deny("công ty");
        });
    }

    public void payment(Long id) {
        CurrentUser me = me();
        if (admin(me) || id == null) return;
        paymentRepository.findById(id).ifPresent(p -> {
            Long owner = p.getAccount() != null ? p.getAccount().getId() : null;
            if (!Objects.equals(owner, me.account().getId())) deny("giao dịch");
        });
    }

    /** Báo cáo do freelancer gửi: người gửi, client sở hữu việc bị báo cáo, hoặc ADMIN. */
    public void reportedJob(Long id) {
        CurrentUser me = me();
        if (admin(me) || id == null) return;
        reportedJobRepository.findById(id).ifPresent(r -> {
            boolean reporter = r.getFreelancer() != null && Objects.equals(r.getFreelancer().getId(), myFreelancerId(me));
            boolean jobOwner = r.getJob() != null && r.getJob().getClient() != null
                    && Objects.equals(r.getJob().getClient().getId(), myClientId(me));
            if (!reporter && !jobOwner) deny("báo cáo");
        });
    }

    public void notification(Long id) {
        CurrentUser me = me();
        if (admin(me) || id == null) return;
        notificationRepository.findById(id).ifPresent(n -> {
            if (!Objects.equals(n.getUserId(), myUserId(me))) deny("thông báo");
        });
    }

    private static Long fid(Freelancer f) {
        return f != null ? f.getId() : null;
    }

    private void ownedByFreelancer(Optional<Long> ownerFreelancerId, String what) {
        CurrentUser me = me();
        if (admin(me) || ownerFreelancerId.isEmpty()) return;
        if (!Objects.equals(ownerFreelancerId.get(), myFreelancerId(me))) deny(what);
    }
}
