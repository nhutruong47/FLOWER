package com.flowerchain.shared.web;

import com.flowerchain.shared.security.TurnstileVerifier;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Public: tells the shop and admin pages whether to show the Cloudflare Turnstile challenge (TASK-044). */
@RestController
public class TurnstileConfigController {

    public record TurnstileConfigDto(boolean enabled, String siteKey) {}

    private final TurnstileVerifier turnstileVerifier;

    public TurnstileConfigController(TurnstileVerifier turnstileVerifier) {
        this.turnstileVerifier = turnstileVerifier;
    }

    @GetMapping("/api/v1/public/turnstile")
    public TurnstileConfigDto getTurnstileConfig() {
        return new TurnstileConfigDto(turnstileVerifier.isEnabled(), turnstileVerifier.siteKeyOrNull());
    }
}
