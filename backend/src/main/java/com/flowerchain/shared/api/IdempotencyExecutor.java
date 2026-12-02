package com.flowerchain.shared.api;

import java.util.function.Supplier;

public interface IdempotencyExecutor {

    <T> T executeIdempotently(
            String idempotencyKey,
            String actorScope,
            String endpointPattern,
            String requestPayloadSignature,
            Class<T> responseType,
            Supplier<T> action);

    // All callers sharing a scope must use this variant for in-flight retries to be serialized.
    <T> T executeIdempotentlySerialized(
            String idempotencyKey,
            String actorScope,
            String endpointPattern,
            String requestPayloadSignature,
            Class<T> responseType,
            Supplier<T> action);
}
