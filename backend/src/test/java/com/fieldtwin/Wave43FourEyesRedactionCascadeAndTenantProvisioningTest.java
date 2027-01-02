package com.fieldtwin;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class Wave43FourEyesRedactionCascadeAndTenantProvisioningTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void overrideClaimEnforces250CadFourEyesThresholdAndRecordsRealApprovers() throws Exception {
        // P1 attempting an override exceeding $250 CAD delta is blocked with 403 FOUR_EYES_REQUIRED
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/override")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"EX_OVERSIZED_PAYOUT\",\"approvedAmountCad\":2800.00}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("FOUR_EYES_REQUIRED")));

        // P1 attempting EX_EMERGENCY_NO_PREAUTH is also blocked with 403 FOUR_EYES_REQUIRED
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/override")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"EX_EMERGENCY_NO_PREAUTH\",\"approvedAmountCad\":630.00}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("FOUR_EYES_REQUIRED")));

        // P1 within-authority override (<= $250 delta) succeeds with second_approved_by = null (no fake P10)
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/override")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"EX_COLD_WEATHER_EXTRACTION\",\"approvedAmountCad\":630.00,\"overrideDeltaCad\":142.50}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requiresFourEyes", is(false)))
                .andExpect(jsonPath("$.approvedByUserLoginId", is("UL-P1-ADMIN")))
                .andExpect(jsonPath("$.secondApprovedByUserLoginId", nullValue()));

        assertNull(jdbcTemplate.queryForObject(
                "SELECT second_approved_by_user_login_id FROM claim_adjudication_overrides WHERE override_id = 'OVR-WC-2026-0891'",
                String.class));
        assertEquals(Boolean.FALSE, jdbcTemplate.queryForObject(
                "SELECT requires_second_signoff FROM claim_adjudication_overrides WHERE override_id = 'OVR-WC-2026-0891'",
                Boolean.class));

        // P10 Director co-signing >$250 CAD override succeeds and records distinct UL-P1-ADMIN + UL-P10
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/override")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"EX_EMERGENCY_NO_PREAUTH\",\"approvedAmountCad\":2800.00}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requiresFourEyes", is(true)))
                .andExpect(jsonPath("$.approvedByUserLoginId", is("UL-P1-ADMIN")))
                .andExpect(jsonPath("$.secondApprovedByUserLoginId", is("UL-P10")));

        assertEquals("UL-P10", jdbcTemplate.queryForObject(
                "SELECT second_approved_by_user_login_id FROM claim_adjudication_overrides WHERE override_id = 'OVR-WC-2026-0891'",
                String.class));
        assertEquals(Boolean.TRUE, jdbcTemplate.queryForObject(
                "SELECT requires_second_signoff FROM claim_adjudication_overrides WHERE override_id = 'OVR-WC-2026-0891'",
                Boolean.class));
    }

    @Test
    void proxySubmitRequiresPersistedExifStrippedRedactionRecordInDb() throws Exception {
        // Client spoofing photoRedacted=true for an unredacted resource is rejected with 422 REDACTION_RECORD_REQUIRED
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/proxy-submit")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"photoRedacted\":true,\"sourceResourceId\":\"DR-UNREDACTED-9999\"}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode", is("REDACTION_RECORD_REQUIRED")));

        // After server-side EXIF redaction persists a media_redaction_records row, proxy-submit succeeds with verifiedRedactionId
        mockMvc.perform(post("/api/v1/media/resources/DR-PHOTO-0891/redact")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"blurRegionsJson\":\"[{\\\"type\\\":\\\"LOGO\\\"}]\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/proxy-submit")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"photoRedacted\":true,\"sourceResourceId\":\"DR-PHOTO-0891\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UPSTREAM_SUBMITTED")))
                .andExpect(jsonPath("$.verifiedRedactionId", notNullValue()))
                .andExpect(jsonPath("$.redactedResourceId", notNullValue()));
    }

    @Test
    void terminateDealerCascadesSubcontractorRevocationLoginSuspensionAndHandoverEvent() throws Exception {
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/terminate-dealer")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"successorDealerCode\":\"DLR-NORTHERN-RIDGE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("TERMINATED")))
                .andExpect(jsonPath("$.successorDealerCode", is("DLR-NORTHERN-RIDGE")))
                .andExpect(jsonPath("$.handoverEventId", notNullValue()));

        // All subcontractor assignments in the tenant must be REVOKED
        Integer activeSubs = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM subcontractor_assignments WHERE tenant_id = 'blueforce' AND status <> 'REVOKED'",
                Integer.class);
        assertEquals(0, activeSubs);

        // Dealer persona user_logins (p5/p6/p7/p12) must be SUSPENDED
        Integer activeDealerLogins = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM user_logins WHERE tenant_id = 'blueforce' AND persona_code IN ('p5','p6','p7','p12') AND status = 'ACTIVE'",
                Integer.class);
        assertEquals(0, activeDealerLogins);

        // Immutable DEALER_TERMINATION_HANDOVER audit row exists in communication_events
        Integer handoverEvents = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM communication_events WHERE tenant_id = 'blueforce' AND communication_event_type_id = 'DEALER_TERMINATION_HANDOVER' AND related_entity_id = 'AGR-CA-2026-DLR001'",
                Integer.class);
        assertTrue(handoverEvents != null && handoverEvents >= 1);
    }

    @Test
    void createTenantAutoProvisionsActiveInitialP9AdminLogin() throws Exception {
        mockMvc.perform(post("/api/v1/tenants")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tenantCode": "glacier_fleet",
                                  "brandNameZh": "冰川矿山设备租赁",
                                  "brandNameEn": "Glacier Fleet Services",
                                  "businessMode": "DEALER_OPERATOR",
                                  "preset": "utv_dealer"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code", is("glacier_fleet")))
                .andExpect(jsonPath("$.initialAdminLoginId", is("UL-GLACIER_FLEET-P9-ADMIN")))
                .andExpect(jsonPath("$.initialAdminUsername", is("admin@glacier_fleet.example")));

        String persistedStatus = jdbcTemplate.queryForObject(
                "SELECT status FROM user_logins WHERE user_login_id = 'UL-GLACIER_FLEET-P9-ADMIN' AND tenant_id = 'glacier_fleet' AND persona_code = 'p9'",
                String.class);
        assertEquals("ACTIVE", persistedStatus);
    }
}
