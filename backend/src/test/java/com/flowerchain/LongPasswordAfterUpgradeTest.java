package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.spy;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.audit.api.AuditEntryCommand;
import com.flowerchain.branch.api.BranchApi;
import com.flowerchain.customer.application.CustomerService;
import com.flowerchain.customer.internal.CustomerEntity;
import com.flowerchain.customer.internal.CustomerRepository;
import com.flowerchain.identity.application.IdentityService;
import com.flowerchain.identity.internal.StaffBranchAssignmentRepository;
import com.flowerchain.identity.internal.StaffRefreshSessionRepository;
import com.flowerchain.identity.internal.StaffUserEntity;
import com.flowerchain.identity.internal.StaffUserRepository;
import com.flowerchain.identity.internal.StaffUserRoleRepository;
import com.flowerchain.shared.api.FlowerChainException;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * TEST-041: with Spring Security 6.4.4 or later (CVE-2025-22228, BUG-028) the encoder refuses to hash more than 72
 * bytes. Registration and staff creation refuse such a password with 400 instead of 500, and a login with one is an
 * ordinary failed login (401 and a failure audit entry) without calling bcrypt, so no password is matched on its
 * first 72 bytes only (BUG-020). FR-003, NFR-007.
 */
class LongPasswordAfterUpgradeTest {

    private static final Instant NOW = Instant.parse("2026-12-02T10:00:00Z");
    private static final String LONGEST = "a".repeat(72);
    /** 73 bytes: 24 three-byte Vietnamese letters and one ASCII letter. */
    private static final String TOO_LONG = "ồ".repeat(24) + "a";
    private static final String MUCH_TOO_LONG = "a".repeat(100);

    private final PasswordEncoder encoder = spy(PasswordEncoderFactories.createDelegatingPasswordEncoder());
    private final AuditApi auditApi = mock(AuditApi.class);
    private final Clock clock = Clock.fixed(NOW, ZoneOffset.UTC);

    private final CustomerRepository customers = mock(CustomerRepository.class);
    private final CustomerService customerService = new CustomerService(customers, encoder, auditApi, clock);

    private final StaffUserRepository staff = mock(StaffUserRepository.class);
    private final IdentityService identityService = new IdentityService(
            staff, mock(StaffUserRoleRepository.class), mock(StaffBranchAssignmentRepository.class),
            mock(StaffRefreshSessionRepository.class), mock(BranchApi.class), auditApi, encoder, clock);

    private static void assertProblem(Runnable call, int status, String errorCode) {
        assertThatThrownBy(call::run).isInstanceOfSatisfying(FlowerChainException.class, e -> {
            assertThat(e.getStatus().value()).isEqualTo(status);
            assertThat(e.getErrorCode()).isEqualTo(errorCode);
        });
    }

    private String auditedAction() {
        ArgumentCaptor<AuditEntryCommand> entry = ArgumentCaptor.forClass(AuditEntryCommand.class);
        verify(auditApi).record(entry.capture());
        return entry.getValue().action();
    }

    @Test
    void test041_theUpgradedEncoderRefusesToHashMoreThan72Bytes() {
        PasswordEncoder plain = PasswordEncoderFactories.createDelegatingPasswordEncoder();
        assertThat(plain.matches(LONGEST, plain.encode(LONGEST))).isTrue();
        // Spring Security 6.4.3 hashed this silently; 6.4.4 and later refuse it.
        assertThatThrownBy(() -> plain.encode(TOO_LONG)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void test041_registrationAndStaffCreationRefuseALongPasswordWith400() {
        when(customers.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(staff.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());

        assertProblem(() -> customerService.register("hoa@example.test", TOO_LONG, "Lê Hoa", "0912345678"),
                400, "PASSWORD_TOO_LONG");
        assertProblem(() -> identityService.createStaff("nam@example.test", TOO_LONG, "Trần Văn Nam", null,
                Set.of("HEAD_OFFICE_ADMIN"), Set.of(), UUID.randomUUID()), 400, "PASSWORD_TOO_LONG");
        verify(encoder, never()).encode(any());
        verify(customers, never()).save(any());
        verify(staff, never()).save(any());
        // Refused before the email lookup, so the answer does not show whether the email is registered.
        verify(customers, never()).findByEmailIgnoreCase(anyString());
        verify(staff, never()).findByEmailIgnoreCase(anyString());
    }

    @Test
    void test041_aPasswordOfExactly72BytesStillRegisters() {
        when(customers.findByEmailIgnoreCase(anyString())).thenReturn(Optional.empty());
        when(customers.save(any())).thenAnswer(call -> call.getArgument(0));

        assertThat(customerService.register("hoa@example.test", LONGEST, "Lê Hoa", "0912345678").accessToken())
                .startsWith("cust_");
        // 24 three-byte Vietnamese letters are exactly 72 bytes too.
        String longestVietnamese = "ồ".repeat(24);
        assertThat(customerService.register("lan@example.test", longestVietnamese, "Lê Lan", "0912345679")
                .accessToken()).startsWith("cust_");
        ArgumentCaptor<CustomerEntity> saved = ArgumentCaptor.forClass(CustomerEntity.class);
        verify(customers, times(2)).save(saved.capture());
        assertThat(encoder.matches(longestVietnamese, saved.getValue().getPasswordHash())).isTrue();
        assertThat(encoder.matches("ồ".repeat(23) + "o", saved.getValue().getPasswordHash())).isFalse();
    }

    @Test
    void test041_aCustomerLoginWithALongPasswordIsAnOrdinaryFailedLogin() {
        // The stored hash covers the first 72 bytes, which the long password shares.
        CustomerEntity hoa = new CustomerEntity(UUID.randomUUID(), "hoa@example.test", encoder.encode(LONGEST),
                "Lê Hoa", "0912345678", "ACTIVE", NOW);
        when(customers.findByEmailIgnoreCase("hoa@example.test")).thenReturn(Optional.of(hoa));

        assertProblem(() -> customerService.login("hoa@example.test", MUCH_TOO_LONG), 401, "AUTH_UNAUTHORIZED");
        assertThat(auditedAction()).isEqualTo("CUSTOMER_LOGIN_FAILURE");
        verify(encoder, never()).matches(any(), any());
    }

    @Test
    void test041_aStaffLoginWithALongPasswordIsAnOrdinaryFailedLogin() {
        StaffUserEntity nam = new StaffUserEntity(UUID.randomUUID(), "nam@example.test", encoder.encode(LONGEST),
                "Trần Văn Nam", null, "ACTIVE", NOW);
        when(staff.findByEmailIgnoreCase("nam@example.test")).thenReturn(Optional.of(nam));

        assertProblem(() -> identityService.login("nam@example.test", MUCH_TOO_LONG), 401, "AUTH_UNAUTHORIZED");
        assertThat(auditedAction()).isEqualTo("STAFF_LOGIN_FAILURE");
        verify(encoder, never()).matches(any(), any());
    }
}
