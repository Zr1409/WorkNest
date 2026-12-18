package com.backend.service.impl.account.client;

import lombok.RequiredArgsConstructor;
import com.backend.dto.request.account.client.SoldPackageDTORequest;
import com.backend.dto.response.account.client.CurrentPackageDTOResponse;
import com.backend.dto.response.account.client.PackageHistoryDTOResponse;
import com.backend.dto.response.account.client.SoldPackageDTOResponse;
import com.backend.entity.child.account.client.SoldPackage;
import com.backend.entity.child.admin.VoucherPackage;
import com.backend.entity.child.account.client.Client;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.repository.ClientRepository;
import com.backend.service.intf.payment.PaymentService;
import org.springframework.transaction.annotation.Transactional;
import com.backend.mapper.Account.client.SoldPackageMapper;
import com.backend.repository.SoldPackageRepository;
import com.backend.repository.VoucherPackageRepository;
import com.backend.service.intf.account.client.SoldPackageService;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class SoldPackageServiceImpl implements SoldPackageService {
    private final SoldPackageRepository soldPackageRepository;
    private final SoldPackageMapper soldPackageMapper;
    private final VoucherPackageRepository voucherPackageRepository;
    private final ClientRepository clientRepository;
    private final PaymentService paymentService;

    /**
     * Mua gói: giá lấy từ gói trong DB (bỏ qua giá client gửi), trừ ví của client và kích hoạt gói
     * trong CÙNG một giao dịch DB. Số dư không đủ → 400, không có gói nào được kích hoạt.
     */
    @Override
    @Transactional
    public SoldPackageDTOResponse create(SoldPackageDTORequest soldPackageDTORequest) {
        if (soldPackageDTORequest == null) {
            throw new BadRequestException("SoldPackage DTO cannot be null");
        }
        if (soldPackageDTORequest.getClientId() == null) {
            throw new BadRequestException("Client Id cannot be null");
        }
        if (soldPackageDTORequest.getTypePackage() == null) {
            throw new BadRequestException("Type Package cannot be null");
        }

        // Gói miễn phí do hệ thống cấp lúc tạo tài khoản và khi gói trả phí hết hạn.
        // Cho "mua" lại giá 0 đồng thì lượt đăng miễn phí thành vô hạn.
        if (soldPackageDTORequest.getTypePackage() == com.backend.enums.TypePackage.NORMAL) {
            throw new BadRequestException("package.freeNotPurchasable");
        }
        // Khóa client: mua gói song song không tạo hai gói đang hoạt động, không chen với đăng tin
        Client client = clientRepository.findForUpdateById(soldPackageDTORequest.getClientId())
                .orElseThrow(() -> new NotFoundException("client.notFound"));
        if (client.getUser() == null || client.getUser().getAccount() == null) {
            throw new BadRequestException("client.noAccount");
        }

        VoucherPackage voucherPackage = voucherPackageRepository
                .findTopByTypePackageOrderByIdDesc(soldPackageDTORequest.getTypePackage());
        if (voucherPackage == null) {
            throw new NotFoundException("package.notFound");
        }
        BigDecimal price = voucherPackage.getPrice() == null ? BigDecimal.ZERO
                : BigDecimal.valueOf(voucherPackage.getPrice());

        // Trừ ví trước; nếu thiếu tiền sẽ ném lỗi và toàn bộ giao dịch rollback
        paymentService.debitWallet(client.getUser().getAccount(), price,
                "Thanh toán " + voucherPackage.getTypePackage().getDisplayName().toLowerCase());

        // Tắt mọi gói đang hoạt động (đọc bằng khóa để thấy gói vừa được request song song tạo)
        for (SoldPackage oldSoldPackage : soldPackageRepository.findActiveForUpdateByClientId(client.getId())) {
            oldSoldPackage.setStatus(false);
            soldPackageRepository.save(oldSoldPackage);
        }

        SoldPackage soldPackage = soldPackageMapper.toEntity(soldPackageDTORequest);
        soldPackage.setClient(client);
        soldPackage.setPrice(price.doubleValue());
        soldPackage.setStatus(true);
        soldPackage.setStartDate(LocalDateTime.now());
        soldPackage.setEndDate(LocalDateTime.now().plusDays(30));
        soldPackage.setNumberPost(voucherPackage.getNumberPost());
        soldPackage.setNumberPosted(0L);
        soldPackage.setVoucherPackage(voucherPackage);

        soldPackage = soldPackageRepository.save(soldPackage);
        return soldPackageMapper.toResponseDto(soldPackage);
    }

    @Override
    public Optional<SoldPackageDTOResponse> getById(Long aLong) {
        return Optional.empty();
    }

    @Override
    public List<SoldPackageDTOResponse> getAll() {
        return List.of();
    }

    @Override
    public Boolean deleteById(Long aLong) {
        return null;
    }

    @Override
    public Optional<CurrentPackageDTOResponse> getCurrentPackage(Long clientId) {
        if (clientId == null) {
            throw new BadRequestException("Client ID cannot be null");
        }

        SoldPackage currentPackage = soldPackageRepository.findTopByClientIdAndStatusOrderByStartDateDesc(clientId, true);

        if (currentPackage == null) {
            return Optional.empty();
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime endDate = currentPackage.getEndDate();

        long remainingHours = 0;
        String remainingFormatted = "Đã hết hạn";

        // Fix: Add null check before using endDate.isAfter(now)
        if (endDate != null && endDate.isAfter(now)) {
            remainingHours = java.time.Duration.between(now, endDate).toHours();
            long days = remainingHours / 24;
            long hours = remainingHours % 24;

            if (days > 0) {
                remainingFormatted = days + " ngày " + hours + " giờ";
            } else {
                remainingFormatted = hours + " giờ";
            }
        }

        Long postsRemaining = currentPackage.getNumberPost() - currentPackage.getNumberPosted();
        if (postsRemaining < 0) postsRemaining = 0L;

        return Optional.of(CurrentPackageDTOResponse.builder()
                .id(currentPackage.getId())
                .startDate(currentPackage.getStartDate())
                .endDate(currentPackage.getEndDate())
                .price(currentPackage.getPrice())
                .numberPost(currentPackage.getNumberPost())
                .numberPosted(currentPackage.getNumberPosted())
                .postsRemaining(postsRemaining)
                .packageType(currentPackage.getVoucherPackage().getTypePackage())
                .packageTypeName(currentPackage.getVoucherPackage().getTypePackage().getDisplayName())
                .remainingTimeInHours(remainingHours)
                .remainingTimeFormatted(remainingFormatted)
                .isActive(currentPackage.isStatus())
                .build());
    }

    @Override
    public List<PackageHistoryDTOResponse> getPackageHistory(Long clientId) {
        if (clientId == null) {
            throw new BadRequestException("Client ID cannot be null");
        }

        List<SoldPackage> packageHistory = soldPackageRepository.findPackageHistoryByClientId(clientId);
        LocalDateTime now = LocalDateTime.now();

        return packageHistory.stream()
                .map(pkg -> {
                    String status;
                    if (pkg.isStatus()) {
                        if (pkg.getNumberPosted() >= pkg.getNumberPost()) {
                            status = "Đã dùng hết bài đăng";
                        } else {
                            status = "Đang sử dụng";
                        }
                    } else {
                        status = "Đã hết hạn";
                    }

                    String usagePeriod = formatDateTime(pkg.getStartDate()) + " - " + formatDateTime(pkg.getEndDate());

                    Long postsUsed = pkg.getNumberPosted();

                    return PackageHistoryDTOResponse.builder()
                            .id(pkg.getId())
                            .startDate(pkg.getStartDate())
                            .endDate(pkg.getEndDate())
                            .price(pkg.getPrice())
                            .numberPost(pkg.getNumberPost())
                            .numberPosted(pkg.getNumberPosted())
                            .postsUsed(postsUsed)
                            .packageType(pkg.getVoucherPackage().getTypePackage())
                            .packageTypeName(pkg.getVoucherPackage().getTypePackage().getDisplayName())
                            .isActive(pkg.isStatus())
                            .usagePeriod(usagePeriod)
                            .status(status)
                            .build();
                })
                .collect(Collectors.toList());
    }

    private String formatDateTime(LocalDateTime dateTime) {
        if (dateTime == null) {
            return "N/A";
        }
        DateTimeFormatter formatter = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");
        return dateTime.format(formatter);
    }
}
