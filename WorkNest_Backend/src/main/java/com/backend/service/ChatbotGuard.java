package com.backend.service;

import com.backend.exception.BadRequestException;
import org.springframework.stereotype.Component;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Component
public class ChatbotGuard {
    public static class Busy extends RuntimeException {}
    private final AttemptLimiter limiter = new AttemptLimiter(System::currentTimeMillis,60_000);

    public void check(String session, String message) {
        String ip = RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attrs
                ? attrs.getRequest().getRemoteAddr() : "local";
        if (!limiter.tryAcquire("ip:"+ip,90)) throw new Busy();
        if (session==null || !session.matches("[a-zA-Z0-9_-]{1,128}") || message==null ||
                message.isBlank() || message.length()>500 || message.indexOf(0)>=0)
            throw new BadRequestException("Tin nhắn không hợp lệ hoặc dài quá 500 ký tự.");
        if (!limiter.tryAcquire("session:"+session,30)) throw new Busy();
    }

    public boolean allowAi() {return limiter.tryAcquire("ai",20);}
}
