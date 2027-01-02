package com.fieldtwin;

import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.service.JwtTokenService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave53P0SecurityGovernanceHardeningTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private UserLoginRepository userLoginRepository;

    @Autowired
    private JwtTokenService jwtTokenService;

    @AfterEach
    void cleanupWave53Artifacts() {
        jdbcTemplate.update("DELETE FROM platform_support_elevations WHERE support_ticket_code LIKE 'W53-TICKET-%'");
        jdbcTemplate.update("DELETE FROM ops_elevation_sessions WHERE session_id LIKE 'W53-TICKET-%'");
        jdbcTemplate.update("DELETE FROM cust_request_statuses WHERE claim_id LIKE 'WC-W53-%'");
        jdbcTemplate.update("DELETE FROM claim_adjudication_overrides WHERE claim_id LIKE 'WC-W53-%'");
        jdbcTemplate.update("DELETE FROM warranty_claims WHERE claim_no LIKE 'WC-W53-%'");
        jdbcTemplate.update("DELETE FROM user_logins WHERE user_login_id LIKE 'UL-W53-%'");
    }

    @Test
    void p01PostgresProfileDefaultsAllowDemoHeadersToFalse() throws Exception {
        Path pgYml = Path.of("src/main/resources/application-postgres.yml");
        if (!Files.exists(pgYml)) {
            pgYml = Path.of("backend/src/main/resources/application-postgres.yml");
        }
        String content = Files.readString(pgYml);
        assertTrue(content.contains("allow-demo-headers: ${FIELDTWIN_ALLOW_DEMO_HEADERS:false}"),
                "application-postgres.yml must default allow-demo-headers to false (fail-closed).");
    }

    @Test
    void p02OpsZeroDefaultWriteGuardAndCrossTenantSessionCollision() throws Exception {
        // 1. Seeded TICKET-2026-0412 is READ_ONLY_AUDIT, so OPS business write must be blocked (403)
        mockMvc.perform(post("/api/v1/trade/orders/milestone")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"step\":2}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("OPS_WRITE_ELEVATION_REQUIRED"));

        // 2. Request a READ_ONLY elevation -> business write still blocked (403)
        mockMvc.perform(post("/api/v1/ops/elevations/request")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":\"W53-TICKET-RO\",\"mode\":\"READ_ONLY\",\"ttlMinutes\":15}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/trade/orders/milestone")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"step\":2}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("OPS_WRITE_ELEVATION_REQUIRED"));

        // 3. Cross-tenant duplicate sessionId must return 409 SESSION_ID_TENANT_CONFLICT
        mockMvc.perform(post("/api/v1/ops/elevations/request")
                        .header("X-Tenant-Id", "distributor_b")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":\"W53-TICKET-RO\",\"mode\":\"READ_ONLY\",\"ttlMinutes\":15}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("SESSION_ID_TENANT_CONFLICT"));

        // 4. Request a WRITE elevation -> business write succeeds (200), then revoke -> blocked again (403)
        mockMvc.perform(post("/api/v1/ops/elevations/request")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":\"W53-TICKET-RW\",\"mode\":\"READ_WRITE\",\"ttlMinutes\":15}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/trade/orders/milestone")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"step\":2}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/ops/elevations/W53-TICKET-RW/revoke")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/trade/orders/milestone")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"step\":2}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("OPS_WRITE_ELEVATION_REQUIRED"));
    }

    @Test
    void p03UpstreamWarrantySubmissionMasksDealerAndSiteAndOemTableStripsColumns() throws Exception {
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/proxy-submit")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"photoRedacted\":true,\"sourceResourceId\":\"DR-PHOTO-0891\"}"))
                .andExpect(status().isOk());

        Map<String, Object> row = jdbcTemplate.queryForMap(
                "SELECT masked_dealer_code, masked_site_code FROM upstream_warranty_submissions WHERE tenant_id = 'blueforce' AND submission_id = 'UP-WC-2026-0891'");
        String maskedDealer = String.valueOf(row.get("masked_dealer_code"));
        String maskedSite = String.valueOf(row.get("masked_site_code"));
        assertTrue(maskedDealer.startsWith("DLR-MASKED-"), "masked_dealer_code must be tokenized: " + maskedDealer);
        assertFalse(maskedDealer.contains("DLR-001"), "masked_dealer_code must never leak raw dealer code");
        assertTrue(maskedSite.startsWith("SITE-MASKED-"), "masked_site_code must be tokenized: " + maskedSite);
        assertFalse(maskedSite.contains("SITE-014B"), "masked_site_code must never leak raw site code");

        mockMvc.perform(get("/api/v1/canonical/tables/upstream_warranty_submissions")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.oemMasked").value(true))
                .andExpect(jsonPath("$.rows[0].masked_dealer_code").doesNotExist())
                .andExpect(jsonPath("$.rows[0].masked_site_code").doesNotExist())
                .andExpect(jsonPath("$.rows[0].downstream_claim_id").doesNotExist());
    }

    @Test
    void p04MasterDistributorCannotDisableDoubleBlindRedlines() throws Exception {
        mockMvc.perform(patch("/api/v1/tenants/blueforce/masking")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"maskGpsLocationToUpstream\":false}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("DOUBLE_BLIND_REDLINE_IMMUTABLE"));

        mockMvc.perform(patch("/api/v1/tenants/blueforce/masking")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"requirePhotoRedactionForUpstream\":false}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("DOUBLE_BLIND_REDLINE_IMMUTABLE"));
    }

    @Test
    void p05FourEyesOverrideRejectsWhenNoPriorReviewerExists() throws Exception {
        mockMvc.perform(post("/api/v1/warranty/claims/submit-idempotent")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clientSubmissionId\":\"SUB-W53-NO-PRIOR\",\"claimNo\":\"WC-W53-0001\",\"serialNo\":\"BF-G100-2024-88412\",\"claimedAmountCad\":600.00}"))
                .andExpect(status().isCreated());

        // Clear cust_request_statuses so there is zero prior reviewer history
        jdbcTemplate.update("DELETE FROM cust_request_statuses WHERE tenant_id = 'blueforce' AND claim_id = 'WC-W53-0001'");

        mockMvc.perform(post("/api/v1/warranty/claims/WC-W53-0001/override")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"EX_EMERGENCY_NO_PREAUTH\",\"approvedAmountCad\":950.00}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("FOUR_EYES_PRIOR_APPROVAL_REQUIRED"))
                .andExpect(jsonPath("$.message", not(containsString("UL-P1-ADMIN"))));
    }

    @Test
    void p06JwtRejectedWhenUserPersonaChangedOrUserDeleted() throws Exception {
        UserLoginEntity user = new UserLoginEntity();
        user.setUserLoginId("UL-W53-TEST");
        user.setTenantId("blueforce");
        user.setPartyId("PARTY-DLR-001");
        user.setUsername("w53.test@blueforce.example");
        user.setPasswordHash(jwtTokenService.hashPassword("FieldTwin#2026"));
        user.setStatus("ACTIVE");
        user.setPersonaCode("p1");
        user.setCreatedAt(Instant.now());
        user.setUpdatedAt(Instant.now());
        userLoginRepository.save(user);

        String token = jwtTokenService.issueToken(
                user.getUserLoginId(),
                user.getUsername(),
                user.getTenantId(),
                user.getPersonaCode(),
                user.getPartyId(),
                List.of());

        // Active & matching token works
        mockMvc.perform(get("/api/v1/warranty/claims")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        // Downgrade persona_code in DB -> stale token must be rejected (401 TOKEN_IDENTITY_STALE)
        user.setPersonaCode("p6");
        user.setUpdatedAt(Instant.now());
        userLoginRepository.save(user);

        mockMvc.perform(get("/api/v1/warranty/claims")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("TOKEN_IDENTITY_STALE"));

        // Delete user_logins row -> token must be rejected (401 ACCOUNT_NOT_FOUND)
        userLoginRepository.deleteById(user.getUserLoginId());

        mockMvc.perform(get("/api/v1/warranty/claims")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("ACCOUNT_NOT_FOUND"));
    }
}
