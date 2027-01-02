package com.fieldtwin;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class Wave10Canonical100TableParityTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void canonicalSchemaAuditVerifiesAll100PlannedTablesExistAndPopulated() throws Exception {
        mockMvc.perform(get("/api/v1/canonical/schema-audit")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalPlanned", is(100)))
                .andExpect(jsonPath("$.existingCount", is(100)))
                .andExpect(jsonPath("$.populatedCount", is(100)))
                .andExpect(jsonPath("$.tables", hasSize(100)));

        // Spot-check newly created canonical tables and live row counts
        for (String table : new String[]{"parties", "agreements", "annual_quotas", "fixed_asset_meters",
                "trade_rfqs", "telematics_snapshots", "identity_masking_policies", "platform_support_elevations"}) {
            Integer count = jdbcTemplate.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
            assertNotNull(count, "row count null for " + table);
            assertTrue(count >= 1, "expected seed row in canonical table " + table);
        }
    }

    @Test
    void homePulseAndCanonicalTableInspectionHydrateRealSeedData() throws Exception {
        mockMvc.perform(get("/api/v1/canonical/home-pulse")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dealerContext.tenantId", is("blueforce")))
                .andExpect(jsonPath("$.dealerContext.dealerCode", is("DLR-001")))
                .andExpect(jsonPath("$.dealerContext.agreementCode", is("AGR-CA-2026-PH01")))
                .andExpect(jsonPath("$.assets", hasSize(greaterThanOrEqualTo(4))))
                .andExpect(jsonPath("$.assets[0].serialNo", is("BF-G100-2024-88412")))
                .andExpect(jsonPath("$.actionQueue", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.rebateSummary.periodLabel", is("FY2026")))
                .andExpect(jsonPath("$.twinHotspots", hasSize(greaterThanOrEqualTo(1))))
                .andExpect(jsonPath("$.semanticLayers", hasSize(greaterThanOrEqualTo(10))));

        // NO PRICING personas receive no monetary fields in home-pulse
        mockMvc.perform(get("/api/v1/canonical/home-pulse")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dealerContext.annualQuotaCad").doesNotExist())
                .andExpect(jsonPath("$.rebateSummary.ytdQualifyingCad").doesNotExist())
                .andExpect(jsonPath("$.rebateSummary.pricingRedacted", is(true)));

        // Whitelisted canonical table inspection filters by X-Tenant-Id
        mockMvc.perform(get("/api/v1/canonical/tables/parties")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tableName", is("parties")))
                .andExpect(jsonPath("$.tenantId", is("blueforce")))
                .andExpect(jsonPath("$.rowCount", greaterThanOrEqualTo(1)));

        mockMvc.perform(get("/api/v1/canonical/tables/not_a_real_table")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode", is("NON_CANONICAL_TABLE")));
    }

    @Test
    void criticalBusinessWritesDualWriteCanonicalTables() throws Exception {
        // Trade -> trade_rfqs, trade_order_links, ocean_shipments, order_payment_milestones
        mockMvc.perform(post("/api/v1/trade/rfq/convert")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/trade/orders/milestone")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"step\":3}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/trade/shipments/clear-customs")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/trade/shipments/intake")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk());
        assertEquals("CONVERTED", jdbcTemplate.queryForObject(
                "SELECT status_id FROM trade_rfqs WHERE rfq_id = 'RFQ-CA-2026-019'", String.class));
        assertEquals(3, jdbcTemplate.queryForObject(
                "SELECT step_seq FROM order_payment_milestones WHERE milestone_id = 'OPM-2026-001'", Integer.class));
        assertEquals("CUSTOMS_CLEARED", jdbcTemplate.queryForObject(
                "SELECT customs_status_id FROM ocean_shipments WHERE ocean_shipment_id = 'OSHP-2026-001'", String.class));
        assertEquals(10, jdbcTemplate.queryForObject(
                "SELECT minted_asset_count FROM ocean_shipments WHERE ocean_shipment_id = 'OSHP-2026-001'", Integer.class));
        assertTrue(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM trade_order_links WHERE tenant_id = 'blueforce'", Integer.class) >= 1);

        // Telemetry -> telematics_snapshots
        mockMvc.perform(post("/api/v1/telemetry/alarms/geofence-dispatch")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"serialNo\":\"BF-G100-2024-88412\"}"))
                .andExpect(status().isOk());
        assertTrue(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM telematics_snapshots WHERE tenant_id = 'blueforce' AND online_status = 'GEOFENCE_BREACH'",
                Integer.class) >= 1);

        // Warranty -> claim_adjudication_overrides + upstream_warranty_submissions
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/override")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"TEST_OVERRIDE\",\"approvedAmountCad\":630.00}"))
                .andExpect(status().isOk());
        assertEquals("TEST_OVERRIDE", jdbcTemplate.queryForObject(
                "SELECT reason_code FROM claim_adjudication_overrides WHERE override_id = 'OVR-WC-2026-0891'", String.class));
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/proxy-submit")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"photoRedacted\":true}"))
                .andExpect(status().isOk());
        assertEquals("UPSTREAM_SUBMITTED", jdbcTemplate.queryForObject(
                "SELECT upstream_status_id FROM upstream_warranty_submissions WHERE submission_id = 'UP-WC-2026-0891'",
                String.class));

        // Tenant -> tenant_module_entitlements + identity_masking_policies
        mockMvc.perform(patch("/api/v1/tenants/blueforce/modules")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"tradeUpstream\":false}"))
                .andExpect(status().isOk());
        assertEquals(Boolean.FALSE, jdbcTemplate.queryForObject(
                "SELECT enabled FROM tenant_module_entitlements WHERE tenant_id = 'blueforce' AND module_code = 'tradeUpstream'",
                Boolean.class));
        mockMvc.perform(patch("/api/v1/tenants/blueforce/masking")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"maskGpsLocationToUpstream\":false}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode").value("DOUBLE_BLIND_REDLINE_IMMUTABLE"));
        assertEquals(Boolean.TRUE, jdbcTemplate.queryForObject(
                "SELECT mask_gps_location FROM identity_masking_policies WHERE tenant_id = 'blueforce'", Boolean.class));

        // OPS -> platform_support_elevations
        mockMvc.perform(post("/api/v1/ops/elevations/request")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":\"TICKET-2026-0412\",\"ttlMinutes\":30,\"operatorCode\":\"ops_sre_01\"}"))
                .andExpect(status().isOk());
        assertNotNull(jdbcTemplate.queryForObject(
                "SELECT granted_at FROM platform_support_elevations WHERE elevation_id = 'ELEV-TICKET-2026-0412'",
                java.sql.Timestamp.class));
        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/revoke")
                        .header("X-Tenant-Id", "blueforce").header("X-Persona-Id", "ops"))
                .andExpect(status().isOk());
        assertNotNull(jdbcTemplate.queryForObject(
                "SELECT revoked_at FROM platform_support_elevations WHERE elevation_id = 'ELEV-TICKET-2026-0412'",
                java.sql.Timestamp.class));
    }
}
