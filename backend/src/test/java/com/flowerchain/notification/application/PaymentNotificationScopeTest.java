package com.flowerchain.notification.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

import com.flowerchain.notification.internal.NotificationEntity;
import com.flowerchain.notification.internal.NotificationRepository;
import com.flowerchain.payment.api.PaymentApi.PaymentNeedsRefundEvent;
import com.flowerchain.payment.api.PaymentApi.PaymentVerifiedEvent;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/**
 * TEST-071: payment notifications for staff belong to the order's processing branch, so other branches do not see
 * them (BUG-044, REQ-011). Covers "payment verified" and "refund needed" (TEST-063).
 */
class PaymentNotificationScopeTest {

    private final NotificationRepository repository = mock(NotificationRepository.class);
    private final NotificationService service = new NotificationService(
            repository, Clock.fixed(Instant.parse("2026-12-09T03:30:00Z"), ZoneOffset.UTC));

    @Test
    void test071_paymentNotificationsAreScopedToTheProcessingBranch() {
        UUID branchId = UUID.randomUUID();
        UUID orderId = UUID.randomUUID();

        service.onPaymentVerified(new PaymentVerifiedEvent(
                UUID.randomUUID(), orderId, "vnpay", "14226112", "450000.00", "VND", branchId));
        service.onPaymentNeedsRefund(new PaymentNeedsRefundEvent(
                UUID.randomUUID(), orderId, branchId, "ORD-000900", "payos", "450000.00", "VND"));

        ArgumentCaptor<NotificationEntity> saved = ArgumentCaptor.forClass(NotificationEntity.class);
        verify(repository, org.mockito.Mockito.times(2)).save(saved.capture());
        assertThat(saved.getAllValues())
                .allSatisfy(n -> {
                    assertThat(n.getRecipientType()).isEqualTo("BRANCH_STAFF");
                    assertThat(n.getBranchId()).isEqualTo(branchId);
                    assertThat(n.getOrderId()).isEqualTo(orderId);
                });
        assertThat(saved.getAllValues()).extracting(NotificationEntity::getEventType)
                .containsExactly("PAYMENT_VERIFIED", "PAYMENT_NEEDS_REFUND");
    }
}
