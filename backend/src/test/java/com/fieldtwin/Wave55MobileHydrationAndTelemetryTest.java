package com.fieldtwin;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave55MobileHydrationAndTelemetryTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @AfterEach
    void cleanup() {
        jdbcTemplate.update("DELETE FROM cust_request_statuses WHERE claim_id LIKE 'WC-MOB-OF-W55%'");
        jdbcTemplate.update("DELETE FROM cust_request_parties WHERE claim_id LIKE 'WC-MOB-OF-W55%'");
        jdbcTemplate.update("DELETE FROM warranty_claims WHERE claim_no LIKE 'WC-MOB-OF-W55%'");
        jdbcTemplate.update("DELETE FROM mobile_offline_queue WHERE queue_id LIKE 'OF-W55%'");
        jdbcTemplate.update("DELETE FROM fixed_assets WHERE serial_no LIKE 'BF-LT20-2026-90%'");
        jdbcTemplate.update("UPDATE trade_orders SET customs_status = 'CUSTOMS_HOLD', minted_sn_range = NULL WHERE tenant_id = 'blueforce'");
    }

    @Test
    void mobileSyncAllHydratesRealAssetModelAndDealerFromFixedAssets() throws Exception {
        mockMvc.perform(post("/api/v1/mobile/queue/drafts")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "queueId": "OF-W55-UTV",
                                  "serialNo": "BF-UTV4-2025-33018",
                                  "partNo": "ST-4420-12V"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.queueId", is("OF-W55-UTV")));

        mockMvc.perform(post("/api/v1/mobile/queue/sync-all")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.createdClaimNos", hasItem("WC-MOB-OF-W55-UTV")));

        mockMvc.perform(get("/api/v1/warranty/claims")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.claims[?(@.claimNo=='WC-MOB-OF-W55-UTV')].serialNo", hasItem("BF-UTV4-2025-33018")))
                .andExpect(jsonPath("$.claims[?(@.claimNo=='WC-MOB-OF-W55-UTV')].modelName", hasItem(containsString("UTV-800"))))
                .andExpect(jsonPath("$.claims[?(@.claimNo=='WC-MOB-OF-W55-UTV')].dealerCode", hasItem("DLR-002")));
    }

    @Test
    void tradeIntakeMintedAssetsAppearInLiveTelemetryAssetsEndpoint() throws Exception {
        mockMvc.perform(post("/api/v1/trade/shipments/clear-customs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/trade/shipments/intake")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"quantity\": 2}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mintedSnRange", is("BF-LT20-2026-9001..9002")));

        mockMvc.perform(get("/api/v1/telemetry/assets")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assets[?(@.serialNo=='BF-LT20-2026-9001')].category", hasItem("LIGHT_TOWER")))
                .andExpect(jsonPath("$.assets[?(@.serialNo=='BF-LT20-2026-9002')].telemetryStatus", hasItem("OFFLINE")));
    }
}
