package com.fieldtwin;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class FieldTwinApiIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void healthEndpointReturnsUpAndSeededTenants() throws Exception {
        mockMvc.perform(get("/api/v1/health")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UP")))
                .andExpect(jsonPath("$.tenantCount", is(4)));

        Integer appliedMigrations = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = true AND version IN ('1', '2')",
                Integer.class);
        assertEquals(2, appliedMigrations);

        Integer sanitizedViewCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM v_oem_telemetry_sanitized WHERE dealer_code = 'MASKED_BY_DISTRIBUTOR'",
                Integer.class);
        assertTrue(sanitizedViewCount != null && sanitizedViewCount >= 4);
    }

    @Test
    void tenantOnboardingConflict409AndSuspendedWriteLock423() throws Exception {
        // Duplicate tenant code must return 409 TENANT_CODE_CONFLICT
        mockMvc.perform(post("/api/v1/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tenantCode": "blueforce",
                                  "brandNameZh": "重复租户测试",
                                  "businessMode": "DEALER_OPERATOR",
                                  "preset": "utv_dealer"
                                }
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("TENANT_CODE_CONFLICT")));

        // Valid new tenant creation succeeds (201)
        mockMvc.perform(post("/api/v1/tenants")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tenantCode": "boreal_rental",
                                  "brandNameZh": "北境工程机械租赁",
                                  "brandNameEn": "Boreal Equipment Rentals",
                                  "businessMode": "DEALER_OPERATOR",
                                  "preset": "utv_dealer"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code", is("boreal_rental")))
                .andExpect(jsonPath("$.status", is("ACTIVE")));

        // Suspend tenant -> mutating business endpoints must return HTTP 423 LOCKED
        mockMvc.perform(patch("/api/v1/tenants/blueforce/status")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"status": "SUSPENDED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("SUSPENDED")));

        mockMvc.perform(post("/api/v1/telemetry/alarms/geofence-dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"serialNo": "BF-G100-2024-88412"}
                                """))
                .andExpect(status().isLocked())
                .andExpect(jsonPath("$.errorCode", is("TENANT_SUSPENDED_LOCKED")));
    }

    @Test
    void telemetryEnforcesDealerRlsAndOemGpsMasking() throws Exception {
        // Dealer persona (p3) only sees DLR-001 assets (3 of 4)
        mockMvc.perform(get("/api/v1/telemetry/assets")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rlsScopedDealer", is("DLR-001")))
                .andExpect(jsonPath("$.assets", hasSize(3)));

        // Upstream OEM Factory (p11) sees GPS coordinates stripped (v_oem_telemetry_sanitized)
        mockMvc.perform(get("/api/v1/telemetry/assets")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.oemGpsMasked", is(true)))
                .andExpect(jsonPath("$.assets[0].gpsLat", nullValue()))
                .andExpect(jsonPath("$.assets[0].gpsLng", nullValue()))
                .andExpect(jsonPath("$.assets[0].dealerCode", is("MASKED_BY_DISTRIBUTOR")));

        // Geofence breach recovery dispatch persists workOrderNo
        mockMvc.perform(post("/api/v1/telemetry/alarms/geofence-dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"serialNo": "BF-G100-2024-88412"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workOrderNo", is("RECOVERY-2026-0418")));
    }

    @Test
    void warrantyEnforcesNoPricingDtoStrippingAnd422RedactionGuard() throws Exception {
        // Restricted persona p4 (Field Tech) receives NO monetary keys at all
        mockMvc.perform(get("/api/v1/warranty/claims")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricingRedacted", is(true)))
                .andExpect(jsonPath("$.claims[0].claimedAmountCad").doesNotExist())
                .andExpect(jsonPath("$.claims[0].partsCostCad").doesNotExist());

        // Distributor persona p1 sees monetary fields
        mockMvc.perform(get("/api/v1/warranty/claims")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricingRedacted", is(false)))
                .andExpect(jsonPath("$.claims[0].claimedAmountCad", is(2480.0)));

        // Unredacted proxy submit returns 422 REDACTION_REQUIRED
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/proxy-submit")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"photoRedacted": false}
                                """))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode", is("REDACTION_REQUIRED")));

        // Redacted proxy submit succeeds
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/proxy-submit")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"photoRedacted": true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("UPSTREAM_SUBMITTED")))
                .andExpect(jsonPath("$.upstreamProxyClaimNo", is("UP-WC-2026-0891")));
    }

    @Test
    void oemFactoryPortalPoStageAnd403DoubleBlindProbes() throws Exception {
        mockMvc.perform(get("/api/v1/oem-factory/probe/raw-exif")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("AGENCY_ISOLATION_DENIED")));

        mockMvc.perform(get("/api/v1/oem-factory/probe/downstream-so")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("TRADE_ISOLATION_DENIED")));

        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"stage": "PRE_SHIP_QC_PASSED"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("PRE_SHIP_QC_PASSED")))
                .andExpect(jsonPath("$.qcCertificateNo", is("QC-2026-OEM-0088")));
    }

    @Test
    void rebatesSummaryAndTradeCustomsHoldGuard() throws Exception {
        // Rebates summary for p1 includes calculated totals
        mockMvc.perform(get("/api/v1/rebates/summary")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeTier", is("T2_GOLD_4PCT")))
                .andExpect(jsonPath("$.ledger", hasSize(4)));

        // Trade overview for dealer p3 is double-blind isolated
        mockMvc.perform(get("/api/v1/trade/overview")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.doubleBlindIsolated", is(true)))
                .andExpect(jsonPath("$.upstreamPoNo").doesNotExist());

        // Shipment intake blocked while CUSTOMS_HOLD -> 412 CUSTOMS_HOLD_BLOCKED
        mockMvc.perform(post("/api/v1/trade/shipments/intake")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode", is("CUSTOMS_HOLD_BLOCKED")));

        // Clear customs then intake succeeds and mints serial numbers
        mockMvc.perform(post("/api/v1/trade/shipments/clear-customs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.customsStatus", is("CUSTOMS_CLEARED")));

        mockMvc.perform(post("/api/v1/trade/shipments/intake")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.intakeCompleted", is(true)))
                .andExpect(jsonPath("$.mintedSnRange", is("BF-LT20-2026-9001..9010")));
    }
}
