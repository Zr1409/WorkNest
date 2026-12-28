package com.backend.service.chatbot;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import java.net.http.HttpHeaders;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GeminiModelsTest {
    private final Clock clock=mock(Clock.class);
    private final String primary="gemini-3.5-flash-lite";
    private final String backup="gemini-3.1-flash-lite";
    private final GeminiModels pool=new GeminiModels(primary, primary+", "+backup+",invalid, "+backup,clock);
    private final ObjectMapper json=new ObjectMapper();
    private final HttpHeaders empty=HttpHeaders.of(Map.of(),(k,v)->true);
    private final Instant start=Instant.parse("2026-12-28T07:58:00Z");

    @Test
    void dailyLimitIsResetAtMidnightPacificAndOnlyBlocksTheExhaustedModel() {
        when(clock.instant()).thenReturn(start);
        assertEquals(List.of(primary,backup),pool.order());
        assertTrue(pool.onFailure(primary,429,empty,json.readTree("""
                {"message":"You exceeded your current quota, please check your plan and billing details.",
                 "details":[{"violations":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]},
                            {"retryDelay":"5s"}]}
                """)));
        when(clock.instant()).thenReturn(start.plusSeconds(119));
        assertFalse(pool.available(primary));
        assertTrue(pool.available(backup));
        when(clock.instant()).thenReturn(start.plusSeconds(120));
        assertTrue(pool.available(primary));
    }

    @Test
    void retryAfterAndRetryInfoBothApplyAndOlderErrorsCannotShortenPause() {
        when(clock.instant()).thenReturn(start);
        var headers=HttpHeaders.of(Map.of("Retry-After",List.of("90")),(a,b)->true);
        pool.onFailure(primary,429,headers,json.readTree("""
                {"details":[{"retryDelay":"91.4s"}]}
                """));
        pool.onFailure(primary,503,empty,null);
        when(clock.instant()).thenReturn(start.plusSeconds(91));
        assertFalse(pool.available(primary));
        when(clock.instant()).thenReturn(start.plusSeconds(92));
        assertTrue(pool.available(primary));
        pool.onFailure(primary,429,headers,null);
        when(clock.instant()).thenReturn(start.plusSeconds(180));
        assertFalse(pool.available(primary));
        when(clock.instant()).thenReturn(start.plusSeconds(182));
        assertTrue(pool.available(primary));
    }

    @Test
    void projectWideLimitsCannotBeResolvedByChangingModels() {
        when(clock.instant()).thenReturn(start);
        assertFalse(pool.onFailure(primary,429,empty,json.readTree("""
                {"details":[{"violations":[{"quotaId":"RequestsPerMinutePerProject"}]}]}
                """)));
        assertFalse(pool.available(primary));
        assertFalse(pool.available(backup));
        when(clock.instant()).thenReturn(start.plusSeconds(61));
        assertTrue(pool.available(backup));
    }
}
