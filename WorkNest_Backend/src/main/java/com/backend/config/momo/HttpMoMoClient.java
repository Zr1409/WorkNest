package com.backend.config.momo;

import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.BufferingClientHttpRequestFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.time.Duration;
import java.util.Map;

@Component
public class HttpMoMoClient implements MoMoClient {

    private final RestClient restClient;

    public HttpMoMoClient() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(10));
        factory.setReadTimeout(Duration.ofSeconds(30));
        // Đệm body để luôn gửi Content-Length (không gửi chunked)
        this.restClient = RestClient.builder().requestFactory(new BufferingClientHttpRequestFactory(factory)).build();
    }

    @Override
    public Map<String, Object> create(String endpoint, Map<String, Object> body) {
        return restClient.post()
                .uri(endpoint)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(new ParameterizedTypeReference<Map<String, Object>>() { });
    }
}
