package com.flowerchain.shared.internal;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.api.IdempotencyExecutor;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class IdempotencyService implements IdempotencyExecutor {

    static final int MAX_KEY_LENGTH = 128;

    private final IdempotencyRecordRepository repository;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public IdempotencyService(
            IdempotencyRecordRepository repository, ObjectMapper objectMapper, Clock clock) {
        this.repository = repository;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    @Override
    @Transactional
    public <T> T executeIdempotently(
            String idempotencyKey,
            String actorScope,
            String endpointPattern,
            String requestPayloadSignature,
            Class<T> responseType,
            Supplier<T> action) {
        return execute(idempotencyKey, actorScope, endpointPattern, requestPayloadSignature, responseType, action, false);
    }

    @Override
    @Transactional
    public <T> T executeIdempotentlySerialized(
            String idempotencyKey,
            String actorScope,
            String endpointPattern,
            String requestPayloadSignature,
            Class<T> responseType,
            Supplier<T> action) {
        return execute(idempotencyKey, actorScope, endpointPattern, requestPayloadSignature, responseType, action, true);
    }

    private <T> T execute(
            String idempotencyKey,
            String actorScope,
            String endpointPattern,
            String requestPayloadSignature,
            Class<T> responseType,
            Supplier<T> action,
            boolean serializeInFlightRequests) {
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            throw FlowerChainException.badRequest(
                    "IDEMPOTENCY_KEY_REQUIRED", "Header 'Idempotency-Key' is required.");
        }
        String trimmedKey = idempotencyKey.trim();
        // The key is stored at the end, in idempotency_records.idempotency_key varchar(128); a longer key would
        // fail that insert and turn a valid request into 500 (BUG-017), so it is refused before any work.
        if (trimmedKey.codePointCount(0, trimmedKey.length()) > MAX_KEY_LENGTH) {
            throw FlowerChainException.badRequest(
                    "IDEMPOTENCY_KEY_TOO_LONG",
                    "Header 'Idempotency-Key' must be at most " + MAX_KEY_LENGTH + " characters.");
        }
        if (serializeInFlightRequests) {
            // Claim the scope before reading it; the lock is released on commit or rollback.
            String lockScope = "flowerchain:idempotency:v1:"
                    + lengthPrefixed(actorScope) + lengthPrefixed(endpointPattern) + lengthPrefixed(trimmedKey);
            long lockId = Long.parseUnsignedLong(sha256(lockScope).substring(0, 16), 16);
            repository.lockInTransaction(lockId);
        }
        String hash = sha256(requestPayloadSignature);
        Optional<IdempotencyRecordEntity> existing =
                repository.findByIdempotencyKeyAndActorScopeAndEndpointPattern(
                        trimmedKey, actorScope, endpointPattern);
        if (existing.isPresent()) {
            IdempotencyRecordEntity record = existing.get();
            if (!record.getRequestHash().equals(hash)) {
                throw FlowerChainException.conflict(
                        "IDEMPOTENCY_KEY_PAYLOAD_MISMATCH",
                        "Idempotency key payload mismatch",
                        "The supplied Idempotency-Key was already used with a different request payload.");
            }
            try {
                return objectMapper.readValue(record.getResponseBody(), responseType);
            } catch (Exception e) {
                throw new IllegalStateException("Failed to deserialize idempotent response", e);
            }
        }

        T result = action.get();
        try {
            String serialized = objectMapper.writeValueAsString(result);
            Instant now = Instant.now(clock);
            repository.save(new IdempotencyRecordEntity(
                    UUID.randomUUID(),
                    trimmedKey,
                    actorScope,
                    endpointPattern,
                    hash,
                    201,
                    serialized,
                    now.plus(Duration.ofHours(24)),
                    now));
            return result;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to serialize idempotent response", e);
        }
    }

    private static String lengthPrefixed(String value) {
        return value.length() + ":" + value;
    }

    public static String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(bytes);
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
