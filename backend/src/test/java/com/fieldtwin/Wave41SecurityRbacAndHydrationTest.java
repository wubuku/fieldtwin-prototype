package com.fieldtwin;

import com.fieldtwin.repository.RlsSecurityAuditLogRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave41SecurityRbacAndHydrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private RlsSecurityAuditLogRepository auditLogRepository;

    @Test
    void canonicalTableExplorerBlocksAuthAndPricingTablesAndStripsSensitiveColumns() throws Exception {
        // Non-ops/non-p9 blocked from user_logins
        mockMvc.perform(get("/api/v1/canonical/tables/user_logins")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("AUTH_TABLE_ACCESS_DENIED")));

        // P9 can inspect user_logins, but password_hash must never be returned
        mockMvc.perform(get("/api/v1/canonical/tables/user_logins")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("password_hash"))));

        // NO PRICING persona (p6) blocked from pricing-sensitive table
        mockMvc.perform(get("/api/v1/canonical/tables/product_prices")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("NO_PRICING_TABLE_DENIED")));

        // Upstream OEM (p8) home-pulse masks dealer identity and GPS coordinates
        mockMvc.perform(get("/api/v1/canonical/home-pulse")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p8"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dealerContext.dealerCode", is("DLR-MASKED")))
                .andExpect(jsonPath("$.dealerContext.dealerName", is("MASKED_BY_DISTRIBUTOR")))
                .andExpect(jsonPath("$.assets[0].latitude").doesNotExist())
                .andExpect(jsonPath("$.assets[0].longitude").doesNotExist());
    }

    @Test
    void tradeCustomsHoldCannotBeBypassedAndDoubleBlindIsolatesOem() throws Exception {
        // Double-blind isolation for p8 & oem_a on /api/v1/trade/overview
        for (String oemPersona : new String[]{"p8", "oem_a"}) {
            mockMvc.perform(get("/api/v1/trade/overview")
                            .header("X-Tenant-Id", "blueforce")
                            .header("X-Persona-Id", oemPersona))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.doubleBlindIsolated", is(true)))
                    .andExpect(jsonPath("$.downstreamRfqNo").doesNotExist())
                    .andExpect(jsonPath("$.downstreamSoNo").doesNotExist())
                    .andExpect(jsonPath("$.fxCadPerUsd").doesNotExist());
        }

        // Unseeded tenant catalog returns empty list (no blueforce fallback)
        mockMvc.perform(get("/api/v1/trade/catalog")
                        .header("X-Tenant-Id", "tenant-unseeded-w41")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(0)));

        // Customs hold bypass closed: passing customsCleared=true without clearing DB first returns 412
        String isolatedTenant = "w41-customs-tenant";
        mockMvc.perform(post("/api/v1/trade/shipments/intake")
                        .header("X-Tenant-Id", isolatedTenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"customsCleared\":true}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode", is("CUSTOMS_HOLD_BLOCKED")));

        // Clearing customs explicitly then allows intake
        mockMvc.perform(post("/api/v1/trade/shipments/clear-customs")
                        .header("X-Tenant-Id", isolatedTenant)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.customsStatus", is("CUSTOMS_CLEARED")));

        mockMvc.perform(post("/api/v1/trade/shipments/intake")
                        .header("X-Tenant-Id", isolatedTenant)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"customsCleared\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.intakeCompleted", is(true)));
    }

    @Test
    void rbacBlocksUnauthorizedPersonasOnWriteEndpoints() throws Exception {
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/settle")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"approvedAmountCad\":2480.00}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/warranty/claims/batch-auto-approve")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/trade/rfq/convert")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fxShockActive\":false}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/oem-factory/claims/UP-WC-2026-0891/decision")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\":\"OEM_ACK_ACCEPTED\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/activate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/rma/inspections/RMA-2026-0318/lab")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"labResult\":\"DEFECT_CONFIRMED\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void noPricingPersonaReceivesZeroMonetaryFieldsAcrossEndpoints() throws Exception {
        mockMvc.perform(get("/api/v1/finance/outbox")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("amountCad"))))
                .andExpect(content().string(not(containsString("fxRateUsdCad"))));

        mockMvc.perform(get("/api/v1/rule-engine/logs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("approvedAmountCad"))));

        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("currentPartsStockCad"))));

        mockMvc.perform(get("/api/v1/rebates/summary")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rebateRatePct").doesNotExist());

        mockMvc.perform(get("/api/v1/subrogation/cases")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("claimedRecoveryCad"))))
                .andExpect(content().string(not(containsString("counterOfferCad"))));
    }

    @Test
    void oemFactoryProbesReturn403AndCommitRealAuditRows() throws Exception {
        mockMvc.perform(get("/api/v1/oem-factory/probe/raw-exif")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("AGENCY_ISOLATION_DENIED")));

        mockMvc.perform(get("/api/v1/oem-factory/probe/downstream-so")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("TRADE_ISOLATION_DENIED")));

        var logs = auditLogRepository.findByTenantIdOrderByCreatedAtDesc("blueforce");
        assertTrue(logs.stream().anyMatch(l -> "OEM_RAW_EXIF_PROBE".equals(l.getProbeType()) && "BLOCKED_403".equals(l.getVerdict())));
        assertTrue(logs.stream().anyMatch(l -> "OEM_DOWNSTREAM_SO_PROBE".equals(l.getProbeType()) && "BLOCKED_403".equals(l.getVerdict())));
    }
}
