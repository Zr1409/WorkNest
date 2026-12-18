package com.backend.service.impl.account;

import com.nimbusds.jose.*;
import com.nimbusds.jose.crypto.MACSigner;
import com.nimbusds.jose.crypto.MACVerifier;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import lombok.RequiredArgsConstructor;
import com.backend.dto.request.account.AuthenticationDTORequest;
import com.backend.dto.request.account.IntrospectDTORequest;
import com.backend.dto.request.account.MfaLoginVerificationRequest;
import com.backend.dto.response.account.MfaChallengeResponse;
import com.backend.dto.response.account.RefreshTokenDTOResponse;
import com.backend.dto.response.account.AuthenticationDtoResponse;
import com.backend.dto.response.account.IntrospectDtoResponse;
import com.backend.entity.child.account.Account;
import com.backend.entity.child.account.User;
import com.backend.entity.child.account.client.Client;
import com.backend.entity.child.account.freelancer.Freelancer;
import com.backend.enums.RoleUser;
import com.backend.enums.StatusAccount;
import com.backend.exception.AuthenticationException;
import com.backend.exception.InvalidTokenException;
import com.backend.exception.TokenExpiredException;
import com.backend.repository.AccountRepository;
import com.backend.repository.ClientRepository;
import com.backend.repository.FreelancerRepository;
import com.backend.repository.UserRepository;
import com.backend.service.intf.account.AuthenticationService;
import org.hibernate.boot.model.naming.IllegalIdentifierException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.text.ParseException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Service
@RequiredArgsConstructor
public class AuthenticationServiceImpl implements AuthenticationService {

    private static final Logger log = LoggerFactory.getLogger(AuthenticationServiceImpl.class);
    private final AccountRepository accountRepository;
    private final UserRepository userRepository;
    private final FreelancerRepository freelancerRepository;
    private final ClientRepository clientRepository;
    private final MfaServiceImpl mfaService;
    private final PasswordEncoder passwordEncoder;
    private final com.backend.service.LoginAttemptGuard loginAttemptGuard;
    // ConcurrentHashMap: nhiều request đăng nhập chạy song song (trước đây HashMap thường)
    private final Map<String, AuthenticationContext> mfaPendingAuthentications = new ConcurrentHashMap<>();

    static final int MFA_MAX_ATTEMPTS = 5;
    static final long PENDING_TTL_MILLIS = 5 * 60 * 1000;

    @Value("${jwt.secret-key}")
    protected String SECRET_KEY;

    private static class AuthenticationContext {
        private final String email;
        private final String tempToken;
        private final long createdAt;
        private final Double lat;
        private final Double lng;
        private final AtomicInteger attempts = new AtomicInteger();

        public AuthenticationContext(String email, String tempToken, Double lat, Double lng) {
            this.email = email;
            this.tempToken = tempToken;
            this.createdAt = System.currentTimeMillis();
            this.lat = lat;
            this.lng = lng;
        }

        public boolean isExpired() {
            // Phiên hết hạn sau 5 phút
            return System.currentTimeMillis() - createdAt > PENDING_TTL_MILLIS;
        }
    }

    @Override
    public Object authenticate(AuthenticationDTORequest request) throws JOSEException {
        String email = request.getEmail();
        // Đếm lần thử TRƯỚC khi tra tài khoản/so mật khẩu (chống dò song song); quá giới hạn -> từ chối
        loginAttemptGuard.beforeAttempt(email);

        Account account = accountRepository.getByEmail(email).orElse(null);

        // Bước 1: Kiểm tra mật khẩu (cùng thông điệp với "không có tài khoản" để không dò được email)
        if (account == null || account.getPassword() == null
                || !passwordEncoder.matches(request.getPassword(), account.getPassword())) {
            loginAttemptGuard.failed();
            throw new AuthenticationException("auth.invalidCredentials");
        }
        loginAttemptGuard.succeeded(email);

        // Bước 2: Kiểm tra trạng thái tài khoản
        if(account.getStatus().equals(StatusAccount.LOCKED)){
            throw new AuthenticationException("auth.accountLocked");
        }

        // Bước 3: Kiểm tra xem tài khoản có bật 2FA không
        if (account.getMfaEnabled() != null && account.getMfaEnabled()) {
            return startMfaChallenge(account, request.getLat(), request.getLng());
        }

        // Nếu không bật 2FA, tiến hành đăng nhập bình thường
        return completeAuthentication(account, request.getLat(), request.getLng());
    }

    /**
     * Đăng nhập sau khi Google/GitHub đã xác thực email. Tài khoản bật 2FA vẫn phải nhập mã
     * (trước đây OAuth cấp token ngay, bỏ qua 2FA). Gọi khi tài khoản đã có vai trò và không bị khóa.
     */
    public Object loginAfterOAuth(Account account) throws JOSEException {
        if (account.getMfaEnabled() != null && account.getMfaEnabled()) {
            return startMfaChallenge(account, null, null);
        }
        return completeAuthentication(account, null, null);
    }

    /** Tạo phiên chờ nhập mã 2FA (5 phút, tối đa MFA_MAX_ATTEMPTS lần thử). */
    private MfaChallengeResponse startMfaChallenge(Account account, Double lat, Double lng) throws JOSEException {
        String email = account.getEmail();
        String tempToken = generateTempToken(account);
        mfaPendingAuthentications.put(email, new AuthenticationContext(email, tempToken, lat, lng));
        return MfaChallengeResponse.builder()
                .email(email)
                .requiresMfa(true)
                .tempToken(tempToken)
                .build();
    }

    @Override
    public AuthenticationDtoResponse verifyMfaAndLogin(MfaLoginVerificationRequest request) throws JOSEException {
        String email = request.getEmail();
        String tempToken = request.getTempToken();
        String mfaCode = request.getMfaCode();

        // Kiểm tra xem có phiên đăng nhập đang chờ xác thực không
        AuthenticationContext context = mfaPendingAuthentications.get(email);
        if (context == null) {
            throw new AuthenticationException("auth.mfa.sessionNotFound");
        }

        // Kiểm tra token tạm thời
        if (!context.tempToken.equals(tempToken)) {
            throw new AuthenticationException("auth.mfa.sessionNotFound");
        }

        // Kiểm tra hết hạn
        if (context.isExpired()) {
            mfaPendingAuthentications.remove(email);
            throw new AuthenticationException("auth.mfa.sessionExpired");
        }

        // Kiểm tra mã 2FA
        Account account = accountRepository.getByEmail(email)
                .orElseThrow(() -> new AuthenticationException("auth.accountNotFound"));

        // Giới hạn số lần thử mỗi phiên: không cho dò mã 6 chữ số trong 5 phút
        if (context.attempts.incrementAndGet() > MFA_MAX_ATTEMPTS) {
            mfaPendingAuthentications.remove(email);
            throw new AuthenticationException("auth.mfa.tooManyAttempts");
        }

        if (!mfaService.verifyCodeDuringAuthentication(email, mfaCode)) {
            throw new AuthenticationException("auth.mfa.invalidCode");
        }

        // Xóa phiên đăng nhập tạm thời
        mfaPendingAuthentications.remove(email);

        // Hoàn tất quá trình đăng nhập
        return completeAuthentication(account, context.lat, context.lng);
    }

    private String generateTempToken(Account account) throws JOSEException {
        JWSHeader jwsHeader = new JWSHeader(JWSAlgorithm.HS256);

        JWTClaimsSet jwtClaimsSet = new JWTClaimsSet.Builder()
                .subject(account.getEmail())
                .jwtID(generateUUID())
                .issuer("talent_hubs.com")
                .claim("type", "temp") // Token tạm thời
                .issueTime(new Date())
                .expirationTime(Date.from(Instant.now().plus(5, ChronoUnit.MINUTES))) // Hết hạn sau 5 phút
                .build();

        Payload payload = new Payload(jwtClaimsSet.toJSONObject());
        JWSObject jwsObject = new JWSObject(jwsHeader, payload);
        jwsObject.sign(new MACSigner(SECRET_KEY.getBytes()));

        return jwsObject.serialize();
    }
    /**
     * Phương thức để hoàn tất quá trình đăng nhập sau khi xác thực thành công
     */
    private AuthenticationDtoResponse completeAuthentication(Account account, Double lat, Double lng) throws JOSEException {
        // users.id không nhất thiết bằng account.id: liên kết đúng là users.account_id
        User user = userRepository.findByAccount_Id(account.getId());
        if (user == null) throw new AuthenticationException("auth.accountNotFound");

        Long userId = user.getId();
        Long freelancerId = null;
        Long clientId = null;

        if (account.getRole().equals(RoleUser.FREELANCER)) {
            Freelancer freelancer = freelancerRepository.findByUserId(user.getId())
                    .orElseThrow(() -> new IllegalIdentifierException("Không tìm thấy freelancer với id: " + user.getId()));

            freelancerId = freelancer.getId();
        } else if (account.getRole().equals(RoleUser.CLIENT)) {
            Client client = clientRepository.findByUserId(user.getId())
                    .orElseThrow(() -> new IllegalIdentifierException("Không tìm thấy client với id: " + user.getId()));

            clientId = client.getId();
        }

        if (lat != null && lat != 0){
            account.setLat(lat);
        }
        if (lng != null && lng != 0) {
            account.setLng(lng);
        }
        Instant now = Instant.now();
        Instant expiration = now.plus(1, ChronoUnit.MINUTES); // TTL 1 phút
        long ttlSeconds = expiration.getEpochSecond() - now.getEpochSecond();

        accountRepository.save(account);

        // Trả về kết quả
        return AuthenticationDtoResponse.builder()
                .accessToken(generateAccessToken(account))
                .refreshToken(generateRefreshToken(account))
                .userId(userId)
                .freelancerId(freelancerId)
                .clientId(clientId)
                .role(account.getRole())
                .lat(account.getLat() != null ? account.getLat() : 0)
                .lng(account.getLng() != null ? account.getLng() : 0)
                .email(account.getEmail())
                .mfaEnabled(account.getMfaEnabled() != null ? account.getMfaEnabled() : false)
                .expiresIn(ttlSeconds)
                .build();
    }


    @Override
    public IntrospectDtoResponse introspect(IntrospectDTORequest request) throws JOSEException, ParseException {
        String accessToken = request.getAccessToken();
        SignedJWT signedJWT = verifyJWT(accessToken);
        // Khóa tài khoản phải có hiệu lực ngay, không đợi access token hết hạn
        String email = signedJWT.getJWTClaimsSet().getSubject();
        Account account = accountRepository.findByEmail(email).orElse(null);
        if (account == null || account.getStatus() == StatusAccount.LOCKED) {
            throw new InvalidTokenException("auth.accountLocked");
        }
        rejectIfRevoked(signedJWT, account);
        return IntrospectDtoResponse.builder()
                .isValid(true)
                .build();
    }

    /** Danh tính lấy từ DB cho người đang giữ token; giao diện dựa vào đây thay cho localStorage. */
    public AuthenticationDtoResponse session(com.backend.service.CurrentUserService.CurrentUser me) {
        Account account = me.account();
        Long userId = me.user() == null ? null : me.user().getId();
        return AuthenticationDtoResponse.builder()
                .userId(userId)
                .freelancerId(userId == null || account.getRole() != RoleUser.FREELANCER ? null
                        : freelancerRepository.findByUserId(userId).map(Freelancer::getId).orElse(null))
                .clientId(userId == null || account.getRole() != RoleUser.CLIENT ? null
                        : clientRepository.findByUserId(userId).map(Client::getId).orElse(null))
                .role(account.getRole())
                .email(account.getEmail())
                .mfaEnabled(Boolean.TRUE.equals(account.getMfaEnabled()))
                .build();
    }

    @Override
    public RefreshTokenDTOResponse refreshToken(String refreshToken) throws JOSEException, ParseException {
        // Kiểm tra chữ ký, hạn dùng và loại token ("refresh")
        verifyRefreshToken(refreshToken);
        String email = SignedJWT.parse(refreshToken).getJWTClaimsSet().getSubject();
        Account account = accountRepository.findByEmail(email)
                .orElseThrow(() -> new InvalidTokenException("Tài khoản không tồn tại."));
        if (StatusAccount.LOCKED.equals(account.getStatus())) {
            throw new InvalidTokenException("Tài khoản đã bị khóa.");
        }
        rejectIfRevoked(SignedJWT.parse(refreshToken), account);
        return RefreshTokenDTOResponse.builder()
                .accessToken(generateAccessToken(account))
                .build();
    }

    @Override
    @org.springframework.transaction.annotation.Transactional
    public void logout(Account account) {
        Account managed = accountRepository.findById(account.getId())
                .orElseThrow(() -> new InvalidTokenException("auth.accountLocked"));
        managed.setTokenValidAfter(LocalDateTime.now());
        accountRepository.save(managed);
    }

    /**
     * Token phát hành trước {@code account.tokenValidAfter} (đăng xuất, đặt lại mật khẩu) bị từ chối.
     * {@code iat} chỉ có độ phân giải giây nên so sánh theo giây: token cấp trong cùng giây với lúc đăng
     * xuất vẫn qua — đánh đổi chấp nhận được để phiên đăng nhập lại ngay sau đó không bị chặn nhầm.
     */
    private static void rejectIfRevoked(SignedJWT jwt, Account account) throws ParseException {
        LocalDateTime validAfter = account.getTokenValidAfter();
        if (validAfter == null) return;
        Date issuedAt = jwt.getJWTClaimsSet().getIssueTime();
        long cutoff = validAfter.atZone(java.time.ZoneId.systemDefault()).toEpochSecond();
        if (issuedAt == null || issuedAt.toInstant().getEpochSecond() < cutoff) {
            throw new InvalidTokenException("auth.sessionRevoked");
        }
    }


    private void verifyRefreshToken(String refreshToken) throws JOSEException {
        try {
            SignedJWT signedJWT = SignedJWT.parse(refreshToken);
            JWSVerifier verifier = new MACVerifier(SECRET_KEY.getBytes());

            if (!signedJWT.verify(verifier)) {
                throw new InvalidTokenException("Refresh Token không hợp lệ.");
            }

            // Kiểm tra thời gian hết hạn
            Date expirationTime = signedJWT.getJWTClaimsSet().getExpirationTime();
            if (expirationTime.before(new Date())) {
                throw new TokenExpiredException("Refresh Token đã hết hạn.");
            }

            // Xác minh đây là Refresh Token
            verifyTokenType(signedJWT, "refresh");
        } catch (ParseException e) {
            throw new JOSEException("Không thể parse Refresh Token.", e);
        }
    }

//    private Account getAccountFromRefreshToken(String refreshToken) throws JOSEException, ParseException {
//        // Giải mã refreshToken để lấy các claims
//        SignedJWT signedJWT = SignedJWT.parse(refreshToken);
//        JWSVerifier verifier = new MACVerifier(SECRET_KEY.getBytes());
//
//        // Xác minh refresh token hợp lệ (kiểm tra chữ ký và thời gian hết hạn)
//        if (!signedJWT.verify(verifier)) {
//            throw new JOSEException("Invalid refresh token signature.");
//        }
//
//        // Lấy các claim từ refresh token
//        JWTClaimsSet claims = signedJWT.getJWTClaimsSet();
//        String email = claims.getSubject();  // Subject là email người dùng, bạn có thể thay đổi tùy theo cách lưu trong token
//
//        // Lấy account từ cơ sở dữ liệu dựa trên email (hoặc thông tin khác từ token)
//        return accountRepository.getByEmail(email)
//                .orElseThrow(() -> new IllegalIdentifierException("Tài khoản không tồn tại."));
//    }
//
////    private String extractEmailFromToken(String refreshToken) throws JOSEException {
////        try {
////            SignedJWT signedJWT = SignedJWT.parse(refreshToken);
////            return signedJWT.getJWTClaimsSet().getSubject(); // Giả sử email được lưu trong subject
////        } catch (ParseException e) {
////            throw new ApplicationContextException("Không thể trích xuất email từ Refresh Token.", e);
////        }
////    }

    public String generateAccessToken(Account account) throws JOSEException {
        RoleUser roleName = account.getRole();
        String userName = account.getEmail();

        JWSHeader jwsHeader = new JWSHeader(JWSAlgorithm.HS256);

        JWTClaimsSet jwtClaimsSet = new JWTClaimsSet.Builder()
                .subject(userName)
                .jwtID(generateUUID())
                .issuer("talent_hubs.com")
                .claim("type", "access") // Thêm claim "type"
                .claim("scope", roleName)
                .issueTime(new Date())
                .expirationTime(Date
                        .from(Instant.now()
                                .plus(1, ChronoUnit.HOURS))) // Ví dụ: access token hết hạn trong 1 giờ
                .build();

        Payload payload = new Payload(jwtClaimsSet.toJSONObject());

        JWSObject jwsObject = new JWSObject(jwsHeader, payload);

        jwsObject.sign(new MACSigner(SECRET_KEY.getBytes()));
        return jwsObject.serialize();
    }

    public String generateRefreshToken(Account account) throws JOSEException {
        String userName = account.getEmail();

        JWSHeader jwsHeader = new JWSHeader(JWSAlgorithm.HS256);

        JWTClaimsSet jwtClaimsSet = new JWTClaimsSet.Builder()
                .subject(userName)
                .jwtID(generateUUID())
                .issuer("talent_hubs.com")
                .claim("type", "refresh") // Thêm claim "type"
                .issueTime(new Date())
                .expirationTime(Date.from(Instant.now().plus(7, ChronoUnit.DAYS))) // Ví dụ: refresh token hết hạn trong 30 ngày
                .build();

        Payload payload = new Payload(jwtClaimsSet.toJSONObject());

        JWSObject jwsObject = new JWSObject(jwsHeader, payload);

        jwsObject.sign(new MACSigner(SECRET_KEY.getBytes()));
        return jwsObject.serialize();
    }

    private String generateUUID() {
        return UUID.randomUUID().toString();
    }
    private SignedJWT verifyJWT(String accessToken) throws ParseException, JOSEException {
        SignedJWT signedJWT = SignedJWT.parse(accessToken);
        JWSVerifier verifier = new MACVerifier(SECRET_KEY.getBytes());

        // Kiểm tra chữ ký
        if (!signedJWT.verify(verifier)) {
            throw new InvalidTokenException("Token không hợp lệ.");
        }

        // Kiểm tra thời gian hết hạn
        Date expirationTime = signedJWT.getJWTClaimsSet().getExpirationTime();
        if (expirationTime.before(new Date())) {
            throw new TokenExpiredException("Token đã hết hạn.");
        }

        // Xác minh đây là Access Token
        verifyTokenType(signedJWT, "access");

        return signedJWT;
    }

    private void verifyTokenType(SignedJWT signedJWT, String expectedType) throws ParseException, JOSEException {
        String tokenType = signedJWT.getJWTClaimsSet().getStringClaim("type");
        if (!expectedType.equals(tokenType)) {
            throw new InvalidTokenException("Token không hợp lệ cho mục đích này.");
        }
    }

}
