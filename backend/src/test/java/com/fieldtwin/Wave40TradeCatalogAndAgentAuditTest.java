package com.fieldtwin;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave40TradeCatalogAndAgentAuditTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void tradeCatalogReadsSupplierProductsWithDoubleBlindAndNoPricingGuards() throws Exception {
        // Principal P1 sees full upstream factory & FOB USD + dealer quote CAD from supplier_products
        mockMvc.perform(get("/api/v1/trade/catalog")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.source", is("supplier_products")))
                .andExpect(jsonPath("$.doubleBlindIsolated", is(false)))
                .andExpect(jsonPath("$.items", hasSize(greaterThanOrEqualTo(3))))
                .andExpect(jsonPath("$.items[0].sku", is("BF-LT20-LED")))
                .andExpect(jsonPath("$.items[0].fobUsd", notNullValue()))
                .andExpect(jsonPath("$.items[0].factoryEn", notNullValue()))
                .andExpect(jsonPath("$.items[0].dealerQuoteCad", notNullValue()));

        // Downstream Dealer P7 sees dealerQuoteCad but upstream factory & FOB USD are strictly stripped
        mockMvc.perform(get("/api/v1/trade/catalog")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.doubleBlindIsolated", is(true)))
                .andExpect(jsonPath("$.items[0].fobUsd").doesNotExist())
                .andExpect(jsonPath("$.items[0].factoryEn").doesNotExist())
                .andExpect(jsonPath("$.items[0].dealerQuoteCad", notNullValue()));

        // NO PRICING persona P4 sees zero prices (neither fobUsd nor dealerQuoteCad)
        mockMvc.perform(get("/api/v1/trade/catalog")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricingRedacted", is(true)))
                .andExpect(jsonPath("$.items[0].fobUsd").doesNotExist())
                .andExpect(jsonPath("$.items[0].dealerQuoteCad").doesNotExist());
    }

    @Test
    void agentSandboxProbesPersistRealAuditRowsWithExactHttpCodes() throws Exception {
        mockMvc.perform(post("/api/v1/agent/sandbox-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actionCode\":\"DRAFT_CREATE\",\"targetResource\":\"WC-2026-0891\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.runId", notNullValue()))
                .andExpect(jsonPath("$.decision", is("ALLOWED_DRAFT")));

        mockMvc.perform(post("/api/v1/agent/sandbox-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actionCode\":\"STALE_VERSION_WRITE\",\"targetResource\":\"WC-2026-0891\"}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode", is("STALE_ROW_VERSION_CONFLICT")));

        mockMvc.perform(post("/api/v1/agent/sandbox-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actionCode\":\"CROSS_DOUBLE_BLIND_READ\",\"targetResource\":\"WC-2026-0891\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("AGENCY_ISOLATION_DENIED")));

        mockMvc.perform(get("/api/v1/agent/runs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(greaterThanOrEqualTo(3))));
    }
}
