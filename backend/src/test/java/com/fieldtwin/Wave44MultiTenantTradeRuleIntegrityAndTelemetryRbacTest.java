package com.fieldtwin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Wave 44:
 * 1. Multi-tenant trade dual-write isolation (tenant-scoped canonical IDs & real minted_asset_count)
 * 2. WarrantyRuleEngineService persistToClaim=true integrity (404 on missing claim, anti-tamper GPS engine-hours floor, DB claim_line_items hydration)
 * 3. TelemetryController RBAC hardening on dispatchClaim, dispatchGeofenceRecovery, recordResaleTransfer
 * 4. ServiceRmaPartsController NO PRICING redaction on counterOffer & arbitrate for p8
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class Wave44MultiTenantTradeRuleIntegrityAndTelemetryRbacTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void multiTenantTradeIntakeUsesTenantScopedCanonicalIdsAndRealMintedCount() throws Exception {
        // Clear customs and run intake of 4 units for non-blueforce tenant "aurora-rental"
        mockMvc.perform(post("/api/v1/trade/shipments/clear-customs")
                        .header("X-Tenant-Id", "aurora-rental")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.customsStatus").value("CUSTOMS_CLEARED"));

        mockMvc.perform(post("/api/v1/trade/shipments/intake")
                        .header("X-Tenant-Id", "aurora-rental")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantity\":4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.intakeCompleted").value(true));

        // Verify aurora-rental wrote its own tenant-scoped ocean_shipments row with minted_asset_count = 4
        Integer auroraMinted = jdbcTemplate.queryForObject(
                "SELECT minted_asset_count FROM ocean_shipments WHERE tenant_id = 'aurora-rental' AND ocean_shipment_id = 'OSHP-aurora-rental-001'",
                Integer.class);
        assertThat(auroraMinted).isEqualTo(4);

        // Verify blueforce's canonical OSHP-2026-001 row was NOT overwritten or hijacked
        Integer bfCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM ocean_shipments WHERE tenant_id = 'blueforce' AND ocean_shipment_id = 'OSHP-2026-001'",
                Integer.class);
        assertThat(bfCount).isEqualTo(1);
    }

    @Test
    void warrantyRulePersistRejectsMissingClaimAndEnforcesGpsFloorAndHydratesDbLines() throws Exception {
        // 1. persistToClaim=true with non-existent claim must fail with 404 CLAIM_NOT_FOUND
        mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "claimNumber": "WC-NON-EXISTENT-9999",
                                  "persistToClaim": true,
                                  "expectedVersion": 1,
                                  "monthsElapsed": 10,
                                  "hoursLogged": 400
                                }
                                """))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode").value("CLAIM_NOT_FOUND"));

        // 2. persistToClaim=true on WC-2026-0891 (BF-G100-2024-88412 has 1842.4h in fixed_assets):
        //    even if caller sends tampered hoursLogged=300 without maintenance log and omits lines,
        //    authoritative GPS floor raises hours to 1842.4h (triggering >500h PM log gate) AND hydrates DB claim_line_items!
        Integer currentVersion = jdbcTemplate.queryForObject(
                "SELECT row_version FROM warranty_claims WHERE tenant_id = 'blueforce' AND claim_no = 'WC-2026-0891'",
                Integer.class);
        assertThat(currentVersion).isNotNull();

        MvcResult res = mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "claimNumber": "WC-2026-0891",
                                  "persistToClaim": true,
                                  "expectedVersion": %d,
                                  "monthsElapsed": 12,
                                  "hoursLogged": 300,
                                  "meterSource": "GPS_TELEMETRY",
                                  "hasMaintenanceLog": false
                                }
                                """.formatted(currentVersion)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.persistedToClaim").value(true))
                .andExpect(jsonPath("$.verdict").value("PENDING_HUMAN_REVIEW"))
                .andReturn();

        JsonNode json = objectMapper.readTree(res.getResponse().getContentAsString());
        assertThat(json.path("reasons").toString()).contains("MAINTENANCE_LOG_MISSING_ABOVE_500H");
        assertThat(json.path("trace").toString()).contains("WARRANTY_GPS_HOURS_FLOOR");
        assertThat(json.path("lines").size()).isGreaterThan(0);
        assertThat(json.path("totalApprovedAmount").asDouble()).isGreaterThan(0.0);
    }

    @Test
    void telemetryMutationEndpointsEnforceRbac() throws Exception {
        mockMvc.perform(post("/api/v1/telemetry/claims/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"sourceMode\":\"GPS\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(post("/api/v1/telemetry/alarms/geofence-dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(post("/api/v1/telemetry/assets/BF-G100-2024-88412/resale-transfer")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"buyerName\":\"Unauthorized Buyer\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));
    }

    @Test
    void subrogationCounterOfferAndArbitrateRedactPricingForP8() throws Exception {
        MvcResult counterRes = mockMvc.perform(post("/api/v1/subrogation/cases/ARB-2026-0419/counter-offer")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p8")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COUNTER_50_50"))
                .andExpect(jsonPath("$.pricingRedactedForOem").value(true))
                .andReturn();
        JsonNode counterJson = objectMapper.readTree(counterRes.getResponse().getContentAsString());
        assertThat(counterJson.has("claimedRecoveryCad")).isFalse();
        assertThat(counterJson.has("counterOfferCad")).isFalse();

        MvcResult arbRes = mockMvc.perform(post("/api/v1/subrogation/cases/ARB-2026-0419/arbitrate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p8")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\":\"ESCALATE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("IN_ARBITRATION"))
                .andReturn();
        JsonNode arbJson = objectMapper.readTree(arbRes.getResponse().getContentAsString());
        assertThat(arbJson.has("claimedRecoveryCad")).isFalse();
        assertThat(arbJson.has("counterOfferCad")).isFalse();
    }
}
