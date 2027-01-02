package com.fieldtwin;

import com.fasterxml.jackson.databind.JsonNode;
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

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class Wave9FinalHydrationParityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void telemetryHydrationReflectsGeofenceAndClaimDispatchAndTenantModulesPersist() throws Exception {
        // Baseline telemetry hydration: no geofence dispatch / no telemetry-triggered claim yet
        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.telemetry.geofenceDispatched", is(false)))
                .andExpect(jsonPath("$.telemetry.latestClaimDispatchedSn", nullValue()));

        // Geofence recovery dispatch writes a DISPATCHED / RECOVERY alarm
        mockMvc.perform(post("/api/v1/telemetry/alarms/geofence-dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"serialNo": "BF-G100-2024-88412"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workOrderNo", is("RECOVERY-2026-0418")));

        // Telemetry-triggered claim dispatch persists asset.dispatched_claim_no
        mockMvc.perform(post("/api/v1/telemetry/claims/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"serialNo": "BF-G100-2024-88412", "sourceMode": "GPS"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.claimNo", is("WC-GPS-2026-0942")));

        // Workspace snapshot now exposes geofenceDispatched + latestClaimDispatchedSn
        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.telemetry.geofenceDispatched", is(true)))
                .andExpect(jsonPath("$.telemetry.latestClaimDispatchedSn", is("BF-G100-2024-88412")));

        // Tenant module toggles persist and are returned by GET /api/v1/tenants
        mockMvc.perform(patch("/api/v1/tenants/blueforce/modules")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tradeUpstream": false, "rebateQuota": false}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.modules.tradeUpstream", is(false)))
                .andExpect(jsonPath("$.modules.rebateQuota", is(false)));

        MvcResult result = mockMvc.perform(get("/api/v1/tenants")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode root = objectMapper.readTree(result.getResponse().getContentAsString());
        JsonNode blueforce = null;
        for (JsonNode tenant : root) {
            if ("blueforce".equals(tenant.path("code").asText())) {
                blueforce = tenant;
                break;
            }
        }
        assertNotNull(blueforce);
        assertFalse(blueforce.path("modules").path("tradeUpstream").asBoolean());
        assertFalse(blueforce.path("modules").path("rebateQuota").asBoolean());
        Boolean dbTradeUpstream = jdbcTemplate.queryForObject(
                "SELECT mod_trade_upstream FROM tenants WHERE tenant_id = 'blueforce'", Boolean.class);
        Boolean dbRebateQuota = jdbcTemplate.queryForObject(
                "SELECT mod_rebate_quota FROM tenants WHERE tenant_id = 'blueforce'", Boolean.class);
        assertEquals(Boolean.FALSE, dbTradeUpstream);
        assertEquals(Boolean.FALSE, dbRebateQuota);
    }

    @Test
    void mobileOfflineDraftPersistsAndIncrementsHydrationPendingQueue() throws Exception {
        // Baseline pending queue has two seeded items
        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mobile.pendingQueueCount", is(2)))
                .andExpect(jsonPath("$.mobile.queueItems", hasSize(2)));

        // Persist a new offline draft via POST /api/v1/mobile/queue/drafts -> HTTP 201
        mockMvc.perform(post("/api/v1/mobile/queue/drafts")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "queueId": "OF-2026-022",
                                  "serialNo": "BF-G100-2024-88412",
                                  "partNo": "ST-4420-12V",
                                  "coldOverride": true
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.queueId", is("OF-2026-022")))
                .andExpect(jsonPath("$.tenantId", is("blueforce")))
                .andExpect(jsonPath("$.serialNo", is("BF-G100-2024-88412")))
                .andExpect(jsonPath("$.partNo", is("ST-4420-12V")))
                .andExpect(jsonPath("$.syncStatus", is("DRAFT")))
                .andExpect(jsonPath("$.clientVersion", is(1)))
                .andExpect(jsonPath("$.serverVersion", is(1)));

        Integer draftRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM mobile_offline_queue WHERE queue_id = 'OF-2026-022' "
                        + "AND sync_status = 'DRAFT' AND client_version = 1 AND server_version = 1",
                Integer.class);
        assertEquals(1, draftRows);

        // Hydration snapshot immediately reflects the additional pending queue item
        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mobile.pendingQueueCount", is(3)))
                .andExpect(jsonPath("$.mobile.queueItems", hasSize(3)))
                .andExpect(jsonPath("$.mobile.queueItems[2].queueId", is("OF-2026-022")))
                .andExpect(jsonPath("$.mobile.queueItems[2].syncStatus", is("DRAFT")));

        jdbcTemplate.update(
                "DELETE FROM mobile_offline_queue WHERE tenant_id = 'blueforce' AND queue_id = 'OF-2026-022'");
    }
}
