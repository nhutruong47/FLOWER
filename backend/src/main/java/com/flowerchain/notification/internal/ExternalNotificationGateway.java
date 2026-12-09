package com.flowerchain.notification.internal;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Outbound customer messages: email through Resend and Zalo ZNS template messages (TASK-044).
 * Each channel is active only when its keys are configured; otherwise sending is a logged no-op.
 * Recipient addresses and phone numbers are never logged.
 */
@Component
public class ExternalNotificationGateway {

    private static final Logger log = LoggerFactory.getLogger(ExternalNotificationGateway.class);
    static final String DEFAULT_ZNS_URL = "https://business.openapi.zalo.me/message/template";
    private static final String RESEND_URL = "https://api.resend.com/emails";

    private final ObjectMapper objectMapper;
    private final String resendApiKey;
    private final String emailFrom;
    private final String zaloZnsUrl;
    private final String zaloZnsToken;
    private final String zaloZnsTemplateId;
    private final HttpClient httpClient;

    public ExternalNotificationGateway(
            ObjectMapper objectMapper,
            @Value("${flowerchain.notification.resend-api-key:}") String resendApiKey,
            @Value("${flowerchain.notification.email-from:FlowerChain <no-reply@flowerchain.vn>}") String emailFrom,
            @Value("${flowerchain.notification.zalo-zns-url:}") String zaloZnsUrl,
            @Value("${flowerchain.notification.zalo-zns-token:}") String zaloZnsToken,
            @Value("${flowerchain.notification.zalo-zns-template-id:}") String zaloZnsTemplateId) {
        this.objectMapper = objectMapper;
        this.resendApiKey = trim(resendApiKey);
        this.emailFrom = trim(emailFrom);
        this.zaloZnsUrl = trim(zaloZnsUrl).isBlank() ? DEFAULT_ZNS_URL : trim(zaloZnsUrl);
        this.zaloZnsToken = trim(zaloZnsToken);
        this.zaloZnsTemplateId = trim(zaloZnsTemplateId);
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    }

    public boolean isEmailEnabled() {
        return !resendApiKey.isBlank() && !emailFrom.isBlank();
    }

    public boolean isZaloZnsEnabled() {
        return !zaloZnsToken.isBlank() && !zaloZnsTemplateId.isBlank();
    }

    public boolean sendEmail(String recipientEmail, String subject, String textBody) {
        if (recipientEmail == null || recipientEmail.isBlank() || !isEmailEnabled()) {
            return false;
        }
        try {
            String json = objectMapper.writeValueAsString(Map.of(
                    "from", emailFrom,
                    "to", new String[] {recipientEmail},
                    "subject", subject,
                    "text", textBody));
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(RESEND_URL))
                    .timeout(Duration.ofSeconds(8))
                    .header("Authorization", "Bearer " + resendApiKey)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 == 2) {
                return true;
            }
            log.warn("Resend email API failed with status={}", response.statusCode());
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch (Exception ex) {
            log.warn("Resend email delivery error: {}", ex.getClass().getSimpleName());
        }
        return false;
    }

    /**
     * Sends the configured ZNS template. The template registered with Zalo must declare the parameters
     * {@code order_code}, {@code customer_name}, {@code status} and {@code amount}.
     */
    public boolean sendZaloZns(String phone, String trackingId, Map<String, String> templateData) {
        String zaloPhone = toZaloPhone(phone);
        if (zaloPhone == null || !isZaloZnsEnabled()) {
            return false;
        }
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("phone", zaloPhone);
            body.put("template_id", zaloZnsTemplateId);
            body.put("template_data", templateData);
            body.put("tracking_id", trackingId);
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(zaloZnsUrl))
                    .timeout(Duration.ofSeconds(8))
                    .header("access_token", zaloZnsToken)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() / 100 == 2) {
                JsonNode root = objectMapper.readTree(response.body());
                if (root.path("error").asInt(-1) == 0) {
                    return true;
                }
                log.warn("Zalo ZNS refused the message: error={}", root.path("error").asText());
            } else {
                log.warn("Zalo ZNS API failed with status={}", response.statusCode());
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
        } catch (Exception ex) {
            log.warn("Zalo ZNS delivery error: {}", ex.getClass().getSimpleName());
        }
        return false;
    }

    /** Vietnamese mobile number in Zalo's format (84xxxxxxxxx), or null when it is not one. */
    static String toZaloPhone(String phone) {
        if (phone == null) {
            return null;
        }
        String digits = phone.replaceAll("\\D", "");
        if (digits.startsWith("0") && digits.length() == 10) {
            return "84" + digits.substring(1);
        }
        if (digits.startsWith("84") && digits.length() == 11) {
            return digits;
        }
        return null;
    }

    private static String trim(String value) {
        return value == null ? "" : value.trim();
    }
}
