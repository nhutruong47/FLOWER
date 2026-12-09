package com.flowerchain.notification.internal;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** TEST-061 (gateway part): channel switches and Zalo phone format. */
class ExternalNotificationGatewayTest {

    @Test
    void zaloNeedsTokenAndTemplateAndAVietnameseMobileNumber() {
        assertThat(ExternalNotificationGateway.toZaloPhone("0900 000 001")).isEqualTo("84900000001");
        assertThat(ExternalNotificationGateway.toZaloPhone("+84 900 000 001")).isEqualTo("84900000001");
        assertThat(ExternalNotificationGateway.toZaloPhone("12345")).isNull();

        ExternalNotificationGateway off = new ExternalNotificationGateway(new ObjectMapper(), "", "", "", "token", "");
        assertThat(off.isZaloZnsEnabled()).isFalse();
        assertThat(off.isEmailEnabled()).isFalse();
        assertThat(off.sendZaloZns("0900000001", "t", Map.of())).isFalse();
        assertThat(off.sendEmail("lan@example.vn", "s", "b")).isFalse();

        ExternalNotificationGateway on = new ExternalNotificationGateway(
                new ObjectMapper(), "re_key", "FlowerChain <no-reply@example.vn>", "", "token", "tpl-1");
        assertThat(on.isZaloZnsEnabled()).isTrue();
        assertThat(on.isEmailEnabled()).isTrue();
    }
}
