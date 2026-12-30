package com.backend.config.webApiConfig;

import com.backend.service.impl.project.DeliveryFiles;
import jakarta.servlet.MultipartConfigElement;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.servlet.autoconfigure.MultipartProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.MultipartHttpServletRequest;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** The servlet has one multipart ceiling. Retain the configured limits on all other handlers. */
@Configuration
@RequiredArgsConstructor
public class DeliveryMultipartConfig implements WebMvcConfigurer, HandlerInterceptor {
    private final MultipartProperties limits;

    @Bean
    MultipartConfigElement multipartConfigElement() {
        var defaults = limits.createMultipartConfig();
        return new MultipartConfigElement(defaults.getLocation(),
                Math.max(defaults.getMaxFileSize(), DeliveryFiles.MAX_BYTES),
                Math.max(defaults.getMaxRequestSize(), DeliveryFiles.MAX_BYTES + 1024 * 1024),
                defaults.getFileSizeThreshold());
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).excludePathPatterns("/api/v1/work-projects/*/deliverables");
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        if (!(request instanceof MultipartHttpServletRequest)) return true;
        long perFile = limits.getMaxFileSize().toBytes();
        long total = limits.getMaxRequestSize().toBytes();
        if (total >= 0 && request.getContentLengthLong() > total) throw new MaxUploadSizeExceededException(total);
        long bytes = 0;
        for (var part : request.getParts()) {
            if (perFile >= 0 && part.getSize() > perFile) throw new MaxUploadSizeExceededException(perFile);
            bytes += part.getSize();
            if (total >= 0 && bytes > total) throw new MaxUploadSizeExceededException(total);
        }
        return true;
    }
}
