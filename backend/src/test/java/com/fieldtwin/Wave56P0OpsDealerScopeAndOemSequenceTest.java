package com.fieldtwin;

import com.fieldtwin.domain.entity.OemFactoryPortalEntity;
import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import com.fieldtwin.repository.OemFactoryPortalRepository;
import com.fieldtwin.repository.TelematicsAssetRepository;
import com.fieldtwin.repository.WarrantyClaimRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.time.Instant;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave56P0OpsDealerScopeAndOemSequenceTest {

    private static final String SCOPE_ASSET = "W56-DLR002-ASSET";
    private static final String SCOPE_CLAIM = "W56-CLAIM-DLR002";
    private static final String OEM_PORTAL_KEY = "W56-OEM-PORTAL";
    private static final String REBATE_INVOICE = "W56-INV-DUP-001";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private TelematicsAssetRepository assetRepository;

    @Autowired
    private WarrantyClaimRepository claimRepository;

    @Autowired
    private OemFactoryPortalRepository portalRepository;

    @AfterEach
    void cleanupWave56Artifacts() {
        jdbcTemplate.update("DELETE FROM platform_support_elevations WHERE support_ticket_code LIKE 'W56-TICKET-%'");
        jdbcTemplate.update("DELETE FROM ops_elevation_sessions WHERE session_id LIKE 'W56-TICKET-%'");
        jdbcTemplate.update("DELETE FROM sales_transactions WHERE invoice_no = ?", REBATE_INVOICE);
        jdbcTemplate.update("DELETE FROM warranty_claims WHERE claim_no = ?", SCOPE_CLAIM);
        jdbcTemplate.update("DELETE FROM fixed_assets WHERE serial_no = ?", SCOPE_ASSET);
        jdbcTemplate.update("DELETE FROM oem_factory_portal_state WHERE portal_key = ?", OEM_PORTAL_KEY);
    }

    @Test
    void opsRequiresReadElevationForBusinessGetAndValidatesAccessMode() throws Exception {
        String tenant = "wave56_ops";

        mockMvc.perform(get("/api/v1/telemetry/assets")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("OPS_READ_ELEVATION_REQUIRED")));

        mockMvc.perform(get("/api/v1/health")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/ops/elevations/request")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":\"W56-TICKET-RO\",\"mode\":\"READ_ONLY\",\"ttlMinutes\":15}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/telemetry/assets")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/ops/elevations/W56-TICKET-RO/write-probe")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "ops"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.errorCode", is("READ_ONLY_SESSION_WRITE_DENIED")));

        mockMvc.perform(post("/api/v1/ops/elevations/request")
                        .header("X-Tenant-Id", tenant)
                        .header("X-Persona-Id", "ops")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"sessionId\":\"W56-TICKET-BAD\",\"accessMode\":\"WRITE_ALL\",\"ttlMinutes\":15}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode", is("INVALID_ACCESS_MODE")));
    }

    @Test
    void dealerHeaderScopesTelemetryAndClaimsToDlr002() throws Exception {
        seedDlr002AssetAndClaim();

        mockMvc.perform(get("/api/v1/telemetry/assets")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .header("X-Dealer-Code", "DLR-002"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rlsScopedDealer", is("DLR-002")))
                .andExpect(jsonPath("$.assets[*].serialNo", hasItem(SCOPE_ASSET)))
                .andExpect(jsonPath("$.assets[*].serialNo", not(hasItem("BF-G100-2024-88412"))));

        mockMvc.perform(get("/api/v1/warranty/claims")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p5")
                        .header("X-Dealer-Code", "DLR-002"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.claims[*].claimNo", hasItem(SCOPE_CLAIM)))
                .andExpect(jsonPath("$.claims[*].claimNo", not(hasItem("WC-2026-0891"))));
    }

    @Test
    void oemPoMustAdvanceOneStageAtATime() throws Exception {
        seedOemPortal();

        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-W56-0001/stage")
                        .header("X-Tenant-Id", "wave56_oem")
                        .header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"READY_TO_SHIP\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("INVALID_PO_STAGE_TRANSITION")));

        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-W56-0001/stage")
                        .header("X-Tenant-Id", "wave56_oem")
                        .header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"IN_PRODUCTION\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("IN_PRODUCTION")));

        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-W56-0001/stage")
                        .header("X-Tenant-Id", "wave56_oem")
                        .header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"PRE_SHIP_QC_PASSED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("PRE_SHIP_QC_PASSED")));

        mockMvc.perform(post("/api/v1/oem-factory/purchase-orders/PO-W56-0001/stage")
                        .header("X-Tenant-Id", "wave56_oem")
                        .header("X-Persona-Id", "p11")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"stage\":\"READY_TO_SHIP\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.poStage", is("READY_TO_SHIP")));
    }

    @Test
    void duplicateRebateInvoiceIsRejectedWithConflict() throws Exception {
        String body = """
                {
                  "invoiceNo": "W56-INV-DUP-001",
                  "track": "WHOLEGOODS",
                  "descriptionZh": "Wave 56 重复发票测试",
                  "descriptionEn": "Wave 56 duplicate invoice test",
                  "amountCad": 1.00,
                  "houseAccountCarveout": true
                }
                """;

        mockMvc.perform(post("/api/v1/rebates/ledger")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/rebates/ledger")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("DUPLICATE_INVOICE_NO")));
    }

    private void seedDlr002AssetAndClaim() {
        TelematicsAssetEntity asset = new TelematicsAssetEntity();
        asset.setSerialNo(SCOPE_ASSET);
        asset.setTenantId("blueforce");
        asset.setModelName("Wave 56 DLR-002 Generator");
        asset.setCategory("GENERATOR");
        asset.setDealerCode("DLR-002");
        asset.setSiteCode("SITE-W56");
        asset.setSiteNameZh("Wave 56 测试工地");
        asset.setSiteNameEn("Wave 56 Test Site");
        asset.setRegionProvince("CA-AB");
        asset.setGpsLat(52.2);
        asset.setGpsLng(-113.8);
        asset.setEngineHours(100.0);
        asset.setBatteryVoltage(12.6);
        asset.setOilPressurePsi(45.0);
        asset.setCoolantTempC(82.0);
        asset.setTelemetryStatus("ONLINE");
        assetRepository.save(asset);

        WarrantyClaimEntity claim = new WarrantyClaimEntity();
        claim.setClaimNo(SCOPE_CLAIM);
        claim.setTenantId("blueforce");
        claim.setSerialNo(SCOPE_ASSET);
        claim.setModelName(asset.getModelName());
        claim.setDealerCode("DLR-002");
        claim.setDealerName("Wave 56 Dealer Two");
        claim.setStatus("PENDING_REVIEW");
        claim.setFailureCode("W56-TEST");
        claim.setSummaryZh("Wave 56 动态经销商作用域理赔");
        claim.setSummaryEn("Wave 56 dynamic dealer scope claim");
        claim.setClaimedAmountCad(new BigDecimal("100.00"));
        claim.setPartsCostCad(new BigDecimal("40.00"));
        claim.setLaborCostCad(new BigDecimal("60.00"));
        claim.setRiskScore(10);
        claim.setPhotoRedacted(true);
        claim.setUpdatedAt(Instant.now());
        claimRepository.save(claim);
    }

    private void seedOemPortal() {
        OemFactoryPortalEntity portal = new OemFactoryPortalEntity();
        portal.setPortalKey(OEM_PORTAL_KEY);
        portal.setTenantId("wave56_oem");
        portal.setProxyClaimNo("W56-PROXY-CLAIM");
        portal.setProxyClaimStatus("PENDING_OEM_REVIEW");
        portal.setProxyClaimNote("Wave 56 OEM sequence test");
        portal.setPurchaseOrderNo("PO-W56-0001");
        portal.setPoStage("PO_RECEIVED");
        portal.setUpdatedAt(Instant.now());
        portalRepository.save(portal);
    }
}
