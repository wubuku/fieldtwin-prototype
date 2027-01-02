package com.fieldtwin;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class Wave7FullManualParityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void wave7ChannelGeoConflictCureAndCountersignFlows() throws Exception {
        // GiST territory overlap -> HTTP 409 GIST_TERRITORY_OVERLAP (CA-AB / SQLSTATE 23P01)
        mockMvc.perform(post("/api/v1/channel/agreements/check-geo-conflict")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"region": "CA-AB"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("GIST_TERRITORY_OVERLAP")))
                .andExpect(jsonPath("$.conflictRegion", is("CA-AB")))
                .andExpect(jsonPath("$.sqlState", is("23P01")))
                .andExpect(jsonPath("$.message", containsString("23P01")));

        // Cure period actions persist lifecycle status transitions
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/cure")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"action": "START_CURE"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CURE_PERIOD")));

        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/cure")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"action": "BUY_UP"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("BUY_UP_SETTLED")));

        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/cure")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"action": "REVOKE"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("REVOKED")));

        String cureStatus = jdbcTemplate.queryForObject(
                "SELECT status FROM channel_agreements WHERE agreement_no = 'AGR-CA-2026-DLR001'",
                String.class);
        assertEquals("REVOKED", cureStatus);

        // FY27 dealer renewal countersign (upsert) persists DEALER_COUNTERSIGNED / AMENDMENT_REQUESTED
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2027-PH01/countersign")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"decision": "DEALER_COUNTERSIGNED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("DEALER_COUNTERSIGNED")));

        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2027-PH01/countersign")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"decision": "AMENDMENT_REQUESTED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("AMENDMENT_REQUESTED")));

        Integer countersigned = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM channel_agreements WHERE agreement_no = 'AGR-CA-2027-PH01'",
                Integer.class);
        assertEquals(1, countersigned);
    }

    @Test
    void wave7SettlementBatchNetingFxVarianceAndIdempotency() throws Exception {
        // Batch netting creates gap-free BAT-2026-12-0041 once (idempotent replay)
        mockMvc.perform(post("/api/v1/settlements/batch-netting")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.docNo", is("BAT-2026-12-0041")))
                .andExpect(jsonPath("$.docType", is("BATCH_NETTING")))
                .andExpect(jsonPath("$.amountCad", is(-67870.0)));

        mockMvc.perform(post("/api/v1/settlements/batch-netting")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.docNo", is("BAT-2026-12-0041")));

        Integer batchCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM settlement_documents WHERE doc_no = 'BAT-2026-12-0041'",
                Integer.class);
        assertEquals(1, batchCount);

        // FX settlement appends FX_REALIZED_VARIANCE -14.20 CAD once (idempotent replay)
        mockMvc.perform(post("/api/v1/settlements/fx-settlement")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.docNo", is("FX-2026-1201")))
                .andExpect(jsonPath("$.docType", is("FX_REALIZED_VARIANCE")))
                .andExpect(jsonPath("$.amountCad", is(28.4)));

        mockMvc.perform(post("/api/v1/settlements/fx-settlement")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.docNo", is("FX-2026-1201")));

        Integer fxCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM settlement_documents WHERE doc_no = 'FX-2026-1201'",
                Integer.class);
        assertEquals(1, fxCount);

        // NO PRICING persona remains blocked from settlement ledger mutations
        mockMvc.perform(post("/api/v1/settlements/batch-netting")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("NO_PRICING_LEDGER_DENIED")));
    }

    @Test
    void wave7BomInboxInventoryVarianceAndMinMaxReplenishment() throws Exception {
        // BOM inbox candidate approval promotes LH-750K maturity from L0 to L2
        mockMvc.perform(get("/api/v1/products/bom-inbox")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.candidates", hasSize(1)))
                .andExpect(jsonPath("$.candidates[0].candidateId", is("BOM-CAND-LH750K-001")));

        mockMvc.perform(post("/api/v1/products/bom-inbox/BOM-CAND-LH750K-001/decide")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"decision": "APPROVED", "note": "Validated LH-750K BOM rev3"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.candidateId", is("BOM-CAND-LH750K-001")))
                .andExpect(jsonPath("$.decision", is("APPROVED")))
                .andExpect(jsonPath("$.status", is("APPROVED")))
                .andExpect(jsonPath("$.productCode", is("LH-750K")))
                .andExpect(jsonPath("$.maturityLevel", is("L2")));

        String maturity = jdbcTemplate.queryForObject(
                "SELECT maturity_level FROM products WHERE product_code = 'LH-750K'",
                String.class);
        assertEquals("L2", maturity);

        // Append-only inventory variance for cycle count PI-2026-Q4-PH01
        mockMvc.perform(post("/api/v1/inventory/variances")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "countPlanNo": "PI-2026-Q4-PH01",
                                  "invItemId": "INV-DLR001-CTRL",
                                  "productCode": "CMP-CTRL-IG200",
                                  "facilityCode": "FAC-AB-REDDEER-14",
                                  "systemQty": 6,
                                  "countedQty": 5,
                                  "reasonCode": "SHRINKAGE"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.countPlanNo", is("PI-2026-Q4-PH01")))
                .andExpect(jsonPath("$.varianceQty", is(-1)))
                .andExpect(jsonPath("$.status", is("POSTED_APPEND_ONLY")));

        Integer variances = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM inventory_variances WHERE count_plan_no = 'PI-2026-Q4-PH01'",
                Integer.class);
        assertTrue(variances != null && variances >= 2);

        // Min-Max replenishment PO persisted into parts_backorders (idempotent)
        mockMvc.perform(post("/api/v1/parts/replenishment")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderNo", is("PO-REPL-2026-0412")))
                .andExpect(jsonPath("$.status", is("REPLENISHMENT_CREATED")))
                .andExpect(jsonPath("$.aogStatus", is("REPLENISHMENT_CREATED")));

        mockMvc.perform(post("/api/v1/parts/replenishment")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderNo", is("PO-REPL-2026-0412")));

        Integer replenishmentCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM parts_core_backorders WHERE order_no = 'PO-REPL-2026-0412'",
                Integer.class);
        assertEquals(1, replenishmentCount);
    }

    @Test
    void wave7GuardrailTamperResaleTransferIdempotentClaimAndComplianceHold() throws Exception {
        // Dealer price/cost field mutation tamper probe -> 403 + persisted audit log
        mockMvc.perform(post("/api/v1/guardrails/dealer-tamper-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"targetResource": "standard_unit_cost_cad"}
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("DEALER_PRICE_MUTATION_FORBIDDEN")));

        mockMvc.perform(get("/api/v1/guardrails/audit-logs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$[0].probeType", is("DEALER_PRICE_MUTATION_PROBE")))
                .andExpect(jsonPath("$[0].verdict", is("BLOCKED_403")));

        // Resale transfer terminates asset coverage state and persists
        mockMvc.perform(post("/api/v1/telemetry/assets/BF-G100-2024-88412/resale-transfer")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"buyerName": "Northern Basin Rentals", "registrationNo": "REG-2026-1201"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.serialNo", is("BF-G100-2024-88412")))
                .andExpect(jsonPath("$.status", is("TERMINATED_ON_RESALE")))
                .andExpect(jsonPath("$.exceptionCode", is("WARRANTY_VOID_RESALE")));

        String assetStatus = jdbcTemplate.queryForObject(
                "SELECT telemetry_status FROM fixed_assets WHERE serial_no = 'BF-G100-2024-88412'",
                String.class);
        assertEquals("TERMINATED_ON_RESALE", assetStatus);

        // Idempotent claim submission: first 201, duplicate 409 IDEMPOTENT_DUPLICATE_BLOCKED
        mockMvc.perform(post("/api/v1/warranty/claims/submit-idempotent")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clientSubmissionId": "SUB-PH-2026-0891-DUP", "claimNo": "WC-2026-0891"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.claimNo", is("WC-2026-0891")))
                .andExpect(jsonPath("$.clientSubmissionId", is("SUB-PH-2026-0891-DUP")));

        mockMvc.perform(post("/api/v1/warranty/claims/submit-idempotent")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clientSubmissionId": "SUB-PH-2026-0891-DUP", "claimNo": "WC-2026-0891"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("IDEMPOTENT_DUPLICATE_BLOCKED")));

        Integer duplicateCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM warranty_claims WHERE client_submission_id = 'SUB-PH-2026-0891-DUP'",
                Integer.class);
        assertEquals(1, duplicateCount);

        // Compliance hold / clear updates persisted claim state
        mockMvc.perform(post("/api/v1/warranty/claims/compliance-hold")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"auditCaseNo": "AUDIT-2026-0419", "hold": true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("COMPLIANCE_HOLD")))
                .andExpect(jsonPath("$.complianceStatus", is("COMPLIANCE_HOLD")));

        mockMvc.perform(post("/api/v1/warranty/claims/compliance-hold")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"auditCaseNo": "AUDIT-2026-0419", "hold": false}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("CLEARED")));

        String claimStatus = jdbcTemplate.queryForObject(
                "SELECT status FROM warranty_claims WHERE claim_no = 'WC-2026-0891'",
                String.class);
        assertEquals("CLEARED", claimStatus);
    }

    @Test
    void wave7MobileFieldEventsSeedAndCreateCoverage() throws Exception {
        Integer beforeEventCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM mobile_field_events WHERE tenant_id = 'blueforce'",
                Integer.class);
        assertTrue(beforeEventCount != null && beforeEventCount >= 5);

        // Seeded field events cover P6 time entry, 500h PM, meter replacement, subcontractor handover & EU PDI
        mockMvc.perform(get("/api/v1/mobile/field-events")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricingRedacted", is(true)))
                .andExpect(jsonPath("$.count", is(beforeEventCount)))
                .andExpect(jsonPath("$.events", hasSize(beforeEventCount)))
                .andExpect(jsonPath("$.events[*].eventType", hasItem("TIME_ENTRY_CHECKIN")))
                .andExpect(jsonPath("$.events[*].eventType", hasItem("PM_500H_COMPLIANT")))
                .andExpect(jsonPath("$.events[*].eventType", hasItem("METER_REPLACED")))
                .andExpect(jsonPath("$.events[*].eventType", hasItem("SUBCONTRACTOR_HANDOVER_READY")))
                .andExpect(jsonPath("$.events[*].eventType", hasItem("EU_PDI_SIGNED")));

        // Creating new field event persists and increments store
        MvcResult createRes = mockMvc.perform(post("/api/v1/mobile/field-events")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "eventType": "PM_500H_COMPLIANT",
                                  "assetSerial": "BF-G100-2024-88412",
                                  "actorRole": "p6",
                                  "payloadJson": "{\\"meterHours\\":1502.0,\\"filterLot\\":\\"LOT-FLT-2026-09\\"}"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eventType", is("PM_500H_COMPLIANT")))
                .andExpect(jsonPath("$.assetSerial", is("BF-G100-2024-88412")))
                .andExpect(jsonPath("$.actorRole", is("p6")))
                .andExpect(jsonPath("$.payloadJson", containsString("LOT-FLT-2026-09")))
                .andReturn();
        String createdEventId = objectMapper.readTree(createRes.getResponse().getContentAsString())
                .path("eventId").asText();

        Integer eventCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM mobile_field_events WHERE tenant_id = 'blueforce'",
                Integer.class);
        assertTrue(eventCount != null && eventCount == beforeEventCount + 1);

        mockMvc.perform(post("/api/v1/mobile/field-events")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode", is("MISSING_FIELD_EVENT_TYPE")));

        jdbcTemplate.update("DELETE FROM fixed_asset_maints WHERE maint_id = ?", "MNT-" + createdEventId);
        jdbcTemplate.update("DELETE FROM mobile_field_events WHERE event_id = ?", createdEventId);
    }
}
