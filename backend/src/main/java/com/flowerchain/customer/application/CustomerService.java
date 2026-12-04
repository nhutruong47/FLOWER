package com.flowerchain.customer.application;

import com.flowerchain.audit.api.AuditApi;
import com.flowerchain.audit.api.AuditEntryCommand;
import com.flowerchain.customer.api.CustomerApi;
import com.flowerchain.customer.api.CustomerDto;
import com.flowerchain.customer.internal.CustomerEntity;
import com.flowerchain.customer.internal.CustomerRepository;
import com.flowerchain.shared.api.FlowerChainException;
import com.flowerchain.shared.api.FlowerChainPrincipal;
import com.flowerchain.shared.api.PasswordLimits;
import com.flowerchain.shared.security.TokenPrincipalResolver;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CustomerService implements CustomerApi, TokenPrincipalResolver {

    private final CustomerRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final AuditApi auditApi;
    private final Clock clock;
    private final Map<String, UUID> activeCustomerTokens = new ConcurrentHashMap<>();

    public CustomerService(
            CustomerRepository repository,
            PasswordEncoder passwordEncoder,
            AuditApi auditApi,
            Clock clock) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.auditApi = auditApi;
        this.clock = clock;
    }

    public record CustomerAuthResult(String accessToken, int expiresInSeconds, CustomerDto customer) {}

    @Transactional
    public CustomerAuthResult register(String email, String rawPassword, String fullName, String phone) {
        // Before the email lookup, so that the answer to a long password does not show whether the email exists.
        PasswordLimits.requireFitsBcrypt(rawPassword);
        String normalizedEmail = email.trim().toLowerCase();
        if (repository.findByEmailIgnoreCase(normalizedEmail).isPresent()) {
            throw FlowerChainException.conflict(
                    "DUPLICATE_RESOURCE",
                    "Email already registered",
                    "Customer email '" + normalizedEmail + "' is already registered.");
        }
        Instant now = Instant.now(clock);
        CustomerEntity saved = repository.save(new CustomerEntity(
                UUID.randomUUID(),
                normalizedEmail,
                passwordEncoder.encode(rawPassword),
                fullName.trim(),
                phone.trim(),
                "ACTIVE",
                now));
        String token = "cust_" + UUID.randomUUID();
        activeCustomerTokens.put(token, saved.getId());
        return new CustomerAuthResult(token, 3600, toDto(saved));
    }

    @Transactional
    public CustomerAuthResult login(String email, String rawPassword) {
        String normalizedEmail = email.trim().toLowerCase();
        Optional<CustomerEntity> found = repository.findByEmailIgnoreCase(normalizedEmail);
        if (found.isEmpty()
                || !"ACTIVE".equalsIgnoreCase(found.get().getStatus())
                // No stored hash covers more than 72 bytes, so a longer password can never be the right one.
                || !PasswordLimits.fitsBcrypt(rawPassword)
                || !passwordEncoder.matches(rawPassword, found.get().getPasswordHash())) {
            auditApi.record(new AuditEntryCommand(
                    "LOGIN",
                    "CUSTOMER_LOGIN_FAILURE",
                    null,
                    "CUSTOMER",
                    found.map(CustomerEntity::getId).orElse(null),
                    null,
                    "CUSTOMER",
                    null,
                    "{\"email\":\"" + normalizedEmail + "\"}"));
            throw FlowerChainException.unauthorized("AUTH_UNAUTHORIZED", "Invalid email or password.");
        }
        CustomerEntity customer = found.get();
        String token = "cust_" + UUID.randomUUID();
        activeCustomerTokens.put(token, customer.getId());
        auditApi.record(new AuditEntryCommand(
                "LOGIN",
                "CUSTOMER_LOGIN_SUCCESS",
                null,
                "CUSTOMER",
                customer.getId(),
                customer.getId(),
                "CUSTOMER",
                null,
                null));
        return new CustomerAuthResult(token, 3600, toDto(customer));
    }

    @Override
    @Transactional(readOnly = true)
    public CustomerDto getActiveCustomerOrThrow(UUID customerId) {
        CustomerEntity customer = repository.findById(customerId)
                .orElseThrow(() -> FlowerChainException.notFound("Customer " + customerId + " not found."));
        if (!"ACTIVE".equalsIgnoreCase(customer.getStatus())) {
            throw FlowerChainException.forbidden("AUTH_FORBIDDEN_ROLE", "Customer account is disabled.");
        }
        return toDto(customer);
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<FlowerChainPrincipal> resolveByToken(String rawToken) {
        if (!rawToken.startsWith("cust_")) {
            return Optional.empty();
        }
        UUID customerId = activeCustomerTokens.get(rawToken);
        if (customerId == null) {
            return Optional.empty();
        }
        return repository.findById(customerId)
                .filter(c -> "ACTIVE".equalsIgnoreCase(c.getStatus()))
                .map(c -> FlowerChainPrincipal.customer(c.getId(), c.getEmail()));
    }

    private CustomerDto toDto(CustomerEntity e) {
        return new CustomerDto(e.getId(), e.getEmail(), e.getFullName(), e.getPhone(), e.getStatus());
    }
}
