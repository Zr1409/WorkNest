package com.backend.dto.request.payment;

import com.fasterxml.jackson.annotation.JsonFormat;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;

@Getter
@Setter
public class BankAccountDTORequest {
    @NotBlank(message = "Bank name cannot be blank")
    private String bankName;

    @NotNull(message = "Bank account number cannot be null")
    private Long bankAccountNumber;

    @NotBlank(message = "Branch cannot be blank")
    private String branch;

    @NotBlank(message = "Start date is required")
    private String startDate;

    @NotNull(message = "Status cannot be null")
    private Boolean status;

    @NotNull(message = "Payment id cannot be null")
    private Long paymentId;
}
