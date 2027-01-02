package com.fieldtwin.bootstrap;

import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.service.JwtTokenService;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Wave 13: Seeds PBKDF2-HMAC-SHA256 password hashes on user_logins and adds
 * secondary-tenant 5-state lifecycle accounts (ACTIVE, LOCKED, DISABLED)
 * while keeping tenant "blueforce" at its canonical 4 seeded logins.
 * Disabled under the "prod" Spring profile so production never seeds demo passwords.
 */
@Component
@Profile("!prod")
@Order(6)
public class Wave13AuthCredentialSeeder implements CommandLineRunner {

    public static final String DEFAULT_DEMO_PASSWORD = "FieldTwin#2026";

    private final UserLoginRepository userLoginRepository;
    private final JwtTokenService jwtTokenService;

    public Wave13AuthCredentialSeeder(
            UserLoginRepository userLoginRepository,
            JwtTokenService jwtTokenService
    ) {
        this.userLoginRepository = userLoginRepository;
        this.jwtTokenService = jwtTokenService;
    }

    @Override
    public void run(String... args) {
        String sharedSeedHash = jwtTokenService.hashPassword(DEFAULT_DEMO_PASSWORD);

        List<UserLoginEntity> existing = userLoginRepository.findAll();
        boolean dirty = false;
        for (UserLoginEntity login : existing) {
            if (login.getPasswordHash() == null || login.getPasswordHash().isBlank()) {
                login.setPasswordHash(sharedSeedHash);
                dirty = true;
            }
        }
        if (dirty) {
            userLoginRepository.saveAll(existing);
        }

        seedIfAbsent("UL-PA-P7-DEALER", "prairie_ag", "PARTY-PA-DLR-01",
                "dealer.exec@prairie.example", "ACTIVE", "P7", sharedSeedHash);
        seedIfAbsent("UL-PA-OEM-A", "prairie_ag", "PARTY-OEM-A-QA",
                "factory.qa@oema.example", "ACTIVE", "OEM_A", sharedSeedHash);
        seedIfAbsent("UL-PA-LOCKED-01", "prairie_ag", "PARTY-PA-SVC-01",
                "locked.user@prairie.example", "LOCKED", "P5", sharedSeedHash);
        seedIfAbsent("UL-PA-DISABLED-01", "prairie_ag", "PARTY-PA-SVC-02",
                "disabled.user@prairie.example", "DISABLED", "P5", sharedSeedHash);
    }

    private void seedIfAbsent(
            String id,
            String tenantId,
            String partyId,
            String username,
            String status,
            String personaCode,
            String passwordHash
    ) {
        if (userLoginRepository.existsById(id)) {
            return;
        }
        UserLoginEntity entity = new UserLoginEntity();
        entity.setUserLoginId(id);
        entity.setTenantId(tenantId);
        entity.setPartyId(partyId);
        entity.setUsername(username);
        entity.setStatus(status);
        entity.setPersonaCode(personaCode);
        entity.setPasswordHash(passwordHash);
        userLoginRepository.save(entity);
    }
}
