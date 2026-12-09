package com.flowerchain.shared.security;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.shared.api.FlowerChainException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

/**
 * Cloudflare Turnstile anti-bot verifier for customer registration, customer login and staff login (TASK-044).
 * Enforced only when both FLOWERCHAIN_TURNSTILE_SECRET_KEY and FLOWERCHAIN_TURNSTILE_SITE_KEY are set, so the
 * server never demands a token that the shop pages cannot produce; the site key is served to the pages by
 * {@code GET /api/v1/public/turnstile}.
 */
@Service
public class TurnstileVerifier {

    private static final Logger log = LoggerFactory.getLogger(TurnstileVerifier.class);

    private final ObjectMapper objectMapper;
    private final String secretKey;
    private final String siteKey;
    private final HttpClient httpClient;

    public TurnstileVerifier(
            ObjectMapper objectMapper,
            @Value("${flowerchain.security.turnstile-secret-key:}") String secretKey,
            @Value("${flowerchain.security.turnstile-site-key:}") String siteKey) {
        this.objectMapper = objectMapper;
        this.secretKey = secretKey == null ? "" : secretKey.trim();
        this.siteKey = siteKey == null ? "" : siteKey.trim();
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        // Security review of TASK-044, finding #12: a half-set configuration would silently leave bot protection
        // off. Refuse to start instead, so the mistake is seen at deployment.
        if (this.secretKey.isBlank() != this.siteKey.isBlank()) {
            throw new IllegalStateException(
                    "Turnstile is half configured: set both FLOWERCHAIN_TURNSTILE_SECRET_KEY and "
                            + "FLOWERCHAIN_TURNSTILE_SITE_KEY, or neither.");
        }
    }

    public boolean isEnabled() {
        return !secretKey.isBlank() && !siteKey.isBlank();
    }

    /** The public site key the pages render the widget with; null when verification is off. */
    public String siteKeyOrNull() {
        return isEnabled() ? siteKey : null;
    }

    public void verifyOrThrow(String token, String remoteIp) {
        if (!isEnabled()) {
            return;
        }
        if (token == null || token.isBlank()) {
            throw FlowerChainException.badRequest(
                    "BOT_VERIFICATION_REQUIRED", "Human verification token is required.");
        }
        try {
            StringBuilder form = new StringBuilder();
            form.append("secret=").append(URLEncoder.encode(secretKey, StandardCharsets.UTF_8));
            form.append("&response=").append(URLEncoder.encode(token.trim(), StandardCharsets.UTF_8));
            if (remoteIp != null && !remoteIp.isBlank()) {
                form.append("&remoteip=").append(URLEncoder.encode(remoteIp.trim(), StandardCharsets.UTF_8));
            }
            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://challenges.cloudflare.com/turnstile/v0/siteverify"))
                    .timeout(Duration.ofSeconds(6))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString(form.toString()))
                    .build();
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() != 200) {
                log.warn("Turnstile verification returned HTTP {}", response.statusCode());
                throw FlowerChainException.badRequest("BOT_VERIFICATION_FAILED", "Could not verify human challenge.");
            }
            JsonNode root = objectMapper.readTree(response.body());
            if (!root.path("success").asBoolean(false)) {
                throw FlowerChainException.badRequest("BOT_VERIFICATION_FAILED", "Human verification failed. Please retry.");
            }
        } catch (FlowerChainException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("Turnstile network error: {}", ex.getMessage());
            throw FlowerChainException.badRequest("BOT_VERIFICATION_FAILED", "Could not verify human challenge.");
        }
    }
}
