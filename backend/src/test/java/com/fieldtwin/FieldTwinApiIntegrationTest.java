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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
                "SELECT COUNT(*) FROM flyway_schema_history WHERE success = true AND version IN ('1', '2', '3', '4', '5', '6', '7')",
                Integer.class);
        assertEquals(7, appliedMigrations);

        Integer sanitizedViewCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM v_oem_telemetry_sanitized WHERE dealer_code = 'MASKED_BY_DISTRIBUTOR'",
                Integer.class);
        assertTrue(sanitizedViewCount != null && sanitizedViewCount >= 4);
    }

    @Test
    void tenantOnboardingConflict409AndSuspendedWriteLock423() throws Exception {
        // Duplicate tenant code must return 409 TENANT_CODE_CONFLICT
        mockMvc.perform(post("/api/v1/tenants")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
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
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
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
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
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
                        .content("{\"stage\": \"IN_PRODUCTION\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("IN_PRODUCTION")));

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

    @Test
    void wave2ChannelProvenanceGate409AndFinanceOutboxRedrive() throws Exception {
        // Activating agreement before provenance verification must fail with 409 PROVENANCE_REQUIRED
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/activate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p2"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("PROVENANCE_REQUIRED")));

        // Verify provenance -> activate succeeds
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/verify-provenance")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.provenanceVerified", is(true)));

        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/activate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ACTIVE")));

        // Finance Outbox redrive & AR rebate offset
        mockMvc.perform(post("/api/v1/finance/outbox/OUTBOX-CM-2026-8839/redrive")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("RECONCILED")))
                .andExpect(jsonPath("$.retryCount", is(6)));

        mockMvc.perform(post("/api/v1/finance/credit-hold/offset")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"offsetCad\": 18500.00}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.remainingOverdueArCad", is(29700.0)));
    }

    @Test
    void wave2Pdi422GuardSubcontractorAndSubrogationArbitration() throws Exception {
        // Incomplete PDI checklist returns 422 PDI_CHECKLIST_INCOMPLETE
        mockMvc.perform(post("/api/v1/pdi/inspections/PDI-2026-UTV-0318/submit")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"checklistCompleted\": false}"))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errorCode", is("PDI_CHECKLIST_INCOMPLETE")));

        // Completed PDI activates warranty clock
        mockMvc.perform(post("/api/v1/pdi/inspections/PDI-2026-UTV-0318/submit")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"checklistCompleted\": true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("WARRANTY_ACTIVATED")));

        // Subcontractor dispatch -> revoke
        mockMvc.perform(post("/api/v1/subcontractors/SUB-ASGN-2026-09/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ASSIGNED_SCOPED")));

        mockMvc.perform(post("/api/v1/subcontractors/SUB-ASGN-2026-09/revoke")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("REVOKED")));

        // P8 Subrogation arbitration escalate -> finalize
        mockMvc.perform(post("/api/v1/subrogation/cases/ARB-2026-0419/arbitrate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p8")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"action\": \"FINALIZE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ARBITRATION_FINAL_LOCKED")));
    }

    @Test
    void wave2RmaNoPricingPartsAogAndEndUserAgencyIsolation403() throws Exception {
        // P11 RMA Dock + Lab strictly NO PRICING
        mockMvc.perform(post("/api/v1/rma/inspections/RMA-2026-0318/dock")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dockStatus\": \"SN_MISMATCH_BLOCKED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dockStatus", is("SN_MISMATCH_BLOCKED")));

        mockMvc.perform(get("/api/v1/rma/inspections")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricingRedacted", is(true)));

        // P12 Parts AOG + Core Refund + Debit Memo Dispute
        mockMvc.perform(post("/api/v1/parts/backorders/TRF-2026-0814/aog")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.aogStatus", is("DISPATCHED_AOG")));

        mockMvc.perform(post("/api/v1/parts/backorders/TRF-2026-0814/dispute")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\": \"Proof SHP-2026-0087\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.disputeStatus", is("DISPUTED")));

        // EU House Account blocked in Master Distributor mode -> 403 AGENCY_ISOLATION_DENIED
        mockMvc.perform(post("/api/v1/end-user/tickets/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scenarioType\": \"HOUSE_ACCOUNT\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("AGENCY_ISOLATION_DENIED")));
    }

    @Test
    void wave2OpsElevationGuardsAndMobileOfflineSyncQueue() throws Exception {
        // >30m elevation rejected -> 400 ELEVATION_MAX_30M_VIOLATION
        mockMvc.perform(post("/api/v1/ops/elevations/request")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"ttlMinutes\": 45}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode", is("ELEVATION_MAX_30M_VIOLATION")));

        // Read-only session write probe -> 403 READ_ONLY_SESSION_WRITE_DENIED
        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/write-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("READ_ONLY_SESSION_WRITE_DENIED")));

        // One-time revoke succeeds then second revoke returns 409 REVOCATION_ALREADY_USED
        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/revoke")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("REVOKED")));

        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/revoke")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("REVOCATION_ALREADY_USED")));

        // Mobile offline queue resolve-409 + rebase-412 and sync-all -> 0 pending, NO PRICING
        mockMvc.perform(post("/api/v1/mobile/queue/OF-2026-018/resolve-409")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.syncStatus", is("DRAFT_RESOLVED")));

        mockMvc.perform(post("/api/v1/mobile/queue/OF-2026-021/rebase-412")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.syncStatus", is("REBASED_SYNCED")))
                .andExpect(jsonPath("$.clientVersion", is(5)));

        mockMvc.perform(post("/api/v1/mobile/queue/sync-all")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricingRedacted", is(true)))
                .andExpect(jsonPath("$.pendingCount", is(0)));
    }

    @Test
    void wave3WarrantyRuleEngineAdjudicationClockSrtExceptionAndAuditLog() throws Exception {
        // 1. P10 four-eyes emergency exception + SRT cap + GPS telemetry bypassing OCR gate
        mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "claimNumber": "WC-2026-W3-01",
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "monthsElapsed": 14,
                                  "hoursLogged": 1120,
                                  "stockWaitMonths": 5,
                                  "meterSource": "GPS_TELEMETRY",
                                  "hasMaintenanceLog": true,
                                  "attachedEvidenceTypes": ["MAINTENANCE_LOG", "WORK_ORDER_PDF", "HOUR_METER_PHOTO"],
                                  "lines": [
                                    {"lineCode": "P-01", "lineType": "PART", "claimedQty": 1, "claimedUnitRate": 420.0},
                                    {"lineCode": "L-01", "lineType": "LABOR", "claimedQty": 3.0, "claimedUnitRate": 140.0, "srtStandardHours": 2.0}
                                  ],
                                  "exceptionRequest": {
                                    "reasonCode": "EX_EMERGENCY_NO_PREAUTH",
                                    "requestedOverageHours": 2.0,
                                    "requestedDeltaAmount": 300.0
                                  }
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verdict", is("PENDING_SECOND_APPROVAL")))
                .andExpect(jsonPath("$.approvalTierRequired", is("FOUR_EYES_P10")))
                .andExpect(jsonPath("$.dualClockPassed", is(true)))
                .andExpect(jsonPath("$.baseApprovedAmount", is(670.0)))
                .andExpect(jsonPath("$.overrideDeltaAmount", is(300.0)))
                .andExpect(jsonPath("$.totalApprovedAmount", is(970.0)));

        // 2. WHOLE_UNIT claim rejected & p6 receives NO PRICING
        mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "claimNumber": "WC-2026-W3-02",
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "monthsElapsed": 8,
                                  "hoursLogged": 300,
                                  "lines": [
                                    {"lineCode": "U-01", "lineType": "PART", "catalogMatchStatus": "WHOLE_UNIT", "claimedQty": 1, "claimedUnitRate": 32000.0}
                                  ]
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verdict", is("AUTO_REJECTED")))
                .andExpect(jsonPath("$.pricingRedacted", is(true)))
                .andExpect(jsonPath("$.totalApprovedAmount").doesNotExist());

        // 3. Append-only rule_evaluation_logs persisted both evaluations
        mockMvc.perform(get("/api/v1/rule-engine/logs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));
    }

    @Test
    void wave3RebateRuleEngineDualTrackUnitsShortfallAndSpringBreakup() throws Exception {
        // Wholegoods $1.55M with only 18 units (<20 min_units for T3) stays in T2_REGIONAL with nextTierUnitsDelta=2
        // Spring Breakup [25,15,25,35] through Q2: expected=40% of 1.8M = $720k; actual=$740k -> ON_TRACK
        mockMvc.perform(post("/api/v1/rule-engine/rebates/evaluate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "programs": [
                                    {"programCode": "WHOLEGOODS_FY26", "qualifyingAmount": 1550000, "qualifyingUnits": 18},
                                    {"programCode": "PARTS_FY26", "qualifyingAmount": 180000}
                                  ],
                                  "seasonalQuota": {
                                    "throughQuarter": 2,
                                    "quarterlyActuals": [460000, 280000]
                                  }
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.programs[0].activeTierCode", is("T2_REGIONAL")))
                .andExpect(jsonPath("$.programs[0].nextTierUnitsDelta", is(2)))
                .andExpect(jsonPath("$.programs[1].activeTierCode", is("P2_STOCK")))
                .andExpect(jsonPath("$.seasonalQuota.verdict", is("ON_TRACK")));

        // Linear [25,25,25,25] through Q2: expected=$900k; actual=$680k (75.56% < 80%) -> AT_RISK
        mockMvc.perform(post("/api/v1/rule-engine/rebates/evaluate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "programs": [],
                                  "seasonalQuota": {
                                    "throughQuarter": 2,
                                    "quarterlyActuals": [400000, 280000],
                                    "weightOverridePct": [25, 25, 25, 25]
                                  }
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.seasonalQuota.verdict", is("AT_RISK")));
    }

    @Test
    void wave3AppendOnlySettlementLedgerGuard409AndReversal() throws Exception {
        // p6 blocked from commercial settlement ledger -> 403 NO_PRICING_LEDGER_DENIED
        mockMvc.perform(get("/api/v1/settlements")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("NO_PRICING_LEDGER_DENIED")));

        // p1 sees seeded append-only documents
        mockMvc.perform(get("/api/v1/settlements")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.appendOnly", is(true)))
                .andExpect(jsonPath("$.documents", hasSize(3)));

        // PUT and DELETE on posted settlement document return 409 LEDGER_APPEND_ONLY_VIOLATION
        mockMvc.perform(put("/api/v1/settlements/CM-2026-4418")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("LEDGER_APPEND_ONLY_VIOLATION")));

        mockMvc.perform(delete("/api/v1/settlements/CM-2026-4418")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("LEDGER_APPEND_ONLY_VIOLATION")));

        // Append-only reversal creates negated counter-entry REV-CM-2026-4418
        mockMvc.perform(post("/api/v1/settlements/CM-2026-4418/reverse")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.docNo", is("REV-CM-2026-4418")))
                .andExpect(jsonPath("$.amountCad", is(-630.0)));
    }

    @Test
    void wave4ProductsTwinManifestEtag304EcnCutoverAndNoPricing() throws Exception {
        // P4 gets products with NO PRICING
        mockMvc.perform(get("/api/v1/products")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricingRedacted", is(true)))
                .andExpect(jsonPath("$.products[0].standardUnitCostCad").doesNotExist());

        // 3D Twin manifest returns ETag, and matching If-None-Match returns 304 Not Modified
        var mvcResult = mockMvc.perform(get("/api/v1/products/G100-T4F/twin-manifest")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maturityLevel", is("L3")))
                .andExpect(jsonPath("$.activeBom", hasSize(2)))
                .andReturn();
        String etag = mvcResult.getResponse().getHeader("ETag");
        assertTrue(etag != null && !etag.isBlank());

        mockMvc.perform(get("/api/v1/products/G100-T4F/twin-manifest")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4")
                        .header("If-None-Match", etag))
                .andExpect(status().isNotModified());

        // ECN temporal BOM cutover supersedes old assoc and adds R2
        mockMvc.perform(post("/api/v1/products/G100-T4F/ecn-cutover")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"oldChildProductCode\":\"ST-4420-12V\",\"newChildProductCode\":\"ST-4420-12V-R2\",\"ecnCode\":\"ECN-2026-019\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ecnCode", is("ECN-2026-019")));
    }

    @Test
    void wave4FsbLotAcknowledgeAndInventoryTransferAtpGuard() throws Exception {
        mockMvc.perform(post("/api/v1/lots/LOT-2026-ST44-B09/acknowledge")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p7"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ackStatus", is("ACKNOWLEDGED_SCHEDULED")));

        // Insufficient ATP on mobile van (atp=0) -> 409 INSUFFICIENT_ATP
        mockMvc.perform(post("/api/v1/inventory/transfers")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"invItemId\":\"INV-VAN04-ST44\",\"toFacilityCode\":\"FAC-AB-REDDEER-14\",\"quantity\":1}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("INSUFFICIENT_ATP")));

        // Valid transfer from Red Deer warehouse to Van 04 succeeds
        mockMvc.perform(post("/api/v1/inventory/transfers")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"invItemId\":\"INV-DLR001-ST44\",\"toFacilityCode\":\"FAC-AB-VAN-04\",\"quantity\":2}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("IXF_COMPLETE")));
    }

    @Test
    void wave4PgByteaMedia50MibCap413Idempotency409AndServerSideExifRedaction() throws Exception {
        // Exceeding 20 MiB CLAIM_SCOPED cap -> 413 PAYLOAD_TOO_LARGE
        mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resourceScope\":\"CLAIM_SCOPED\",\"resourceName\":\"oversized.jpg\",\"declaredByteSize\":25000000}"))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.errorCode", is("PAYLOAD_TOO_LARGE")));

        // Valid upload with clientSubmissionId succeeds (201), duplicate returns 409
        mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resourceScope\":\"CLAIM_SCOPED\",\"resourceName\":\"meter.jpg\",\"clientSubmissionId\":\"sub-uuid-001\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resourceName", is("meter.jpg")));

        mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resourceScope\":\"CLAIM_SCOPED\",\"resourceName\":\"meter.jpg\",\"clientSubmissionId\":\"sub-uuid-001\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("DUPLICATE_CLIENT_SUBMISSION")));

        // Server-side EXIF stripping & blur redaction
        mockMvc.perform(post("/api/v1/media/resources/DR-PHOTO-0891/redact")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exifStripped", is(true)))
                .andExpect(jsonPath("$.status", is("EXIF_STRIPPED")));
    }

    @Test
    void wave5OptimisticLockingIfMatch412AndIdempotencyKey409() throws Exception {
        // Fetch initial row_version = 1
        mockMvc.perform(get("/api/v1/guardrails/claims/WC-2026-0891/version")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rowVersion", is(1)));

        // Stale If-Match "99" returns 412 STALE_ROW_VERSION_CONFLICT
        mockMvc.perform(patch("/api/v1/guardrails/claims/WC-2026-0891/note")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .header("If-Match", "\"99\"")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"stale update\"}"))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode", is("STALE_ROW_VERSION_CONFLICT")));

        // Matching If-Match "1" with Idempotency-Key succeeds and bumps rowVersion -> 2
        mockMvc.perform(patch("/api/v1/guardrails/claims/WC-2026-0891/note")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .header("If-Match", "\"1\"")
                        .header("Idempotency-Key", "idem-w5-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"valid update\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rowVersion", is(2)));

        // Replaying same Idempotency-Key returns 409 DUPLICATE_IDEMPOTENCY_KEY
        mockMvc.perform(patch("/api/v1/guardrails/claims/WC-2026-0891/note")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .header("If-Match", "\"2\"")
                        .header("Idempotency-Key", "idem-w5-001")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"note\":\"duplicate replay\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("DUPLICATE_IDEMPOTENCY_KEY")));
    }

    @Test
    void wave5FourEyesSelfApprovalBlock403AndIndependentP10Pass() throws Exception {
        mockMvc.perform(post("/api/v1/guardrails/four-eyes-check")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"submitterPersonaId\":\"p1\",\"approverPersonaId\":\"p1\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("FOUR_EYES_SELF_APPROVAL_DENIED")));

        mockMvc.perform(post("/api/v1/guardrails/four-eyes-check")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"submitterPersonaId\":\"p1\",\"approverPersonaId\":\"p10\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fourEyesPassed", is(true)));
    }

    @Test
    void wave5RlsIsolationRedTeamProbeZeroLeakedAndAuditPersisted() throws Exception {
        mockMvc.perform(post("/api/v1/guardrails/rls-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scopedDealer\":\"DLR-001\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rowsLeaked", is(0)))
                .andExpect(jsonPath("$.verdict", is("ISOLATION_VERIFIED")));

        mockMvc.perform(get("/api/v1/guardrails/audit-logs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void wave6IdentityFiveStateMergeAndTemporalPartyIdentifications() throws Exception {
        mockMvc.perform(get("/api/v1/identity/logins")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pricingRedacted", is(true)))
                .andExpect(jsonPath("$.logins", hasSize(4)));

        // Merge Guest QR login into Corporate login -> status MERGED
        mockMvc.perform(post("/api/v1/identity/logins/UL-EU-GUEST-01/merge")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"supersededByUserLoginId\":\"UL-EU-CORP-01\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("MERGED")))
                .andExpect(jsonPath("$.supersededByUserLoginId", is("UL-EU-CORP-01")));

        // Second merge rejected with 409 LOGIN_ALREADY_MERGED
        mockMvc.perform(post("/api/v1/identity/logins/UL-EU-GUEST-01/merge")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"supersededByUserLoginId\":\"UL-EU-CORP-01\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("LOGIN_ALREADY_MERGED")));

        mockMvc.perform(get("/api/v1/identity/party-identifications")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)));
    }

    @Test
    void wave6ControlPlanePlatformOpsIsolationInvariant() throws Exception {
        mockMvc.perform(get("/api/v1/auth/bindings?platformRole=PLATFORM_OPS")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.platformOpsTenantDbRows", is(0)));

        // Creating PLATFORM_OPS with non-null tenantId violates control-plane isolation -> 400
        mockMvc.perform(post("/api/v1/auth/bindings")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"externalSsoSub\":\"oidc|bad-ops\",\"platformRoleCode\":\"PLATFORM_OPS\",\"tenantId\":\"blueforce\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode", is("CONTROL_PLANE_ISOLATION_VIOLATION")));
    }

    @Test
    void wave6AgentReadOnlySandboxAuditAndErpOutboxReconcileWorker() throws Exception {
        // Draft creation allowed
        mockMvc.perform(post("/api/v1/agent/sandbox-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "agt")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actionCode\":\"DRAFT_CREATE\",\"targetResource\":\"WC-2026-0891\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.decision", is("ALLOWED_DRAFT")));

        // Cross double-blind read blocked with 403 AGENCY_ISOLATION_DENIED
        mockMvc.perform(post("/api/v1/agent/sandbox-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "agt")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actionCode\":\"CROSS_DOUBLE_BLIND_READ\",\"targetResource\":\"PO-2026-BF-0088\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("AGENCY_ISOLATION_DENIED")));

        // Direct mutation blocked with 403 AGENT_READ_ONLY_VIOLATION
        mockMvc.perform(post("/api/v1/agent/sandbox-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "agt")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"actionCode\":\"ACTIVATE_AGREEMENT\",\"targetResource\":\"AGR-CA-2026-DLR001\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("AGENT_READ_ONLY_VIOLATION")));

        // ERP Outbox reconcile worker sweeps all pending/DLQ events
        mockMvc.perform(post("/api/v1/finance/outbox/reconcile-all")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workerStatus", is("ALL_RECONCILED")));
    }

    @Test
    void wave31RuleEnginePersistToClaimAndQuota() throws Exception {
        mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "claimNumber": "WC-2026-0891",
                                  "monthsElapsed": 14,
                                  "hoursLogged": 1120,
                                  "stockWaitMonths": 1,
                                  "meterSource": "GPS_TELEMETRY",
                                  "hasMaintenanceLog": true,
                                  "attachedEvidenceTypes": ["MAINTENANCE_LOG", "WORK_ORDER_PDF"],
                                  "lines": [{"lineCode": "ST-4420-12V", "lineType": "PART", "claimedQty": 1, "claimedUnitRate": 420, "partCategory": "ELECTRICAL", "catalogMatchStatus": "CATALOG_MATCHED"}],
                                  "persistToClaim": true,
                                  "expectedVersion": 1
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verdict", is("AUTO_APPROVED")))
                .andExpect(jsonPath("$.persistRequested", is(true)))
                .andExpect(jsonPath("$.persistedToClaim", is(true)))
                .andExpect(jsonPath("$.persistedClaimStatus", is("APPROVED")));

        assertEquals("APPROVED", jdbcTemplate.queryForObject(
                "SELECT status FROM warranty_claims WHERE tenant_id = 'blueforce' AND claim_no = 'WC-2026-0891'", String.class));
        assertEquals(0, new java.math.BigDecimal("420.00").compareTo(jdbcTemplate.queryForObject(
                "SELECT approved_amount_cad FROM warranty_claims WHERE tenant_id = 'blueforce' AND claim_no = 'WC-2026-0891'",
                java.math.BigDecimal.class)));
        Integer claimStatusRows = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM cust_request_statuses WHERE tenant_id = 'blueforce' AND claim_id = 'WC-2026-0891' AND status_id = 'APPROVED'",
                Integer.class);
        assertTrue(claimStatusRows != null && claimStatusRows >= 1);

        java.math.BigDecimal beforeQuota = jdbcTemplate.queryForObject(
                "SELECT ytd_qualifying_amount FROM annual_quotas WHERE tenant_id = 'blueforce' AND status_id = 'ACTIVE' ORDER BY period_start DESC LIMIT 1",
                java.math.BigDecimal.class);
        Integer beforeUnits = jdbcTemplate.queryForObject(
                "SELECT ytd_qualifying_units FROM annual_quotas WHERE tenant_id = 'blueforce' AND status_id = 'ACTIVE' ORDER BY period_start DESC LIMIT 1",
                Integer.class);
        mockMvc.perform(post("/api/v1/rule-engine/rebates/evaluate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "programs": [{"programCode": "WHOLEGOODS_FY26", "qualifyingAmount": 1000, "qualifyingUnits": 1}],
                                  "persistToQuota": true,
                                  "idempotencyKey": "W32-REBATE-KEY-1"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.persistRequested", is(true)))
                .andExpect(jsonPath("$.persistedToQuota", is(true)))
                .andExpect(jsonPath("$.duplicateIdempotencyKey", is(false)));
        java.math.BigDecimal afterQuota = jdbcTemplate.queryForObject(
                "SELECT ytd_qualifying_amount FROM annual_quotas WHERE tenant_id = 'blueforce' AND status_id = 'ACTIVE' ORDER BY period_start DESC LIMIT 1",
                java.math.BigDecimal.class);
        Integer afterUnits = jdbcTemplate.queryForObject(
                "SELECT ytd_qualifying_units FROM annual_quotas WHERE tenant_id = 'blueforce' AND status_id = 'ACTIVE' ORDER BY period_start DESC LIMIT 1",
                Integer.class);
        assertEquals(0, beforeQuota.add(new java.math.BigDecimal("1000.00")).compareTo(afterQuota));
        assertEquals(beforeUnits + 1, afterUnits);

        mockMvc.perform(post("/api/v1/rule-engine/rebates/evaluate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "programs": [{"programCode": "WHOLEGOODS_FY26", "qualifyingAmount": 1000, "qualifyingUnits": 1}],
                                  "persistToQuota": true,
                                  "idempotencyKey": "W32-REBATE-KEY-1"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.persistedToQuota", is(false)))
                .andExpect(jsonPath("$.duplicateIdempotencyKey", is(true)));
        java.math.BigDecimal afterDuplicateQuota = jdbcTemplate.queryForObject(
                "SELECT ytd_qualifying_amount FROM annual_quotas WHERE tenant_id = 'blueforce' AND status_id = 'ACTIVE' ORDER BY period_start DESC LIMIT 1",
                java.math.BigDecimal.class);
        assertEquals(0, afterQuota.compareTo(afterDuplicateQuota));

        mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "claimNumber": "WC-2026-0891",
                                  "monthsElapsed": 14,
                                  "hoursLogged": 1120,
                                  "meterSource": "GPS_TELEMETRY",
                                  "hasMaintenanceLog": true,
                                  "attachedEvidenceTypes": ["MAINTENANCE_LOG", "WORK_ORDER_PDF"],
                                  "lines": [{"lineCode": "ST-4420-12V", "lineType": "PART", "claimedQty": 1, "claimedUnitRate": 420, "partCategory": "ELECTRICAL", "catalogMatchStatus": "CATALOG_MATCHED"}],
                                  "persistToClaim": true,
                                  "expectedVersion": 1
                                }
                                """))
                .andExpect(status().isPreconditionFailed())
                .andExpect(jsonPath("$.errorCode", is("STALE_ROW_VERSION_CONFLICT")));

        mockMvc.perform(post("/api/v1/rule-engine/warranty/adjudicate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "agreementNo": "AGR-CA-2026-DLR001",
                                  "claimNumber": "WC-2026-0891",
                                  "monthsElapsed": 14,
                                  "hoursLogged": 1120,
                                  "meterSource": "GPS_TELEMETRY",
                                  "hasMaintenanceLog": true,
                                  "attachedEvidenceTypes": ["MAINTENANCE_LOG", "WORK_ORDER_PDF"],
                                  "lines": [{"lineCode": "ST-4420-12V", "lineType": "PART", "claimedQty": 1, "claimedUnitRate": 420, "partCategory": "ELECTRICAL", "catalogMatchStatus": "CATALOG_MATCHED"}],
                                  "persistToClaim": true,
                                  "expectedVersion": 2
                                }
                                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));
    }

    @Test
    void wave33OpsRevocationIrreversibleAndIotRollbackProbeValidation() throws Exception {
        // --- OPS elevation lifecycle: expire / reactivate / one-time revocation irreversible ---
        mockMvc.perform(post("/api/v1/ops/elevations/request")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":\"TICKET-2026-0412\",\"ttlMinutes\":30,\"operatorCode\":\"ops_sre_01\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ACTIVE")));

        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/expire")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("EXPIRED")));

        java.sql.Timestamp expiresAfterExpire = jdbcTemplate.queryForObject(
                "SELECT expires_at FROM platform_support_elevations WHERE elevation_id = 'ELEV-TICKET-2026-0412'",
                java.sql.Timestamp.class);
        assertTrue(expiresAfterExpire != null
                && !expiresAfterExpire.toInstant().isAfter(java.time.Instant.now().plusSeconds(1)));

        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/write-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("ELEVATION_SESSION_EXPIRED")));

        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/reactivate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("ACTIVE")));
        java.sql.Timestamp expiresAfterReactivate = jdbcTemplate.queryForObject(
                "SELECT expires_at FROM platform_support_elevations WHERE elevation_id = 'ELEV-TICKET-2026-0412'",
                java.sql.Timestamp.class);
        assertTrue(expiresAfterReactivate != null
                && expiresAfterReactivate.toInstant().isAfter(java.time.Instant.now().plusSeconds(25 * 60)));

        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/revoke")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("REVOKED")));
        java.sql.Timestamp revokedAt = jdbcTemplate.queryForObject(
                "SELECT revoked_at FROM platform_support_elevations WHERE elevation_id = 'ELEV-TICKET-2026-0412'",
                java.sql.Timestamp.class);
        assertTrue(revokedAt != null);

        // Revocation is one-time and irreversible: reactivate / expire / request all rejected 409
        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/reactivate")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("REVOCATION_IRREVERSIBLE")));
        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/expire")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("REVOCATION_IRREVERSIBLE")));
        mockMvc.perform(post("/api/v1/ops/elevations/request")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":\"TICKET-2026-0412\",\"ttlMinutes\":30,\"operatorCode\":\"ops_sre_01\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("REVOCATION_IRREVERSIBLE")));
        mockMvc.perform(post("/api/v1/ops/elevations/TICKET-2026-0412/write-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("ELEVATION_SESSION_REVOKED")));
        java.sql.Timestamp revokedAtAfter = jdbcTemplate.queryForObject(
                "SELECT revoked_at FROM platform_support_elevations WHERE elevation_id = 'ELEV-TICKET-2026-0412'",
                java.sql.Timestamp.class);
        assertTrue(revokedAtAfter != null);

        // --- IoT rollback probe: persona guard, tenant-scoped asset validation, real readings ---
        mockMvc.perform(post("/api/v1/telemetry/anomalies/iot-rollback-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"submittedReading\":1210.0}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));

        mockMvc.perform(post("/api/v1/telemetry/anomalies/iot-rollback-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"NO-SUCH-ASSET\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode", is("ASSET_NOT_FOUND")));

        mockMvc.perform(post("/api/v1/telemetry/anomalies/iot-rollback-probe")
                        .header("X-Tenant-Id", "dealer_operator")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode", is("ASSET_NOT_FOUND")));

        mockMvc.perform(post("/api/v1/telemetry/anomalies/iot-rollback-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"submittedReading\":-5}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode", is("INVALID_READING")));

        Integer alarmsBefore = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM telematics_alarms WHERE tenant_id = 'blueforce' AND alarm_type = 'METER_ROLLBACK_BLOCKED'",
                Integer.class);

        mockMvc.perform(post("/api/v1/telemetry/anomalies/iot-rollback-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"submittedReading\":1210.0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verdict", is("METER_ROLLBACK_BLOCKED")))
                .andExpect(jsonPath("$.authoritativeSource", is("fixed_assets.engine_hours")))
                .andExpect(jsonPath("$.authoritativeReading", is(1842.4)))
                .andExpect(jsonPath("$.submittedReading", is(1210.0)))
                .andExpect(jsonPath("$.deltaHours", is(-632.4)))
                .andExpect(jsonPath("$.persisted", is(true)))
                .andExpect(jsonPath("$.workOrderNo").exists());

        Integer alarmsAfter = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM telematics_alarms WHERE tenant_id = 'blueforce' AND alarm_type = 'METER_ROLLBACK_BLOCKED' AND serial_no = 'BF-G100-2024-88412' AND work_order_no IS NOT NULL",
                Integer.class);
        assertTrue(alarmsBefore != null && alarmsAfter != null && alarmsAfter == alarmsBefore + 1);

        mockMvc.perform(post("/api/v1/telemetry/anomalies/iot-rollback-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"submittedReading\":1900.0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verdict", is("NO_ROLLBACK_DETECTED")))
                .andExpect(jsonPath("$.persisted", is(false)));

        Integer alarmsAfterNoRollback = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM telematics_alarms WHERE tenant_id = 'blueforce' AND alarm_type = 'METER_ROLLBACK_BLOCKED' AND serial_no = 'BF-G100-2024-88412' AND work_order_no IS NOT NULL",
                Integer.class);
        assertTrue(alarmsAfterNoRollback != null && alarmsAfterNoRollback == alarmsAfter);
    }

    @Test
    void wave34RealSettlementOffsetOemPortalScopingAndTelemetryDispatchSequences() throws Exception {
        // --- AR rebate offset derives balance from outbox, persists append-only settlement doc ---
        mockMvc.perform(post("/api/v1/finance/credit-hold/offset")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"offsetCad\": 18500.00}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.offsetDocNo", is("OFFSET-2026-1201")))
                .andExpect(jsonPath("$.initialOverdueArCad", is(48200.0)))
                .andExpect(jsonPath("$.remainingOverdueArCad", is(29700.0)));
        assertEquals(0, new java.math.BigDecimal("-18500.00").compareTo(jdbcTemplate.queryForObject(
                "SELECT amount_cad FROM settlement_documents WHERE doc_no = 'OFFSET-2026-1201' AND doc_type = 'REBATE_OFFSET'",
                java.math.BigDecimal.class)));

        mockMvc.perform(post("/api/v1/finance/credit-hold/offset")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"offsetCad\": 1000.00}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.offsetDocNo", is("OFFSET-2026-1202")))
                .andExpect(jsonPath("$.initialOverdueArCad", is(29700.0)))
                .andExpect(jsonPath("$.remainingOverdueArCad", is(28700.0)));

        mockMvc.perform(post("/api/v1/finance/credit-hold/offset")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"offsetCad\": 1000.00}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));

        // --- OEM factory portal binds path business keys and updates canonical upstream submission ---
        mockMvc.perform(post("/api/v1/oem-factory/claims/UP-WC-2026-0891/decision")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\": \"REQUEST_MORE_EVIDENCE\", \"note\": \"Need clearer DTC freeze frame\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.proxyClaimStatus", is("REQUEST_MORE_EVIDENCE")));
        assertEquals("REQUEST_MORE_EVIDENCE", jdbcTemplate.queryForObject(
                "SELECT upstream_status_id FROM upstream_warranty_submissions WHERE tenant_id = 'blueforce' AND upstream_claim_id = 'UP-WC-2026-0891'",
                String.class));
        mockMvc.perform(post("/api/v1/oem-factory/claims/UP-WC-OTHER/decision")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\": \"OEM_ACK_ACCEPTED\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode", is("PROXY_CLAIM_NOT_FOUND")));

        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\": \"IN_PRODUCTION\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("IN_PRODUCTION")));
        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\": \"PRE_SHIP_QC_PASSED\", \"qcCertificateNo\": \"QC-TEST-0088\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("PRE_SHIP_QC_PASSED")))
                .andExpect(jsonPath("$.qcCertificateNo", is("QC-TEST-0088")));
        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\": \"READY_TO_SHIP\", \"shippingMarkCode\": \"BF-CA-YVR-0088\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("READY_TO_SHIP")))
                .andExpect(jsonPath("$.qcCertificateNo", is("QC-TEST-0088")));
        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-OTHER/stage")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "oem_a")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\": \"IN_PRODUCTION\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode", is("PURCHASE_ORDER_NOT_FOUND")));

        // --- Telemetry dispatch sequences keep unique document numbers and avoid duplicate geofence alarms ---
        mockMvc.perform(post("/api/v1/telemetry/anomalies/iot-rollback-probe")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"submittedReading\":1610.0}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verdict", is("METER_ROLLBACK_BLOCKED")))
                .andExpect(jsonPath("$.authoritativeReading", is(1842.4)));

        mockMvc.perform(post("/api/v1/telemetry/alarms/geofence-dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workOrderNo", is("RECOVERY-2026-0418")));
        mockMvc.perform(post("/api/v1/telemetry/alarms/geofence-dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workOrderNo", is("RECOVERY-2026-0418")))
                .andExpect(jsonPath("$.alarmId", is("ALM-GEO-2026-0418")));
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM telematics_alarms WHERE tenant_id = 'blueforce' AND serial_no = 'BF-G100-2024-88412' AND alarm_type = 'GEOFENCE_BREACH'",
                Integer.class));

        mockMvc.perform(post("/api/v1/telemetry/claims/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"sourceMode\":\"GPS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.claimNo", is("WC-GPS-2026-0942")));
        mockMvc.perform(post("/api/v1/telemetry/claims/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"serialNo\":\"BF-G100-2024-88412\",\"sourceMode\":\"GPS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.claimNo", is("WC-GPS-2026-0943")));
        assertEquals("WC-GPS-2026-0943", jdbcTemplate.queryForObject(
                "SELECT dispatched_claim_no FROM fixed_assets WHERE tenant_id = 'blueforce' AND serial_no = 'BF-G100-2024-88412'",
                String.class));
    }

    @Test
    void wave35ComputedBatchNettingFxReplenishmentAndMintedAssets() throws Exception {
        // Batch netting derives net amount from live CREDIT_MEMO/DEBIT_MEMO rows
        mockMvc.perform(post("/api/v1/settlements/batch-netting")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.docNo", is("BAT-2026-12-0041")))
                .andExpect(jsonPath("$.amountCad", is(-67870.0)));
        assertEquals(0, new java.math.BigDecimal("-67870.00").compareTo(jdbcTemplate.queryForObject(
                "SELECT amount_cad FROM settlement_documents WHERE doc_no = 'BAT-2026-12-0041'", java.math.BigDecimal.class)));

        // FX settlement derives USD recovery, spot rate, and booked rate from real tables
        mockMvc.perform(post("/api/v1/settlements/fx-settlement")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.docNo", is("FX-2026-1201")))
                .andExpect(jsonPath("$.fxRateApplied", is(1.385)))
                .andExpect(jsonPath("$.amountCad", is(28.4)));

        // Replenishment lines are computed from inventory_items below min_stock_threshold
        mockMvc.perform(post("/api/v1/parts/replenishment")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.orderNo", is("PO-REPL-2026-0412")))
                .andExpect(jsonPath("$.estimatedValueCad", is(840.0)))
                .andExpect(jsonPath("$.lines", hasSize(1)))
                .andExpect(jsonPath("$.lines[0].partNo", is("ST-4420-12V")))
                .andExpect(jsonPath("$.lines[0].qty", is(2.0)));

        // Shipment intake mints real fixed_assets rows matching the reported serial range
        mockMvc.perform(post("/api/v1/trade/shipments/clear-customs")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/trade/shipments/intake")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"customsCleared\": true, \"quantity\": 4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mintedSnRange", is("BF-LT20-2026-9001..9004")));
        assertEquals(4, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM fixed_assets WHERE tenant_id = 'blueforce' AND serial_no LIKE 'BF-LT20-2026-900%'",
                Integer.class));

        // Home pulse dealer context is sourced from parties/party_roles
        mockMvc.perform(get("/api/v1/canonical/home-pulse")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.dealerContext.dealerCode", is("DLR-001")))
                .andExpect(jsonPath("$.dealerContext.dealerName", is("NorthWest Rentals Ltd.")));
    }

    @Test
    void wave36ReviewDecisionArReconciliationAndEuPdiFieldEvent() throws Exception {
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/review-decision")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\": \"REJECTED_NEEDS_EVIDENCE\", \"reason\": \"EMERGENCY_DISPATCH_LOG missing\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("REJECTED_NEEDS_EVIDENCE")));
        assertEquals("REJECTED_NEEDS_EVIDENCE", jdbcTemplate.queryForObject(
                "SELECT status FROM warranty_claims WHERE tenant_id = 'blueforce' AND claim_no = 'WC-2026-0891'", String.class));
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/review-decision")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"decision\": \"APPROVED\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));

        mockMvc.perform(post("/api/v1/settlements/CM-2026-4418/reconcile")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reconciled", is(true)))
                .andExpect(jsonPath("$.reconciliationDocNo", is("RECON-CM-2026-4418")));
        assertEquals("AR_RECONCILIATION", jdbcTemplate.queryForObject(
                "SELECT doc_type FROM settlement_documents WHERE doc_no = 'RECON-CM-2026-4418'", String.class));
        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.parts.reconciledMemos", is(true)));

        mockMvc.perform(post("/api/v1/mobile/field-events")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\": \"EU_PDI_SIGNOFF\", \"assetSerial\": \"BF-G100-2024-88412\", \"payloadJson\": {\"scenario\": \"IN_WARRANTY\"}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.eventType", is("EU_PDI_SIGNOFF")));
        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mobile.euPdiSigned", is(true)));
    }

    @Test
    void wave37FourEyesServerIdentityEvidenceExportAndStockCovenant() throws Exception {
        // four-eyes check rejects supplied approver not matching server context
        mockMvc.perform(post("/api/v1/guardrails/four-eyes-check")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"submitterPersonaId\":\"p1\",\"approverPersonaId\":\"p1\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("FOUR_EYES_APPROVER_MISMATCH")));

        // persisted override record check
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/override")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"WAVE37_TEST\",\"approvedAmountCad\":225}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/guardrails/four-eyes-check")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"submitterPersonaId\":\"p1\",\"approverPersonaId\":\"p10\",\"claimNo\":\"WC-2026-0891\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fourEyesPassed", is(true)));

        // subrogation evidence export persists a communication_events audit row
        mockMvc.perform(post("/api/v1/subrogation/cases/ARB-2026-0419/export-evidence")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p8"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("EXPORTED")));
        assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM communication_events WHERE tenant_id = 'blueforce' AND communication_event_type_id = 'EVIDENCE_EXPORT' AND related_entity_id = 'ARB-2026-0419'",
                Integer.class));

        // stock covenant persists into annual_quotas and hydrates workspace snapshot
        mockMvc.perform(post("/api/v1/parts/stock-covenant")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p3")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentStockCad\": 62400.00}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.covenantMet", is(false)))
                .andExpect(jsonPath("$.currentPartsStockCad", is(62400.0)));
        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p12"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.parts.currentPartsStockCad", is(62400.0)));
        mockMvc.perform(post("/api/v1/parts/stock-covenant")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p11"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("RBAC_PERSONA_DENIED")));

        // EU desktop dispatch + custody writes persist through workspace state
        mockMvc.perform(post("/api/v1/end-user/tickets/dispatch")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"scenarioType\":\"IN_WARRANTY\",\"serialNo\":\"BF-G100-2024-88412\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status", is("DISPATCHED")));
        mockMvc.perform(post("/api/v1/end-user/tickets/WO-2026-9914/custody")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"custodyStatus\":\"CUSTODY_TRANSFERRED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.custodyStatus", is("CUSTODY_TRANSFERRED")));
    }
}
