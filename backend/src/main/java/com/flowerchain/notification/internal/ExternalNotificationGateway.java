package com.flowerchain.notification.internal;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Outbound Email (Resend) & Zalo ZNS / SMS gateway.
 * Active automatically when production keys are provided; safe log-only no-op in local/test environments.
 */
@Component
public class ExternalNotificationGateway {

    private static final Logger log = LoggerFactory.getLogger(ExternalNotificationGateway.class);

    private final ObjectMapper objectMapper;
    private final String resendApiKey;
    private final String emailFrom;
    private final String zaloZnsUrl;
    private final String zaloZnsToken;
    private final HttpClient httpClient;

    public ExternalNotificationGateway(
            ObjectMapper objectMapper,
            @Value("${flowerchain.notification.resend-api-key:}") String resendApiKey,
            @Value("${flowerchain.notification.email-from:FlowerChain <no-reply@flowerchain.vn>}") String emailFrom,
            @Value("${flowerchain.notification.zalo-zns-url:}") String zaloZnsUrl,
            @Value("${flowerchain.notification.zalo-zns-token:}") String zaloZnsToken) {
        this.objectMapper = objectMapper;
        this.resendApiKey = resendApiKey == null ? "" : resendApiKey.trim();
        this.emailFrom = emailFrom;
        this.zaloZnsUrl = zaloZnsUrl == null ? "" : zaloZnsUrl.trim();
        this.zaloZnsToken = zaloZnsToken == null ? "" : zaloZnsToken.trim();
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    }

    public boolean isEmailEnabled() {
        return !resendApiKey.isBlank();
    }

    public boolean isZaloZnsEnabled() {
        return !zaloZnsUrl.isBlank() && !zaloZnsToken.isBlank();
    }

    public boolean sendEmail(String recipientEmail, String subject, String textBody) {
        if (recipientEmail == null || recipientEmail.isBlank()) {
            return false;
        }
        if (!isEmailEnabled()) {
            log.debug("Outbound email skipped (FLOWERCHAIN_RESEND_API_KEY not set): subject='{}'", subject);
            return false;
        }
        try {
            String json = objectMapper.writeValueAsString(Map.of(
                    "from", emailFrom,
                    "to", new String[] {recipientEmail},
                    "subject", subject,
                    "text", textBody));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.resend.com/emails"))
                    .timeout(Duration.ofSeconds(8))
                    .header("Authorization", "Bearer " + resendApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                return true;
            }
            log.warn("Resend email API failed with status={}", response.statusCode());
        } catch (Exception ex) {
            log.warn("Resend email delivery error: {}", ex.getMessage());
        }
        return false;
    }

    public boolean sendZaloZns(String phone, String templateTitle, String message) {
        if (phone == null || phone.isBlank() || !isZaloZnsEnabled()) {
            return false;
        }
        try {
            String json = objectMapper.writeValueAsString(Map.of(
                    "phone", phone,
                    "title", templateTitle,
                    "message", message));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(zaloZnsUrl))
                    .timeout(Duration.ofSeconds(8))
                    .header("Authorization", "Bearer " + zaloZnsToken)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            return response.statusCode() >= 200 && response.statusCode() < 300;
        } catch (Exception ex) {
            log.warn("Zalo ZNS delivery error: {}", ex.getMessage());
            return false;
        }
    }
}
