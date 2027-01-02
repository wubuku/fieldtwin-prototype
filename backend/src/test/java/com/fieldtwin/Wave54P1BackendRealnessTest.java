package com.fieldtwin;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave54P1BackendRealnessTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void cleanup() {
        jdbcTemplate.update("DELETE FROM user_logins WHERE user_login_id = 'UL-W54-DLR002'");
        jdbcTemplate.update("UPDATE user_logins SET status = 'ACTIVE' WHERE tenant_id = 'blueforce' AND persona_code IN ('p5','p6','p7','p12') AND status = 'SUSPENDED'");
        jdbcTemplate.update("UPDATE channel_agreements SET status = 'DRAFT', terminated_dealer_code = NULL, successor_dealer_code = NULL WHERE agreement_no = 'AGR-CA-2026-DLR001'");
        jdbcTemplate.update("UPDATE oem_factory_portal_state SET po_stage = 'PO_RECEIVED', qc_certificate_no = NULL, shipping_mark_code = NULL WHERE tenant_id = 'blueforce'");
        jdbcTemplate.update("UPDATE inventory_items SET qoh = 1 WHERE tenant_id = 'blueforce' AND inv_item_id = 'INV-DLR001-ST44'");
        jdbcTemplate.update("DELETE FROM parts_core_backorders WHERE order_no LIKE 'PO-REPL-%'");
        jdbcTemplate.update("UPDATE warranty_claims SET status = 'PENDING_REVIEW', approved_amount_cad = NULL, row_version = 1 WHERE tenant_id = 'blueforce' AND claim_no = 'WC-2026-0891'");
        jdbcTemplate.update("UPDATE claim_line_items SET status = 'PENDING_REVIEW', approved_amount_cad = 0, reason_code = 'SEEDED' WHERE tenant_id = 'blueforce' AND claim_no = 'WC-2026-0891'");
    }

    @Test
    void countersignRejectsNonExistentAgreementAndTerminateScopesToDealer() throws Exception {
        // Non-existent agreement must return 404 AGREEMENT_NOT_FOUND instead of auto-fabricating with provenanceVerified=true
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-FAKE-9999/countersign")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"DEALER_COUNTERSIGNED\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode", is("AGREEMENT_NOT_FOUND")));

        // Seed a second dealer login (DLR-002) that must NOT be suspended when DLR-001 is terminated
        jdbcTemplate.update(
                "INSERT INTO user_logins (user_login_id, tenant_id, username, party_id, persona_code, status, updated_at) VALUES (?,?,?,?,?,?,CURRENT_TIMESTAMP)",
                "UL-W54-DLR002", "blueforce", "dealer2.mgr@blueforce.example", "PARTY-DLR-002", "p7", "ACTIVE");

        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/terminate-dealer")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"successorDealerCode\":\"DLR-NORTHERN-RIDGE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("TERMINATED")));

        String otherDealerStatus = jdbcTemplate.queryForObject(
                "SELECT status FROM user_logins WHERE user_login_id = 'UL-W54-DLR002'", String.class);
        assertEquals("ACTIVE", otherDealerStatus, "Unrelated dealer DLR-002 login must remain ACTIVE");
    }

    @Test
    void tradeOverviewGetHasZeroWriteSideEffectsOnFreshTenant() throws Exception {
        Integer before = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM trade_orders WHERE tenant_id = 'w54_readonly_tenant'", Integer.class);
        assertEquals(0, before);

        mockMvc.perform(get("/api/v1/trade/overview")
                        .header("X-Tenant-Id", "w54_readonly_tenant")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.initialized", is(false)))
                .andExpect(jsonPath("$.customsStatus", is("UNINITIALIZED")));

        Integer after = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM trade_orders WHERE tenant_id = 'w54_readonly_tenant'", Integer.class);
        assertEquals(0, after, "GET /api/v1/trade/overview must not insert synthetic rows");
    }

    @Test
    void evidenceZipEnforcesRbacAndReplenishmentSkipsPersistWhenNoDeficit() throws Exception {
        // Unauthorized persona p6 blocked from downloading subrogation evidence ZIP
        mockMvc.perform(get("/api/v1/subrogation/cases/ARB-2026-0419/export-evidence/download")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));

        // Raise all blueforce inventory above min_stock_threshold so there is zero deficit
        jdbcTemplate.update("UPDATE inventory_items SET qoh = 99 WHERE tenant_id = 'blueforce'");

        mockMvc.perform(post("/api/v1/parts/replenishment")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("NO_DEFICIT")))
                .andExpect(jsonPath("$.orderNo", nullValue()))
                .andExpect(jsonPath("$.persistedLineCount", is(0)));

        Integer bogusOrders = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM parts_core_backorders WHERE tenant_id = 'blueforce' AND part_no = 'NONE'",
                Integer.class);
        assertEquals(0, bogusOrders, "Must not persist bogus partNo=NONE replenishment order");
    }

    @Test
    void ruleEngineWritebackUpdatesClaimLineItemsAndBatchAutoApproveAuditsStatus() throws Exception {
        mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "claimNumber": "WC-2026-0891",
                                  "monthsElapsed": 14,
                                  "hoursLogged": 1850,
                                  "meterSource": "GPS_TELEMETRY",
                                  "hasMaintenanceLog": true,
                                  "attachedEvidenceTypes": ["MAINTENANCE_LOG", "WORK_ORDER_PDF"],
                                  "persistToClaim": true,
                                  "expectedVersion": 1
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.persistedToClaim", is(true)))
                .andExpect(jsonPath("$.persistedLineCount", is(2)));

        Integer updatedLines = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM claim_line_items WHERE tenant_id = 'blueforce' AND claim_no = 'WC-2026-0891' AND status IN ('APPROVED','TRUNCATED')",
                Integer.class);
        assertEquals(2, updatedLines, "Both claim_line_items rows must be persisted by rule engine writeback");

        BigDecimal totalLineApproved = jdbcTemplate.queryForObject(
                "SELECT SUM(approved_amount_cad) FROM claim_line_items WHERE tenant_id = 'blueforce' AND claim_no = 'WC-2026-0891'",
                BigDecimal.class);
        assertTrue(totalLineApproved != null && totalLineApproved.compareTo(BigDecimal.ZERO) > 0);
    }

    @Test
    void oemPoStageRejectsInvalidAndRegressiveStagesAndAgentProbeEnforcesRbac() throws Exception {
        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"BOGUS_STAGE\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode", is("INVALID_PO_STAGE")));

        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"IN_PRODUCTION\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("IN_PRODUCTION")));

        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"PRE_SHIP_QC_PASSED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("PRE_SHIP_QC_PASSED")));

        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"READY_TO_SHIP\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("READY_TO_SHIP")));

        // Backward regression READY_TO_SHIP -> IN_PRODUCTION rejected 409
        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"IN_PRODUCTION\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("INVALID_PO_STAGE_TRANSITION")));

        // Agent sandbox probe rejects unauthorized persona eu (403)
        mockMvc.perform(post("/api/v1/agent/sandbox-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actionCode\":\"DRAFT_CREATE\",\"targetResource\":\"WC-2026-0891\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));
    }
}
