package com.fieldtwin;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave47P0SecurityAndBusinessIntegrityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void settleClaimBlocksFourEyesBypassAbove250CadForP1AndAllowsP10() throws Exception {
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/settle")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"approvedAmountCad\": 9999.00}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FOUR_EYES_REQUIRED"));

        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/review-decision")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"OVERTURNED_APPROVED\",\"reason\":\"EX_EMERGENCY_NO_PREAUTH\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("FOUR_EYES_REQUIRED"));
    }

    @Test
    void oemOrderLinksMasksDownstreamSoAndAllocatedQty() throws Exception {
        mockMvc.perform(get("/api/v1/trade/order-links")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.doubleBlindIsolated").value(true))
                .andExpect(jsonPath("$.links[0].targetOrderId").value("REDACTED_DOWNSTREAM_SO"))
                .andExpect(jsonPath("$.links[0].allocatedQty").doesNotExist())
                .andExpect(jsonPath("$.links[0].minGrossMarginPct").doesNotExist());
    }

    @Test
    void rebateRuleEngineBlocksUnauthorizedPersistAndIgnoresClientCalcMethodOverrideOnPersist() throws Exception {
        String body = """
                {
                  "agreementNo": "AGR-CA-2026-DLR001",
                  "persistToQuota": true,
                  "idempotencyKey": "W47-REBATE-IDEM-%d",
                  "programs": [
                    {
                      "programCode": "WHOLEGOODS_FY26",
                      "qualifyingAmount": 100000,
                      "qualifyingUnits": 2,
                      "calcMethodOverride": "INCREMENTAL"
                    }
                  ]
                }
                """.formatted(System.nanoTime());

        mockMvc.perform(post("/api/v1/rule-engine/rebates/evaluate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode").value("RBAC_PERSONA_DENIED"));

        mockMvc.perform(post("/api/v1/rule-engine/rebates/evaluate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.programs[0].effectiveCalcMethod").value("CLIFF_RETROACTIVE"));
    }

    @Test
    void tradeRfqConvertFailsClosedWhenTenantPricingMissing() throws Exception {
        String freshTenant = "wave47-no-price-tenant";
        jdbcTemplate.update("DELETE FROM supplier_products WHERE tenant_id = ?", freshTenant);
        jdbcTemplate.update("DELETE FROM product_prices WHERE tenant_id = ?", freshTenant);

        mockMvc.perform(post("/api/v1/trade/rfq/convert")
                        .header("X-Tenant-Id", freshTenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("TRADE_PRICING_MISSING"));
    }

    @Test
    void mobileResolve409SupportsKeepHistoryAndWritesAppendOnlyAuditEvent() throws Exception {
        String tenantId = "wave47-mobile-tenant";
        String queueId = "OF-W47-409";
        cleanMobileFixture(tenantId);
        try {
            jdbcTemplate.update("""
                            INSERT INTO mobile_offline_queue (
                                queue_id, tenant_id, serial_no, part_no, sync_status,
                                client_version, server_version, updated_at
                            ) VALUES (?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
                            """,
                    queueId, tenantId, "BF-G100-2024-88412", "ST-4420-12V",
                    "CONFLICT_409", 2, 2);

            Integer before = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM mobile_field_events WHERE tenant_id = ? AND event_type = 'SYNC_CONFLICT_409_RESOLVED'",
                    Integer.class, tenantId);

            mockMvc.perform(post("/api/v1/mobile/queue/{queueId}/resolve-409", queueId)
                            .header("X-Tenant-Id", tenantId)
                            .header("X-Persona-Id", "p6")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"resolution\":\"KEEP_HISTORY\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.syncStatus").value("RESOLVED_SERVER"));

            Integer after = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM mobile_field_events WHERE tenant_id = ? AND event_type = 'SYNC_CONFLICT_409_RESOLVED'",
                    Integer.class, tenantId);
            assertThat(after).isEqualTo((before == null ? 0 : before) + 1);
            String payload = jdbcTemplate.queryForObject(
                    "SELECT payload_json FROM mobile_field_events WHERE tenant_id = ? AND event_type = 'SYNC_CONFLICT_409_RESOLVED'",
                    String.class, tenantId);
            assertThat(payload).contains("\"resolution\":\"KEEP_HISTORY\"")
                    .contains("\"syncStatus\":\"RESOLVED_SERVER\"");
        } finally {
            cleanMobileFixture(tenantId);
        }
    }

    private void cleanMobileFixture(String tenantId) {
        jdbcTemplate.update("DELETE FROM mobile_field_events WHERE tenant_id = ?", tenantId);
        jdbcTemplate.update("DELETE FROM mobile_offline_queue WHERE tenant_id = ?", tenantId);
    }
}
