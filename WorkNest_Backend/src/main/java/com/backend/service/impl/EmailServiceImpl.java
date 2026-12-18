package com.backend.service.impl;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import com.backend.entity.child.account.PasswordResetToken;
import com.backend.enums.EmailType;
import com.backend.repository.PasswordResetTokenRepository;
import com.backend.service.intf.EmailService;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Random;

@Service
@RequiredArgsConstructor
public class EmailServiceImpl implements EmailService {

    private final JavaMailSender mailSender;
    private final PasswordResetTokenRepository passwordResetTokenRepository;

    @Override
    public Boolean sendEmail(String to, EmailType emailType, String body) {
        // Thiếu địa chỉ thì không gửi, và không được làm hỏng nghiệp vụ đang gọi
        if (to == null || to.isBlank()) return false;
        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper;
        String htmlBody = createEmailBody(to, emailType, body);

        try {
            helper = new MimeMessageHelper(message, true);
            helper.setTo(to);
            helper.setSubject(getSubjectForEmailType(emailType));
            helper.setText(htmlBody, true);
            mailSender.send(message);
            return true;
        } catch (MessagingException | MailException e) {
            System.err.println("Không gửi được email " + emailType + ": " + e.getClass().getSimpleName());
            return false;
        }
    }

    public String generateOtp() {
        Random random = new java.security.SecureRandom();
        int otp = 100000 + random.nextInt(900000);
        return String.valueOf(otp);
    }

    public Boolean sendOtpEmail(String to) {
        String otp = generateOtp();
        PasswordResetToken passwordResetToken = new PasswordResetToken();
        passwordResetToken.setOtp(otp);
        passwordResetToken.setEmail(to);
        passwordResetToken.setExpiryDate(LocalDateTime.now().plusMinutes(5)); // đúng với nội dung email
        // Mỗi email chỉ một mã còn hiệu lực
        passwordResetTokenRepository.deleteAll(passwordResetTokenRepository.findAllByEmail(to));
        passwordResetTokenRepository.save(passwordResetToken);
        return sendEmail(to, EmailType.OTP, otp);
    }

    private String getSubjectForEmailType(EmailType emailType) {
        switch (emailType) {
            case REGISTER_SUCCESS:
                return "Chào mừng bạn đến với WorkNest";
            case FREELANCER_APPROVED:
                return "Hồ sơ freelancer của bạn đã được duyệt - WorkNest";
            case OTP:
                return "Mã xác thực OTP - WorkNest";
            case FREELANCER_REJECTED:
                return "Cập nhật về hồ sơ freelancer của bạn - WorkNest";
            case PASSWORD_RESET:
                return "Yêu cầu đặt lại mật khẩu - WorkNest";
            case COMPANY_VERIFICATION_REQUEST:
                return "Yêu cầu xác thực thông tin doanh nghiệp - WorkNest";
            case JOB_NOTIFICATION:
                return "Công việc mới phù hợp với kỹ năng của bạn - WorkNest";
            default:
                return "Thông báo từ WorkNest";
        }
    }

    private String createEmailBody(String to, EmailType emailType, String body) {
        String baseStyle = """
            <style>
                .email-container {
                    max-width: 600px;
                    margin: 0 auto;
                    padding: 20px;
                    font-family: 'Arial', sans-serif;
                    line-height: 1.6;
                }
                .header {
                    background: #122B39;
                    color: white;
                    padding: 30px;
                    border-radius: 10px 10px 0 0;
                    text-align: center;
                }
                .content {
                    background: #ffffff;
                    padding: 30px;
                    border-radius: 0 0 10px 10px;
                    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
                }
                .button {
                    display: inline-block;
                    padding: 12px 24px;
                    background: #007E78;
                    color: white;
                    text-decoration: none;
                    border-radius: 6px;
                    margin: 20px 0;
                    font-weight: bold;
                    transition: background 0.3s ease;
                }
                .footer {
                    text-align: center;
                    margin-top: 30px;
                    padding-top: 20px;
                    border-top: 1px solid #eee;
                    color: #666;
                    font-size: 14px;
                }
            </style>
            """;

        String htmlStart = """
            <html>
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                %s
            </head>
            <body style="background-color: #f4f4f5; margin: 0; padding: 20px;">
                <div class="email-container">
            """.formatted(baseStyle);

        String headerContent = """
            <div class="header">
                <div class="logo" style="font-size: 24px; font-weight: 800; letter-spacing: -0.5px;">Work<span style="color: #7FD1C7;">Nest</span></div>
                <div style="font-size: 13px; color: #B7D9CA; margin-top: 4px;">Where Talent Meets Opportunity.</div>
            </div>
            """;

        String contentStart = "<div class=\"content\">";
        String mainContent = "";

        switch (emailType) {
            case REGISTER_SUCCESS:
                mainContent = """
                    <h2 style="color: #007E78; margin-bottom: 20px;">Chào mừng bạn đến với WorkNest</h2>
                    <p>Xin chào %s,</p>
                    <p>We're thrilled to have you join our community! Your registration was successful, and you're now part of a growing network of talented professionals.</p>
                    <p>Here's what you can do next:</p>
                    <ul style="padding-left: 20px;">
                        <li>Complete your profile</li>
                        <li>Browse available projects</li>
                        <li>Connect with other professionals</li>
                    </ul>
                    <a href="#" class="button">Get Started</a>
                    """.formatted(to);
                break;
            case OTP:
                mainContent = """
                    <h2 style="color: #007E78; margin-bottom: 20px;">Your OTP Code</h2>
                    <p>Hello %s,</p>
                    <p>Your One-Time Password (OTP) is:</p>
                    <h3 style="color: #007E78; font-size: 32px; text-align: center;">%s</h3>
                    <p>Please use this code to complete your action.</p>
                    <p>This OTP is valid for 5 minutes.</p>
                    """.formatted(to, body);
                break;
            case COMPANY_VERIFICATION_REQUEST:
                mainContent = """
                    <h2 style="color: #007E78; margin-bottom: 20px;">Yêu cầu xác thực thông tin công ty</h2>
                    <p>Xin chào %s,</p>
                    <p>Bạn đã đăng ký tài khoản với tư cách là nhà tuyển dụng trên nền tảng WorkNest.</p>
                    <p>Để chúng tôi có thể xác thực tài khoản (nếu bạn là đại diện của một doanh nghiệp), vui lòng phản hồi email này và cung cấp các thông tin sau:</p>
                    <ul>
                        <li><strong>Tên công ty</strong></li>
                        <li><strong>Mã số thuế</strong></li>
                        <li><strong>Số ĐKKD</strong> (nếu khác mã số thuế)</li>
                        <li><strong>Số điện thoại liên hệ</strong></li>
                        <li><strong>Địa chỉ công ty</strong></li>
                        <li><strong>Website (nếu có)</strong></li>
                    </ul>
                    <p>Thông tin này sẽ được bảo mật và chỉ sử dụng nhằm mục đích xác minh doanh nghiệp.</p>
                    <p>Cảm ơn bạn đã đồng hành cùng WorkNest.</p>
                    """.formatted(to);
                break;
            case JOB_NOTIFICATION:
                mainContent = """
                <h2 style="color: #007E78; margin-bottom: 20px;">Cơ Hội Công Việc Mới</h2>
                <p>Xin chào %s,</p>
                <p>%s</p>
                <p>Truy cập WorkNest để xem chi tiết công việc và ứng tuyển!</p>
                <p>Đừng bỏ lỡ cơ hội thể hiện kỹ năng của bạn!</p>
                """.formatted(to, body);
                break;
            default:
                mainContent = "<p>Notification email</p>";
        }

        String footer = """
                </div>
                <div class="footer">
                    <p>© %d WorkNest. Mọi quyền được bảo lưu.</p>
                </div>
            </div>
            </body>
            </html>
            """.formatted(java.time.Year.now().getValue());

        return htmlStart + headerContent + contentStart + mainContent + footer;
    }
}