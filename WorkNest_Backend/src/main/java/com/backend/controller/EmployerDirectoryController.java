package com.backend.controller;

import com.backend.dto.ResponseObject;
import com.backend.dto.response.directory.EmployerDirectoryResponse;
import com.backend.repository.EmployerDirectoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/employer-directory")
@RequiredArgsConstructor
public class EmployerDirectoryController {

    private final EmployerDirectoryRepository repository;

    @GetMapping
    public ResponseObject<EmployerDirectoryResponse> directory() {
        return ResponseObject.<EmployerDirectoryResponse>builder()
                .message("Employer directory")
                .status(200)
                .data(new EmployerDirectoryResponse(repository.brands(), repository.media()))
                .build();
    }
}
