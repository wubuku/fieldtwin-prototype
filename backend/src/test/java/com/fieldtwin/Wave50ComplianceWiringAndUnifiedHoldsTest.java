package com.fieldtwin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.domain.entity.ErpOutboxEventEntity;
import com.fieldtwin.repository.ErpOutboxEventRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.math.BigDecimal;
import java.time.Instant;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class Wave50ComplianceWiringAndUnifiedHoldsTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ErpOutboxEventRepository outboxRepo;

    @Test
    void expiredWcbCertificateBlocksSubcontractorDispatchAndClearsOnVerify() throws Exception {
        MvcResult subsRes = mockMvc.perform(get("/api/v1/subcontractors")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode subs = objectMapper.readTree(subsRes.getResponse().getContentAsString());
        assertThat(subs.isArray() && subs.size() > 0).isTrue();
        String assignmentId = subs.get(0).get("assignmentId").asText();

        try {
            // 1. Expire WCB certificate in party_identifications
            mockMvc.perform(post("/api/v1/identity/party-identifications/PID-DLR001-WCB/expire")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", "p9"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("EXPIRED"));

            // 2. Unified compliance hold status detects expired WCB cert
            mockMvc.perform(get("/api/v1/channel/compliance-holds")
                            .param("dealerCode", "DLR-001")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", "p1"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.wcbHoldActive").value(true))
                    .andExpect(jsonPath("$.subcontractorDispatchBlocked").value(true));

            // 3. Subcontractor dispatch blocked with 409 WCB_HOLD_DISPATCH_BLOCKED
            mockMvc.perform(post("/api/v1/subcontractors/{assignmentId}/dispatch", assignmentId)
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", "p5"))
                    .andExpect(status().isConflict())
                    .andExpect(jsonPath("$.errorCode").value("WCB_HOLD_DISPATCH_BLOCKED"));
        } finally {
            // Restore WCB cert to VALID so other tests remain clean
            mockMvc.perform(post("/api/v1/identity/party-identifications/PID-DLR001-WCB/verify")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", "p9"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("VALID"));
        }

        // 4. After re-verification, subcontractor dispatch succeeds
        mockMvc.perform(post("/api/v1/subcontractors/{assignmentId}/dispatch", assignmentId)
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ASSIGNED_SCOPED"));
    }

    @Test
    void forceMajeureExtendsWarrantySubmissionWindowFrom30To60Days() throws Exception {
        String claimPayload = """
                {
                  "agreementNo": "AGR-CA-2026-DLR001",
                  "claimNumber": "WC-W50-FM-45D",
                  "monthsElapsed": 10,
                  "hoursLogged": 400,
                  "daysSinceRepairCompletion": 45,
                  "meterSource": "GPS_TELEMETRY",
                  "lines": [
                    {
                      "lineCode": "L1",
                      "lineType": "PART",
                      "catalogMatchStatus": "BOM_MATCHED",
                      "claimedQty": 1,
                      "claimedUnitRate": 180.00
                    }
                  ]
                }
                """;

        try {
            // Ensure Force Majeure is initially off
            jdbcTemplate.update(
                    "UPDATE channel_agreements SET force_majeure_active = false, force_majeure_code = NULL WHERE tenant_id = 'blueforce' AND agreement_no = 'AGR-CA-2026-DLR001'");

            // 1. Without Force Majeure: 45d > 30d window -> PENDING_HUMAN_REVIEW with SUBMISSION_WINDOW_EXCEEDED
            mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", "p1")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(claimPayload))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.effectiveSubmissionWindowDays").value(30))
                    .andExpect(jsonPath("$.verdict").value("PENDING_HUMAN_REVIEW"))
                    .andExpect(jsonPath("$.reasons", hasItem("SUBMISSION_WINDOW_EXCEEDED")));

            // 2. Activate Force Majeure on AGR-CA-2026-DLR001
            mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/force-majeure")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", "p2")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"code\":\"FM-2026-AB-COLD\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.forceMajeureActive").value(true));

            // 3. With Force Majeure active: 45d <= 60d window -> AUTO_APPROVED
            mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", "p1")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(claimPayload))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.effectiveSubmissionWindowDays").value(60))
                    .andExpect(jsonPath("$.forceMajeureCode").value("FM-2026-AB-COLD"))
                    .andExpect(jsonPath("$.verdict").value("AUTO_APPROVED"));
        } finally {
            jdbcTemplate.update(
                    "UPDATE channel_agreements SET force_majeure_active = false, force_majeure_code = NULL WHERE tenant_id = 'blueforce' AND agreement_no = 'AGR-CA-2026-DLR001'");
        }
    }

    @Test
    void fullArRebateOffsetAutoReleasesArCreditHoldAndPersistsDealerShipment() throws Exception {
        String tenant = "w50-ar-offset-ship";

        // 1. Seed overdue AR outbox balance and place AR_CREDIT_HOLD
        ErpOutboxEventEntity arHoldOutbox = new ErpOutboxEventEntity();
        arHoldOutbox.setEventId("OUTBOX-W50-ARH-01");
        arHoldOutbox.setTenantId(tenant);
        arHoldOutbox.setEventType("AR_CREDIT_HOLD");
        arHoldOutbox.setAggregateRef("INV-W50-OVERDUE");
        arHoldOutbox.setStatus("PENDING");
        arHoldOutbox.setRetryCount(0);
        arHoldOutbox.setAmountCad(new BigDecimal("18500.00"));
        arHoldOutbox.setFxRateUsdCad(BigDecimal.ONE);
        arHoldOutbox.setUpdatedAt(Instant.now());
        outboxRepo.save(arHoldOutbox);

        mockMvc.perform(post("/api/v1/finance/credit-hold")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"hold\":true,\"dealerCode\":\"DLR-001\",\"reason\":\"60d+ overdue AR\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.complianceHolds.arCreditHoldActive").value(true));

        // 2. Clear customs, then verify dealer dispatch is blocked by AR_CREDIT_HOLD
        mockMvc.perform(post("/api/v1/trade/shipments/clear-customs")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/trade/shipments/dispatch-dealer")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dealerCode\":\"DLR-001\",\"quantity\":4}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode").value("AR_CREDIT_HOLD_SHIPMENT_BLOCKED"));

        // 3. Full rebate offset clears remaining AR to 0 -> auto-appends AR_CREDIT_HOLD_RELEASE
        mockMvc.perform(post("/api/v1/finance/credit-hold/offset")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"offsetCad\":18500.00,\"dealerCode\":\"DLR-001\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.remainingOverdueArCad").value(0))
                .andExpect(jsonPath("$.arCreditHoldReleased").value(true))
                .andExpect(jsonPath("$.complianceHolds.arCreditHoldActive").value(false));

        // 4. Dealer dispatch now succeeds and persists real rows into shipments + communication_events
        MvcResult dispatchRes = mockMvc.perform(post("/api/v1/trade/shipments/dispatch-dealer")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dealerCode\":\"DLR-001\",\"quantity\":4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dispatched").value(true))
                .andReturn();

        JsonNode body = objectMapper.readTree(dispatchRes.getResponse().getContentAsString());
        String shipmentId = body.get("shipmentId").asText();
        String commEventId = body.get("commEventId").asText();
        assertThat(shipmentId).startsWith("SHP-DLR-");
        assertThat(commEventId).startsWith("COMM-SHP-");

        Integer shipmentRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM shipments WHERE tenant_id = ? AND shipment_id = ?",
                Integer.class, tenant, shipmentId);
        Integer commRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM communication_events WHERE tenant_id = ? AND communication_event_id = ?",
                Integer.class, tenant, commEventId);
        assertThat(shipmentRows).isEqualTo(1);
        assertThat(commRows).isEqualTo(1);
    }
}
