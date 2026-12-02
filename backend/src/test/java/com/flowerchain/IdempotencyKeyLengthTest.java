package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.mockingDetails;
import static org.mockito.Mockito.verify;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.internal.IdempotencyRecordRepository;
import com.flowerchain.shared.internal.IdempotencyService;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/**
 * TEST-035 (key part): an Idempotency-Key longer than the 128-character column is refused with 400 before the
 * request runs (BUG-017, NFR-004, NFR-008).
 */
class IdempotencyKeyLengthTest {

    private final IdempotencyRecordRepository repository = mock(IdempotencyRecordRepository.class);
    private final IdempotencyService service = new IdempotencyService(
            repository, new ObjectMapper(), Clock.fixed(Instant.parse("2026-12-02T08:00:00Z"), ZoneOffset.UTC));
    private final AtomicInteger runs = new AtomicInteger();

    private String run(String key) {
        return service.executeIdempotently(key, "customer:1", "POST /api/v1/storefront/orders", "payload",
                String.class, () -> {
                    runs.incrementAndGet();
                    return "placed";
                });
    }

    @Test
    void test035_aKeyOf129CharactersIsRefusedBeforeTheRequestRuns() {
        FlowerChainException error = null;
        try {
            run("k".repeat(129));
        } catch (FlowerChainException refused) {
            error = refused;
        }

        assertThat(error).isNotNull();
        assertThat(error.getStatus()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(error.getErrorCode()).isEqualTo("IDEMPOTENCY_KEY_TOO_LONG");
        assertThat(runs).hasValue(0);
        assertThat(mockingDetails(repository).getInvocations()).isEmpty();
    }

    @Test
    void test035_aKeyOf128CharactersRunsTheRequestAndIsStored() {
        assertThat(run("k".repeat(128))).isEqualTo("placed");
        assertThat(runs).hasValue(1);
        verify(repository).save(any());
    }

    @Test
    void test035_surroundingSpacesAndFourByteCharactersAreCountedAsTheDatabaseCountsThem() {
        assertThat(run("  " + "k".repeat(128) + "  ")).isEqualTo("placed");
        // Service-level case: 128 emoji are 128 characters in PostgreSQL but 256 UTF-16 units in Java. Over HTTP,
        // Tomcat reads header bytes as ISO-8859-1, so the same key arrives as 512 characters and gets 400.
        assertThat(run("🌸".repeat(128))).isEqualTo("placed");
        assertThat(runs).hasValue(2);
    }
}
