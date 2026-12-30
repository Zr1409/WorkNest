package com.backend.service;

import com.backend.dto.request.account.UserDTORequest;
import com.backend.dto.request.account.client.CompanyDTORequest;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.client.Company;
import com.backend.exception.BadRequestException;
import com.backend.mapper.Account.client.ClientMapper;
import com.backend.repository.AccountRepository;
import com.backend.repository.ClientRepository;
import com.backend.repository.CompanyRepository;
import com.backend.repository.UserRepository;
import com.backend.service.impl.account.UserServiceImpl;
import com.backend.service.impl.account.client.CompanyServiceImpl;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProfileCoverTest {
    private static final String SAMPLE = "/assets/worknest/fields/code-960.webp";
    private static final String PHOTO = "https://res.cloudinary.com/test/image/upload/v2/worknest_covers/1-cover.jpg";

    @Test
    void rejectsInvalidReferences() {
        for (String url : new String[]{"data:image/jpeg;base64,abc", "https://example.org/cover.jpg",
                "/assets/worknest/../file.webp", PHOTO + ".svg", PHOTO + "a".repeat(1025) + ".jpg"}) {
            assertThrows(BadRequestException.class, () -> ImageFiles.cover(url));
        }
    }

    @Test
    void companyCreationReplacementAndRemovalKeepTheLogoIndependent() {
        var clients = mock(ClientRepository.class);
        var companies = mock(CompanyRepository.class);
        var service = new CompanyServiceImpl(Mappers.getMapper(ClientMapper.class), companies, clients);
        var owner = new Client();
        owner.setId(4L);
        when(clients.findById(4L)).thenReturn(Optional.of(owner));
        when(companies.save(any(Company.class))).thenAnswer(invocation -> {
            Company company = invocation.getArgument(0);
            when(companies.findById(1L)).thenReturn(Optional.of(company));
            return company;
        });

        var request = new CompanyDTORequest();
        request.setClientId(4L);
        request.setCompanyImage("logo");
        request.setCoverImage(SAMPLE);
        var created = service.create(request);
        assertEquals(4L, created.getClientId());
        assertEquals(SAMPLE, created.getCoverImage());
        request.setCoverImage(PHOTO);
        assertEquals(PHOTO, service.update(1L, request).orElseThrow().getCoverImage());
        request.setCoverImage(null);
        assertEquals(PHOTO, service.update(1L, request).orElseThrow().getCoverImage());
        request.setCoverImage("");
        service.update(1L, request);
        var saved = service.getById(1L).orElseThrow();
        assertNull(saved.getCoverImage());
        assertEquals("logo", saved.getCompanyImage());
    }

    @Test
    void profilePatchDoesNotClearTheCoverOrChangeTheAvatarByAccident() {
        var users = mock(UserRepository.class);
        var accounts = mock(AccountRepository.class);
        var account = new Account();
        account.setId(1L);
        var user = new User();
        user.setAccount(account);
        user.setImage("avatar");
        when(accounts.findById(1L)).thenReturn(Optional.of(account));
        when(users.findById(2L)).thenReturn(Optional.of(user));
        when(users.save(user)).thenReturn(user);
        var service = new UserServiceImpl(users, accounts);
        var request = UserDTORequest.builder().id(2L).coverImage(PHOTO).build();
        assertEquals(PHOTO, service.update(request).getCoverImage());
        request.setCoverImage(null);
        request.setTitle("Designer");
        assertEquals(PHOTO, service.update(request).getCoverImage());
        request.setCoverImage("");
        assertNull(service.update(request).getCoverImage());
        assertEquals("avatar", service.getById(2L).orElseThrow().getImage());
    }
}
