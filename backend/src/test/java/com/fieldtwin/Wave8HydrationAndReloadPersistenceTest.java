package com.fieldtwin;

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
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_EACH_TEST_METHOD)
class Wave8HydrationAndReloadPersistenceTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    private static final String TENANT = "blueforce";

    @Test
    void workspaceStateHydratesLatestPersistedWritesForReload() throws Exception {
        // Baseline snapshot before any business mutations (tenant user sees only its own tenant)
        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tenants", hasSize(1)))
                .andExpect(jsonPath("$.tenants[0].tenantCode", is("blueforce")))
                .andExpect(jsonPath("$.tenants[0].status", is("ACTIVE")))
                .andExpect(jsonPath("$.tenants[0].businessMode", is("MASTER_DISTRIBUTOR")))
                .andExpect(jsonPath("$.tenants[0].preset", is("full_enterprise")))
                .andExpect(jsonPath("$.trade.rfqConverted", is(false)))
                .andExpect(jsonPath("$.trade.customsCleared", is(false)))
                .andExpect(jsonPath("$.trade.intakeCompleted", is(false)))
                .andExpect(jsonPath("$.trade.milestoneStep", is(2)))
                .andExpect(jsonPath("$.oemFactory.poStage", is("PO_RECEIVED")))
                .andExpect(jsonPath("$.oemFactory.proxyClaimDecision", is("PENDING_OEM_REVIEW")))
                .andExpect(jsonPath("$.channel.dlr001Status", is("DRAFT")))
                .andExpect(jsonPath("$.channel.cureAction", is("NONE")))
                .andExpect(jsonPath("$.channel.wcbHold", is(false)))
                .andExpect(jsonPath("$.channel.forceMajeureActive", is(false)))
                .andExpect(jsonPath("$.channel.fy27Status", is("PENDING_DEALER_REVIEW")))
                .andExpect(jsonPath("$.finance.settlementCount", is(3)))
                .andExpect(jsonPath("$.finance.hasBatchNetting", is(false)))
                .andExpect(jsonPath("$.finance.hasFxSettlement", is(false)))
                .andExpect(jsonPath("$.finance.hasReversal", is(false)))
                .andExpect(jsonPath("$.finance.outboxPendingCount", is(2)))
                .andExpect(jsonPath("$.engineering.bomInboxStatus", is("PENDING_REVIEW")))
                .andExpect(jsonPath("$.warranty.batchApproved", is(false)))
                .andExpect(jsonPath("$.warranty.proxySubmitted", is(false)))
                .andExpect(jsonPath("$.warranty.wc0891Status", is("PENDING_REVIEW")))
                .andExpect(jsonPath("$.warranty.complianceHoldStatus", is("MONITORING")))
                .andExpect(jsonPath("$.telemetry.bfG100Status", is("ALARM")))
                .andExpect(jsonPath("$.subrogation.arbStatus", is("DEADLOCK_PENDING")))
                .andExpect(jsonPath("$.identity.guestLoginStatus", is("ACTIVE")))
                .andExpect(jsonPath("$.rma.dockStatus", is("DOCK_SCAN_PENDING")))
                .andExpect(jsonPath("$.rma.labVerdict", is("PENDING")))
                .andExpect(jsonPath("$.parts.varianceCount", is(1)))
                .andExpect(jsonPath("$.parts.hasReplenishmentPo", is(false)))
                .andExpect(jsonPath("$.parts.aogDispatched", is(false)))
                .andExpect(jsonPath("$.parts.coreRefundQueued", is(false)))
                .andExpect(jsonPath("$.parts.disputeSubmitted", is(false)))
                .andExpect(jsonPath("$.mobile.pendingQueueCount", greaterThanOrEqualTo(0)))
                .andExpect(jsonPath("$.mobile.queueItems", hasSize(2)))
                .andExpect(jsonPath("$.mobile.fieldEventTypes", hasSize(5)))
                .andExpect(jsonPath("$.mobile.euPdiSigned", is(true)));

        // Non-OPS persona can only enumerate its own tenant via GET /api/v1/tenants
        mockMvc.perform(get("/api/v1/tenants")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].code", is("blueforce")));

        // Cross-tenant module mutation is rejected by tenant ownership guard
        mockMvc.perform(patch("/api/v1/tenants/dealer_operator/modules")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"tradeUpstream\":false}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("TENANT_SCOPE_VIOLATION")));

        // 1) Trade mutations
        mockMvc.perform(post("/api/v1/trade/rfq/convert")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/trade/orders/milestone")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"step\":3}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/trade/shipments/clear-customs")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/trade/shipments/intake")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk());

        // 2) OEM Factory mutations
        for (String stage : java.util.List.of("IN_PRODUCTION", "PRE_SHIP_QC_PASSED", "READY_TO_SHIP")) {
            mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-2026-BF-0088/stage")
                            .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p11")
                            .contentType(MediaType.APPLICATION_JSON).content("{\"stage\":\"" + stage + "\"}"))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(post("/api/v1/oem-factory/claims/UP-WC-2026-0891/decision")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"REQUEST_MORE_EVIDENCE\"}"))
                .andExpect(status().isOk());

        // 3) Channel mutations
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/verify-provenance")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p2"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/activate")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p2"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/cure")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"START_CURE\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/cure")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"BUY_UP\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/wcb-hold")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"hold\":true}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2026-DLR001/force-majeure")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p2")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"FM-2026-AB-COLD\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/channel/agreements/AGR-CA-2027-PH01/countersign")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"DEALER_COUNTERSIGNED\"}"))
                .andExpect(status().isOk());

        // 4) Finance mutations
        mockMvc.perform(post("/api/v1/settlements/batch-netting")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p3"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/settlements/fx-settlement")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p3"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/settlements/CM-2026-4418/reverse")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/finance/outbox/OUTBOX-CM-2026-8839/redrive")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p3"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/finance/outbox/reconcile-all")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p3"))
                .andExpect(status().isOk());

        // 5) Engineering BOM inbox approval
        mockMvc.perform(post("/api/v1/products/bom-inbox/BOM-CAND-LH750K-001/decide")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p4")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"decision\":\"APPROVED\"}"))
                .andExpect(status().isOk());

        // 6) Warranty mutations (batch approve, proxy submit, compliance hold -> clear)
        mockMvc.perform(post("/api/v1/warranty/claims/batch-auto-approve")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p1"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/warranty/claims/WC-2026-0891/proxy-submit")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"photoRedacted\":true}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/warranty/claims/compliance-hold")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"auditCaseNo\":\"AUDIT-2026-0419\",\"hold\":true}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/warranty/claims/compliance-hold")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p10")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"auditCaseNo\":\"AUDIT-2026-0419\",\"hold\":false}"))
                .andExpect(status().isOk());

        // 7) Telemetry resale termination
        mockMvc.perform(post("/api/v1/telemetry/assets/BF-G100-2024-88412/resale-transfer")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p7")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"buyerName\":\"Northern Basin Rentals\"}"))
                .andExpect(status().isOk());

        // 8) Subrogation arbitration finalize
        mockMvc.perform(post("/api/v1/subrogation/cases/ARB-2026-0419/arbitrate")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p8")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"action\":\"FINALIZE\"}"))
                .andExpect(status().isOk());

        // 9) Identity guest merge
        mockMvc.perform(post("/api/v1/identity/logins/UL-EU-GUEST-01/merge")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p9")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"supersededByUserLoginId\":\"UL-EU-CORP-01\"}"))
                .andExpect(status().isOk());

        // 10) RMA dock + lab
        mockMvc.perform(post("/api/v1/rma/inspections/RMA-2026-0318/dock")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"dockStatus\":\"SN_MISMATCH_BLOCKED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/rma/inspections/RMA-2026-0318/lab")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"labVerdict\":\"VERIFIED_DEFECTIVE\"}"))
                .andExpect(status().isOk());

        // 11) Parts variance + replenishment + AOG/core/dispute
        mockMvc.perform(post("/api/v1/inventory/variances")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"countPlanNo\":\"PI-2026-Q4-PH01\",\"systemQty\":6,\"countedQty\":5}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/parts/replenishment")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/parts/backorders/TRF-2026-0814/aog")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p12"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/parts/backorders/TRF-2026-0814/core-refund")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p12"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/parts/backorders/TRF-2026-0814/dispute")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p12")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"note\":\"RMA proof attached\"}"))
                .andExpect(status().isOk());

        // 12) Resolve both conflicted mobile drafts, then sync-all + EU PDI field event
        mockMvc.perform(post("/api/v1/mobile/queue/OF-2026-018/resolve-409")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p6"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/mobile/queue/OF-2026-021/rebase-412")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p6"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/mobile/queue/sync-all")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "p6"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/mobile/field-events")
                        .header("X-Tenant-Id", TENANT).header("X-Persona-Id", "eu")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"eventType\":\"EU_PDI_SIGNOFF\",\"assetSerial\":\"BF-G100-2024-88412\",\"actorRole\":\"eu\",\"payloadJson\":\"{}\"}"))
                .andExpect(status().isOk());

        // Hydrated snapshot must match every persisted write
        mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.trade.rfqConverted", is(true)))
                .andExpect(jsonPath("$.trade.customsCleared", is(true)))
                .andExpect(jsonPath("$.trade.intakeCompleted", is(true)))
                .andExpect(jsonPath("$.trade.milestoneStep", is(3)))
                .andExpect(jsonPath("$.oemFactory.poStage", is("READY_TO_SHIP")))
                .andExpect(jsonPath("$.oemFactory.proxyClaimDecision", is("REQUEST_MORE_EVIDENCE")))
                .andExpect(jsonPath("$.channel.dlr001Status", is("BUY_UP_SETTLED")))
                .andExpect(jsonPath("$.channel.cureAction", is("BUY_UP")))
                .andExpect(jsonPath("$.channel.wcbHold", is(true)))
                .andExpect(jsonPath("$.channel.forceMajeureActive", is(true)))
                .andExpect(jsonPath("$.channel.fy27Status", is("DEALER_COUNTERSIGNED")))
                .andExpect(jsonPath("$.finance.settlementCount", is(7)))
                .andExpect(jsonPath("$.finance.hasBatchNetting", is(true)))
                .andExpect(jsonPath("$.finance.hasFxSettlement", is(true)))
                .andExpect(jsonPath("$.finance.hasReversal", is(true)))
                .andExpect(jsonPath("$.finance.outboxPendingCount", is(0)))
                .andExpect(jsonPath("$.engineering.bomInboxStatus", is("APPROVED")))
                .andExpect(jsonPath("$.warranty.batchApproved", is(true)))
                .andExpect(jsonPath("$.warranty.proxySubmitted", is(true)))
                .andExpect(jsonPath("$.warranty.wc0891Status", is("CLEARED")))
                .andExpect(jsonPath("$.warranty.complianceHoldStatus", is("CLEARED")))
                .andExpect(jsonPath("$.telemetry.bfG100Status", is("TERMINATED_ON_RESALE")))
                .andExpect(jsonPath("$.subrogation.arbStatus", is("ARBITRATION_FINAL_LOCKED")))
                .andExpect(jsonPath("$.identity.guestLoginStatus", is("MERGED")))
                .andExpect(jsonPath("$.rma.dockStatus", is("SN_MISMATCH_BLOCKED")))
                .andExpect(jsonPath("$.rma.labVerdict", is("VERIFIED_DEFECTIVE")))
                .andExpect(jsonPath("$.parts.varianceCount", is(2)))
                .andExpect(jsonPath("$.parts.hasReplenishmentPo", is(true)))
                .andExpect(jsonPath("$.parts.aogDispatched", is(true)))
                .andExpect(jsonPath("$.parts.coreRefundQueued", is(true)))
                .andExpect(jsonPath("$.parts.disputeSubmitted", is(true)))
                .andExpect(jsonPath("$.mobile.pendingQueueCount", is(0)))
                .andExpect(jsonPath("$.mobile.queueItems[0].syncStatus", is("SUBMITTED")))
                .andExpect(jsonPath("$.mobile.fieldEventTypes", hasSize(8)))
                .andExpect(jsonPath("$.mobile.euPdiSigned", is(true)));

        // Direct DB confirmation of persisted state used by the snapshot
        assertEquals("BUY_UP_SETTLED", jdbcTemplate.queryForObject(
                "SELECT status FROM channel_agreements WHERE agreement_no = 'AGR-CA-2026-DLR001'", String.class));
        assertEquals("TERMINATED_ON_RESALE", jdbcTemplate.queryForObject(
                "SELECT telemetry_status FROM fixed_assets WHERE serial_no = 'BF-G100-2024-88412'", String.class));
        assertEquals(2, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM inventory_variances WHERE count_plan_no = 'PI-2026-Q4-PH01'", Integer.class));
        assertTrue(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM settlement_documents WHERE doc_no IN ('BAT-2026-12-0041','FX-2026-1201','REV-CM-2026-4418')",
                Integer.class) == 3);
    }

    @Test
    void workspaceStateContainsNoMonetaryFieldsForNoPricingPersonas() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/workspace/state")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tenants[0].tenantCode", is("blueforce")))
                .andExpect(jsonPath("$.finance.settlementCount", greaterThanOrEqualTo(3)))
                .andExpect(jsonPath("$.mobile.pendingQueueCount", greaterThanOrEqualTo(0)))
                .andReturn();
        String body = result.getResponse().getContentAsString().toLowerCase();
        assertFalse(body.contains("amount"));
        assertFalse(body.contains("price"));
        assertFalse(body.contains("cost"));
        assertFalse(body.contains("$"));
    }

    @Test
    void mediaUploadByteSizeAndSizeBytesEnforce50MibAndTwinAsset20MibCaps() throws Exception {
        // byteSize > 50 MiB -> 413
        mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resourceScope\":\"CATALOG_SHARED\",\"resourceName\":\"oversize.glb\",\"byteSize\":71722598}"))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.errorCode", is("PAYLOAD_TOO_LARGE")));

        // sizeBytes alias > 50 MiB -> 413
        mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p5")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resourceScope\":\"CATALOG_SHARED\",\"resourceName\":\"oversize2.glb\",\"sizeBytes\":71722598}"))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.errorCode", is("PAYLOAD_TOO_LARGE")));

        // TWIN_ASSET > 20 MiB -> 413
        mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resourceScope\":\"TWIN_ASSET\",\"resourceName\":\"twin-big.glb\",\"sizeBytes\":25000000}"))
                .andExpect(status().isPayloadTooLarge())
                .andExpect(jsonPath("$.errorCode", is("PAYLOAD_TOO_LARGE")));

        // At/under the cap still succeeds with 201
        mockMvc.perform(post("/api/v1/media/resources")
                        .header("X-Tenant-Id", TENANT)
                        .header("X-Persona-Id", "p4")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"resourceScope\":\"CATALOG_SHARED\",\"resourceName\":\"twin-ok.glb\",\"sizeBytes\":52428800}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.byteSize", is(52428800)));
    }
}
