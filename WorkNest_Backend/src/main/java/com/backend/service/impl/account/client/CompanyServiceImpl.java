package com.backend.service.impl.account.client;

import lombok.RequiredArgsConstructor;
import com.backend.dto.request.account.client.CompanyDTORequest;
import com.backend.dto.response.account.client.CompanyDTOResponse;
import com.backend.entity.child.account.client.Company;
import com.backend.entity.child.account.client.Client;
import com.backend.repository.ClientRepository;
import com.backend.repository.CompanyRepository;
import com.backend.service.intf.account.client.CompanyService;
import com.backend.mapper.Account.client.ClientMapper;
import com.backend.service.ImageFiles;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class CompanyServiceImpl implements CompanyService {

    private final ClientMapper clientMapper;
    private final CompanyRepository companyRepository;
    private final ClientRepository clientRepository;

    @Override
    @Transactional
    public Optional<CompanyDTOResponse> update(Long id, CompanyDTORequest companyDTORequest) {
        Optional<Company> companyOptional = companyRepository.findById(id);

        if (companyOptional.isPresent()) {
            Company company = companyOptional.get();
            company.setCompanyName(companyDTORequest.getCompanyName());
            company.setCompanyImage(companyDTORequest.getCompanyImage());
            if (companyDTORequest.getCoverImage() != null) {
                company.setCoverImage(ImageFiles.cover(companyDTORequest.getCoverImage()));
            }
            company.setAddress(companyDTORequest.getAddress());
            company.setPhoneContact(companyDTORequest.getPhoneContact());
            company.setIndustry(companyDTORequest.getIndustry());
            if (companyDTORequest.getClientId() != null) {
                Optional<Client> clientOptional = clientRepository.findById(companyDTORequest.getClientId());
                clientOptional.ifPresent(company::setClient);
            }

            Company updatedCompany = companyRepository.save(company);

            return Optional.of(clientMapper.toCompanyResponse(updatedCompany));
        }

        return Optional.empty();
    }
    @Override
    @Transactional
    public CompanyDTOResponse create(CompanyDTORequest companyDTORequest) {
        Company company = new Company();
        company.setCompanyName(companyDTORequest.getCompanyName());
        company.setCompanyImage(companyDTORequest.getCompanyImage());
        company.setCoverImage(ImageFiles.cover(companyDTORequest.getCoverImage()));
        company.setAddress(companyDTORequest.getAddress());
        company.setPhoneContact(companyDTORequest.getPhoneContact());
        company.setIndustry(companyDTORequest.getIndustry());

        Optional<Client> client = clientRepository.findById(companyDTORequest.getClientId());
        client.ifPresent(company::setClient);

        Company savedCompany = companyRepository.save(company);

        return clientMapper.toCompanyResponse(savedCompany);
    }

    @Override
    public Optional<CompanyDTOResponse> getById(Long id) {
        Optional<Company> company = companyRepository.findById(id);
        return company.map(clientMapper::toCompanyResponse);
    }

    @Override
    public List<CompanyDTOResponse> getAll() {
        List<Company> companies = companyRepository.findAll();
        return companies.stream()
                .map(clientMapper::toCompanyResponse).toList();
    }

    @Override
    public Boolean deleteById(Long id) {
        Optional<Company> company = companyRepository.findById(id);
        if (company.isPresent()) {
            companyRepository.deleteById(id);
            return true;
        }
        return false;
    }
}
