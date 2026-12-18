package com.backend.exception;

import com.backend.config.i18n.ApiMessages;
import com.backend.dto.ResponseObject;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.context.request.WebRequest;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Ánh xạ exception → HTTP status + thông điệp đã dịch theo X-Lang ({@link ApiMessages}).
 * Giữ nguyên cấu trúc JSON trả về như trước để frontend không phải đổi.
 */
@Slf4j
@ControllerAdvice
@RequiredArgsConstructor
public class GlobalExceptionHandler {

    private final ApiMessages messages;

    private ResponseEntity<ResponseObject<Object>> object(HttpStatus status, String codeOrText, Object data) {
        return ResponseEntity.status(status).body(ResponseObject.builder()
                .message(messages.resolve(codeOrText))
                .status(status.value())
                .data(data)
                .build());
    }

    private ResponseEntity<Map<String, Object>> map(HttpStatus status, String codeOrText, String error) {
        Map<String, Object> body = new HashMap<>();
        body.put("statusCode", status.value());
        body.put("message", messages.resolve(codeOrText));
        body.put("error", error);
        body.put("timestamp", System.currentTimeMillis());
        return new ResponseEntity<>(body, status);
    }

    // NotFoundException của dự án -> 404
    @ExceptionHandler(NotFoundException.class)
    public ResponseEntity<ResponseObject<Object>> handleAppNotFound(NotFoundException ex) {
        return object(HttpStatus.NOT_FOUND, ex.getMessage(), null);
    }

    // UnauthorizedException -> 401 hoặc 403 theo statusCode
    @ExceptionHandler(UnauthorizedException.class)
    public ResponseEntity<ResponseObject<Object>> handleUnauthorized(UnauthorizedException ex) {
        HttpStatus status = HttpStatus.resolve(ex.getStatusCode());
        return object(status == null ? HttpStatus.FORBIDDEN : status, ex.getMessage(), null);
    }

    // Xung đột cập nhật đồng thời (khóa lạc quan) -> 409
    @ExceptionHandler(org.springframework.orm.ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<ResponseObject<Object>> handleOptimisticLock(Exception ex) {
        return object(HttpStatus.CONFLICT, "error.conflict", null);
    }

    // BadRequestException -> 400; message = lý do cụ thể (data giữ như cũ cho tương thích)
    @ExceptionHandler(BadRequestException.class)
    public ResponseEntity<ResponseObject<Object>> handleBadException(BadRequestException ex) {
        String text = messages.resolve(ex.getMessage() != null ? ex.getMessage() : "error.request.invalid");
        return object(HttpStatus.BAD_REQUEST, text, text);
    }

    // Request sai (thiếu tham số, sai kiểu, JSON hỏng) -> 400
    @ExceptionHandler({org.springframework.web.bind.MissingServletRequestParameterException.class,
            org.springframework.web.method.annotation.MethodArgumentTypeMismatchException.class,
            org.springframework.http.converter.HttpMessageNotReadableException.class,
            org.springframework.web.multipart.support.MissingServletRequestPartException.class})
    public ResponseEntity<ResponseObject<Object>> handleBadRequest(Exception ex) {
        log.debug("Request không hợp lệ: {}", ex.getMessage());
        return object(HttpStatus.BAD_REQUEST, "error.request.invalid", null);
    }

    // Sai đường dẫn -> 404; sai phương thức -> 405
    @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
    public ResponseEntity<ResponseObject<Object>> handleNoResource(Exception ex) {
        return object(HttpStatus.NOT_FOUND, "error.path.notFound", null);
    }

    @ExceptionHandler(org.springframework.web.HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<ResponseObject<Object>> handleMethodNotAllowed(Exception ex) {
        return object(HttpStatus.METHOD_NOT_ALLOWED, "error.method.notAllowed", null);
    }

    // File vượt giới hạn multipart -> 413
    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    public ResponseEntity<ResponseObject<Object>> handleUploadTooLarge(Exception ex) {
        return object(HttpStatus.valueOf(413), "upload.tooLarge", null);
    }

    /**
     * Lỗi không lường trước -> 500. Không trả chi tiết nội bộ (SQL, tên lớp...) cho client;
     * ghi log kèm mã tra cứu {@code errorId} để đối chiếu khi người dùng báo lỗi.
     */
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGlobalException(Exception ex, WebRequest request) {
        String errorId = UUID.randomUUID().toString().substring(0, 8);
        log.error("Lỗi không xử lý [{}] {}", errorId, request.getDescription(false), ex);
        Map<String, Object> errorDetails = new HashMap<>();
        errorDetails.put("status", HttpStatus.INTERNAL_SERVER_ERROR.value());
        errorDetails.put("message", messages.resolve("error.internal"));
        errorDetails.put("errorId", errorId);
        errorDetails.put("timestamp", System.currentTimeMillis());
        return new ResponseEntity<>(errorDetails, HttpStatus.INTERNAL_SERVER_ERROR);
    }

    // Lỗi ràng buộc trường -> 400, dạng {tênTrường: thông điệp} như trước
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidationExceptions(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new HashMap<>();
        ex.getBindingResult().getFieldErrors().forEach(error ->
                errors.put(error.getField(), error.getDefaultMessage()));
        return new ResponseEntity<>(errors, HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(TokenExpiredException.class)
    public ResponseEntity<Map<String, Object>> handleTokenExpired(TokenExpiredException ex) {
        return map(HttpStatus.UNAUTHORIZED, ex.getMessage(), "Token Expired");
    }

    @ExceptionHandler(InvalidTokenException.class)
    public ResponseEntity<Map<String, Object>> handleInvalidToken(InvalidTokenException ex) {
        return map(HttpStatus.BAD_REQUEST, ex.getMessage(), "Invalid Token");
    }

    // Đăng nhập sai -> 417 (giữ mã cũ, frontend đang xử lý theo mã này)
    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<Map<String, Object>> handleAuthenticationException(AuthenticationException ex) {
        return map(HttpStatus.EXPECTATION_FAILED, ex.getMessage(), "Invalid Token");
    }

    // CommonException -> theo statusCode truyền vào (trước đây khai báo nhầm kiểu tham số và luôn trả 417)
    @ExceptionHandler(CommonException.class)
    public ResponseEntity<Map<String, Object>> handleCommonException(CommonException ex) {
        HttpStatus status = HttpStatus.resolve(ex.getStatusCode());
        if (status == null) status = HttpStatus.EXPECTATION_FAILED;
        return map(status, ex.getMessage(), status.getReasonPhrase());
    }
}
