package com.backend.service.chat;

import com.backend.entity.child.account.User;
import com.backend.exception.BadRequestException;
import com.backend.exception.NotFoundException;
import com.backend.service.CurrentUserService;
import com.backend.repository.UserRepository;
import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

@Service
public class ChatAttachmentService {

    private final CurrentUserService currentUserService;
    private final UserRepository userRepository;
    private final Cloudinary cloudinary;

    public ChatAttachmentService(
            CurrentUserService currentUserService,
            UserRepository userRepository,
            @Value("${cloudinary.cloud-name}") String cloudName,
            @Value("${cloudinary.api-key}") String apiKey,
            @Value("${cloudinary.api-secret}") String apiSecret) {
        this.currentUserService = currentUserService;
        this.userRepository = userRepository;
        this.cloudinary = new Cloudinary(ObjectUtils.asMap(
                "cloud_name", cloudName,
                "api_key", apiKey,
                "api_secret", apiSecret));
    }

    public String upload(MultipartFile file, Long recipientId) {
        var current = currentUserService.requireCurrentUser();
        User sender = current.user();
        if (sender == null || sender.getId() == null || recipientId == null || sender.getId().equals(recipientId)) {
            throw new BadRequestException("chat.attachmentInvalid");
        }
        userRepository.findById(recipientId)
                .orElseThrow(() -> new NotFoundException("chat.recipientNotFound"));

        ChatAttachmentFiles.requireSupported(file);
        String safeName = ChatAttachmentFiles.safeDisplayName(file.getOriginalFilename());
        String publicId = UUID.randomUUID() + "-" + safeName;
        try {
            Map<?, ?> upload = cloudinary.uploader().upload(file.getBytes(), ObjectUtils.asMap(
                    "resource_type", "raw",
                    "type", "authenticated",
                    "public_id", publicId,
                    "display_name", safeName,
                    "folder", "worknest_chat_attachment"));

            // Raw files require the extension in their public ID. Authenticated delivery
            // keeps the signed URL in the chat message as a non-guessable bearer link.
            String signedUrl = cloudinary.url()
                    .secure(true)
                    .resourceType("raw")
                    .type("authenticated")
                    .signed(true)
                    .publicId(upload.get("public_id"))
                    .generate();
            // A fragment is not sent to Cloudinary, so it cannot affect signed delivery.
            return signedUrl + "#name=" + URLEncoder.encode(safeName, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new BadRequestException("chat.attachmentUploadFailed");
        }
    }
}
