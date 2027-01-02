package com.fieldtwin;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave39TradeLinksRebatesAndTelemetryClaimTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void tradeOrderLinksPersistenceAndDoubleBlindIsolation() throws Exception {
        // Principal P1 updates trade_order_links topology to SPLIT_ALLOCATION and reads it back
        mockMvc.perform(post("/api/v1/trade/order-links/mode")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"linkType\":\"SPLIT_ALLOCATION\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeLinkType", is("SPLIT_ALLOCATION")))
                .andExpect(jsonPath("$.doubleBlindIsolated", is(false)));

        mockMvc.perform(get("/api/v1/trade/order-links")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeLinkType", is("SPLIT_ALLOCATION")));

        // Downstream dealer P7 is double-blind isolated on read and 403 on write
        mockMvc.perform(get("/api/v1/trade/order-links")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.doubleBlindIsolated", is(true)));

        mockMvc.perform(post("/api/v1/trade/order-links/mode")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"linkType\":\"DROPSHIP\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("TRADE_ISOLATION_DENIED")));

        // Restore default BACK_TO_BACK for subsequent tests
        mockMvc.perform(post("/api/v1/trade/order-links/mode")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"linkType\":\"BACK_TO_BACK\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeLinkType", is("BACK_TO_BACK")));
    }

    @Test
    void rebatesSummaryReadsDynamicAgreementVersionRules() throws Exception {
        mockMvc.perform(get("/api/v1/rebates/summary")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeTier", is("T2_GOLD_4PCT")))
                .andExpect(jsonPath("$.ruleEngineTierCode", is("T2_REGIONAL")))
                .andExpect(jsonPath("$.ruleVersionRef", notNullValue()));
    }

    @Test
    void telemetryDispatchClaimPersistsRealWarrantyClaimRow() throws Exception {
        MvcResult res = mockMvc.perform(post("/api/v1/telemetry/claims/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"sourceMode\":\"GPS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.warrantyClaimPersisted", is(true)))
                .andExpect(jsonPath("$.claimNo", notNullValue()))
                .andReturn();

        JsonNode body = objectMapper.readTree(res.getResponse().getContentAsString());
        String claimNo = body.path("claimNo").asText();

        Integer count = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM warranty_claims WHERE tenant_id = 'blueforce' AND claim_no = ?",
                Integer.class, claimNo);
        assertTrue(count != null && count == 1, "Dispatched telemetry claim must exist in warranty_claims: " + claimNo);
    }

    @Test
    void endUserTicketDispatchWritesCommunicationAuditEvent() throws Exception {
        mockMvc.perform(post("/api/v1/end-user/tickets/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"scenarioType\":\"IN_WARRANTY\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ticketNo", is("WO-2026-9914")));

        Integer auditCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM communication_events WHERE tenant_id = 'blueforce' AND communication_event_type_id = 'EU_TICKET_DISPATCH'",
                Integer.class);
        assertTrue(auditCount != null && auditCount >= 1, "EU ticket dispatch must persist communication_events audit row");
    }
}
