package com.backend.controller.account;

import com.backend.service.OwnershipGuard;
import lombok.RequiredArgsConstructor;
import com.backend.dto.ResponseObject;
import com.backend.dto.request.account.UserDTORequest;
import com.backend.dto.response.account.UserDTOResponse;
import com.backend.service.intf.account.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {
    private final OwnershipGuard ownershipGuard;


    private final UserService userService;
    @GetMapping("/admins/active")
    public ResponseObject<List<UserDTOResponse>> getAllActiveAdmins() {
        List<UserDTOResponse> activeAdmins = userService.getAllActiveAdmins();
        return ResponseObject.<List<UserDTOResponse>>builder()
                .message("All active admins retrieved successfully")
                .status(HttpStatus.OK.value())
                .data(activeAdmins.stream().map(UserController::publicView).toList())
                .build();
    }
    
    @GetMapping("/{userId}")
    public ResponseObject<UserDTOResponse> getUserById(@PathVariable Long userId) {
        boolean full = ownershipGuard.seesPrivate(userId);
        return userService.getById(userId)
                .map(user -> full ? user : publicView(user))
                .map(userResponse -> ResponseObject.<UserDTOResponse>builder()
                        .message("User retrieved successfully")
                        .status(HttpStatus.OK.value())
                        .data(userResponse)
                        .build())
                .orElseGet(() -> ResponseObject.<UserDTOResponse>builder()
                        .message("User not found with id: " + userId)
                        .status(HttpStatus.NOT_FOUND.value())
                        .data(null)
                        .build());
    }

    /** Người khác chỉ cần tên và ảnh để nhắn tin. */
    private static UserDTOResponse publicView(UserDTOResponse user) {
        user.setPhoneNumber(null);
        user.setMfaEnabled(null);
        return user;
    }

    @GetMapping
    public ResponseObject<List<UserDTOResponse>> getAllUsers() {
        List<UserDTOResponse> users = userService.getAll();
        return ResponseObject.<List<UserDTOResponse>>builder()
                .message("All users retrieved successfully")
                .status(HttpStatus.OK.value())
                .data(users)
                .build();
    }

    @PutMapping("/{userId}")
    public ResponseObject<UserDTOResponse> updateUser(
            @PathVariable Long userId,
            @RequestBody UserDTORequest userDTORequest) {
        ownershipGuard.user(userId); // chỉ dữ liệu của chính người gọi (ADMIN được phép)
        try {
            userDTORequest.setId(userId);
            UserDTOResponse updatedUser = userService.update(userDTORequest);
            return ResponseObject.<UserDTOResponse>builder()
                    .message("User updated successfully")
                    .status(HttpStatus.OK.value())
                    .data(updatedUser)
                    .build();
        } catch (Exception e) {
            return ResponseObject.<UserDTOResponse>builder()
                    .message(e.getMessage())
                    .status(HttpStatus.BAD_REQUEST.value())
                    .data(null)
                    .build();
        }
    }
}