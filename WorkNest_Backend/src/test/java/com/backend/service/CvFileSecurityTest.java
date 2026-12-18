package com.backend.service;

import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.freelancer.CV;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.exception.UnauthorizedException;
import com.backend.repository.CVRepository;
import com.backend.repository.ClientRepository;
import com.backend.repository.FreelancerJobRepository;
import com.backend.repository.FreelancerRepository;
import com.backend.service.CurrentUserService.CurrentUser;
import jakarta.persistence.OneToMany;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.api.io.TempDir;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/** Hồi quy: đọc file tùy ý, IDOR CV, SSRF và xóa CV kéo theo đơn ứng tuyển. */
@ExtendWith(MockitoExtension.class)
class CvFileSecurityTest {

    private static final String URL = "https://res.cloudinary.com/demo/image/upload/v1/worknest_cvPDF/a.pdf";

    @Mock private CurrentUserService currentUserService;
    @Mock private CVRepository cvRepository;
    @Mock private FreelancerRepository freelancerRepository;
    @Mock private ClientRepository clientRepository;
    @Mock private FreelancerJobRepository freelancerJobRepository;
    @InjectMocks private OwnershipGuard guard;

    private void signIn(boolean admin) {
        User user = new User();
        user.setId(10L);
        CurrentUser me = new CurrentUser(new Account(), user);
        when(currentUserService.requireCurrentUser()).thenReturn(me);
        lenient().when(currentUserService.isAdmin(me)).thenReturn(admin);
    }

    private CV cvOwnedBy(long freelancerId) {
        Freelancer owner = new Freelancer();
        owner.setId(freelancerId);
        CV cv = new CV();
        cv.setId(5L);
        cv.setUrl(URL);
        cv.setFreelancer(owner);
        return cv;
    }

    private void iAmFreelancer(long id) {
        Freelancer me = new Freelancer();
        me.setId(id);
        when(freelancerRepository.findByUserId(10L)).thenReturn(Optional.of(me));
    }

    private void iAmClient(long id) {
        Client me = new Client();
        me.setId(id);
        when(clientRepository.findByUserId(10L)).thenReturn(Optional.of(me));
    }

    @Test
    void arbitraryPathIsRefusedEvenForAdmin() {
        signIn(true);
        assertThrows(UnauthorizedException.class, () -> guard.cvFile("C:/Windows/win.ini"));
    }

    @Test
    void adminOpensAStoredCv() {
        signIn(true);
        when(cvRepository.findAllByUrl(URL)).thenReturn(List.of(cvOwnedBy(1)));
        assertDoesNotThrow(() -> guard.cvFile(URL));
    }

    @Test
    void ownerOpensOwnCv() {
        signIn(false);
        iAmFreelancer(1);
        when(cvRepository.findAllByUrl(URL)).thenReturn(List.of(cvOwnedBy(1)));
        assertDoesNotThrow(() -> guard.cvFile(URL));
    }

    @Test
    void otherFreelancerIsRefused() {
        signIn(false);
        iAmFreelancer(2);
        when(cvRepository.findAllByUrl(URL)).thenReturn(List.of(cvOwnedBy(1)));
        assertThrows(UnauthorizedException.class, () -> guard.cvFile(URL));
    }

    @Test
    void caseVariantOfAStoredUrlIsRefused() {
        signIn(false);
        String variant = URL.toUpperCase();
        when(cvRepository.findAllByUrl(variant)).thenReturn(List.of(cvOwnedBy(1)));
        assertThrows(UnauthorizedException.class, () -> guard.cvFile(variant));
    }

    @Test
    void employerWhoReceivedTheCvOpensIt() {
        signIn(false);
        iAmClient(7);
        when(cvRepository.findAllByUrl(URL)).thenReturn(List.of(cvOwnedBy(1)));
        when(freelancerJobRepository.existsByCv_IdAndJob_Client_Id(5L, 7L)).thenReturn(true);
        assertDoesNotThrow(() -> guard.cvFile(URL));
    }

    @Test
    void otherEmployerIsRefused() {
        signIn(false);
        iAmClient(8);
        when(cvRepository.findAllByUrl(URL)).thenReturn(List.of(cvOwnedBy(1)));
        assertThrows(UnauthorizedException.class, () -> guard.cvFile(URL));
    }

    @Test
    void cvUsedInAnApplicationCannotBeDeleted() {
        signIn(true);
        when(freelancerJobRepository.existsByCv_Id(5L)).thenReturn(true);
        assertThrows(BadRequestException.class, () -> guard.cvDeletable(5L));
    }

    @Test
    void deletingACvNeverCascadesToApplications() throws Exception {
        OneToMany relation = CV.class.getDeclaredField("freelancerJobs").getAnnotation(OneToMany.class);
        assertEquals(0, relation.cascade().length);
        assertFalse(relation.orphanRemoval());
    }

    @Test
    void pathStaysInsideStorage(@TempDir Path root) {
        assertTrue(CvFiles.inside(root.toString(), "a.pdf").startsWith(root));
        for (String bad : new String[]{"../secret", "a/../../secret", root.getParent().resolve("x").toString(), ".", ""}) {
            assertThrows(NotFoundException.class, () -> CvFiles.inside(root.toString(), bad), bad);
        }
    }

    @Test
    void serverOnlyFetchesFromCloudinary() {
        assertEquals("res.cloudinary.com", CvFiles.cloudinaryUri(URL).getHost());
        for (String bad : new String[]{"http://127.0.0.1:8080/actuator", "file:///C:/Windows/win.ini",
                "https://res.cloudinary.com.evil.test/a", "https://user@res.cloudinary.com/a",
                "https://res.cloudinary.com:8443/a", "not a url"}) {
            assertThrows(NotFoundException.class, () -> CvFiles.cloudinaryUri(bad), bad);
        }
    }

    @Test
    void uploadChecksContentAndSize() {
        assertDoesNotThrow(() -> CvFiles.requirePdf(
                new MockMultipartFile("file", "cv.pdf", "application/pdf", "%PDF-1.7 body".getBytes())));
        assertThrows(BadRequestException.class, () -> CvFiles.requirePdf(
                new MockMultipartFile("file", "cv.pdf", "application/pdf", "<script>".getBytes())));
        byte[] big = new byte[(int) CvFiles.MAX_BYTES + 1];
        System.arraycopy("%PDF-".getBytes(), 0, big, 0, 5);
        assertThrows(BadRequestException.class, () -> CvFiles.requirePdf(
                new MockMultipartFile("file", "cv.pdf", "application/pdf", big)));
    }

    @Test
    void displayNameDropsFolders() {
        assertEquals("cv.pdf", CvFiles.displayName("..\\..\\cv.pdf"));
        assertEquals("CV.pdf", CvFiles.displayName(null));
    }
}
