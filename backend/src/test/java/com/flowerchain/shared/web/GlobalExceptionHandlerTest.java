package com.flowerchain.shared.web;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.PessimisticLockingFailureException;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

class GlobalExceptionHandlerTest {

    private GlobalExceptionHandler handler;
    private MockHttpServletRequest request;

    @BeforeEach
    void setUp() {
        handler = new GlobalExceptionHandler(Clock.fixed(Instant.parse("2026-12-04T09:00:00Z"), ZoneOffset.UTC));
        request = new MockHttpServletRequest("POST", "/api/v1/storefront/orders/cod");
        request.addHeader("X-Request-Id", "req-test-001");
    }

    @Test
    void mapsMalformedBodyTo400ProblemJson() {
        ResponseEntity<ProblemDetail> res = handler.handleUnreadableBody(
                new HttpMessageNotReadableException("bad json", (HttpInputMessage) null), request);
        assertProblem(res, HttpStatus.BAD_REQUEST, "MALFORMED_REQUEST_BODY");
    }

    @Test
    void mapsTypeMismatchAndMissingParamTo400WithFieldErrors() {
        ResponseEntity<ProblemDetail> mismatch = handler.handleTypeMismatch(
                new MethodArgumentTypeMismatchException("not-a-uuid", UUID.class, "orderId", null, null), request);
        assertProblem(mismatch, HttpStatus.BAD_REQUEST, "INVALID_PARAMETER");
        assertThat(mismatch.getBody().getProperties()).containsKey("errors");

        ResponseEntity<ProblemDetail> missing = handler.handleMissingQueryParam(
                new MissingServletRequestParameterException("from", "Instant"), request);
        assertProblem(missing, HttpStatus.BAD_REQUEST, "MISSING_REQUIRED_PARAMETER");
        assertThat(missing.getBody().getProperties()).containsKey("errors");
    }

    @Test
    void mapsNotFoundMethodNotAllowedAndUnsupportedMediaType() {
        assertProblem(
                handler.handleNoResourceFound(new NoResourceFoundException(HttpMethod.GET, "/api/v1/unknown"), request),
                HttpStatus.NOT_FOUND,
                "RESOURCE_NOT_FOUND");
        assertProblem(
                handler.handleMethodNotAllowed(new HttpRequestMethodNotSupportedException("DELETE"), request),
                HttpStatus.METHOD_NOT_ALLOWED,
                "METHOD_NOT_ALLOWED");
        assertProblem(
                handler.handleUnsupportedMediaType(new HttpMediaTypeNotSupportedException("text/plain"), request),
                HttpStatus.UNSUPPORTED_MEDIA_TYPE,
                "UNSUPPORTED_MEDIA_TYPE");
    }

    @Test
    void mapsSecurityAndDatabaseConflictsWithoutLeakingInternals() {
        assertProblem(
                handler.handleAuthenticationException(new BadCredentialsException("bad"), request),
                HttpStatus.UNAUTHORIZED,
                "AUTH_UNAUTHORIZED");
        assertProblem(
                handler.handleAccessDenied(new AccessDeniedException("denied"), request),
                HttpStatus.FORBIDDEN,
                "ACCESS_DENIED");
        assertProblem(
                handler.handleConcurrencyConflict(new PessimisticLockingFailureException("lock timeout"), request),
                HttpStatus.CONFLICT,
                "CONCURRENT_MODIFICATION");

        ResponseEntity<ProblemDetail> integrity = handler.handleDataIntegrityViolation(
                new DataIntegrityViolationException("ERROR: duplicate key value violates unique constraint uq_secret"), request);
        assertProblem(integrity, HttpStatus.CONFLICT, "DATA_INTEGRITY_CONFLICT");
        assertThat(integrity.getBody().getDetail()).doesNotContain("uq_secret");
    }

    private static void assertProblem(ResponseEntity<ProblemDetail> response, HttpStatus status, String errorCode) {
        assertThat(response.getStatusCode()).isEqualTo(status);
        assertThat(response.getHeaders().getContentType()).isEqualTo(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getProperties()).containsEntry("errorCode", errorCode);
        assertThat(response.getBody().getProperties()).containsEntry("requestId", "req-test-001");
    }
}
