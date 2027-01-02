package com.fieldtwin;

import com.fieldtwin.domain.entity.MobileFieldEventEntity;
import com.fieldtwin.domain.entity.PdiInspectionEntity;
import com.fieldtwin.domain.entity.RmaInspectionEntity;
import com.fieldtwin.domain.entity.SubcontractorAssignmentEntity;
import com.fieldtwin.domain.entity.TradeStateEntity;
import com.fieldtwin.service.CanonicalDualWriteService;
import com.fieldtwin.service.CanonicalWorkflowWriteService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.is;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class Wave57P1MobileSyncAndCanonicalMultiTenantTest {

    private static final String SYNC_TENANT = "wave57_sync";
    private static final String CANONICAL_TENANT = "wave57_tenant";
    private static final List<String> CANONICAL_TENANT_TABLES = List.of(
            "time_entries",
            "work_effort_party_assignments",
            "party_fixed_asset_assignments",
            "party_relationships",
            "cust_request_statuses",
            "cust_request_parties",
            "physical_inventories",
            "return_statuses",
            "return_items",
            "return_headers",
            "shipment_statuses",
            "shipment_items",
            "shipment_receipts",
            "shipment_route_segments",
            "shipments",
            "work_effort_statuses",
            "work_efforts",
            "fixed_asset_maints",
            "asset_warranty_coverages",
            "good_identifications",
            "work_effort_good_standards",
            "product_category_members",
            "product_categories",
            "product_maints",
            "warranty_policy_templates",
            "product_facilities",
            "trade_order_links",
            "ocean_shipments",
            "order_payment_milestones",
            "trade_rfqs",
            "products",
            "fixed_assets",
            "facilities",
            "parties"
    );

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private CanonicalDualWriteService dualWriteService;

    @Autowired
    private CanonicalWorkflowWriteService workflowWriteService;

    @AfterEach
    void cleanupWave57Fixtures() {
        cleanupMobileTenant(SYNC_TENANT);
        cleanupCanonicalTenant(CANONICAL_TENANT);
        jdbcTemplate.update("DELETE FROM mobile_field_events WHERE tenant_id = 'blueforce' AND payload_json LIKE '%W57-METER-409%'");
        jdbcTemplate.update("DELETE FROM mobile_offline_queue WHERE queue_id LIKE 'W57-%'");
        jdbcTemplate.update("UPDATE fixed_assets SET engine_hours = 1842.4 WHERE serial_no = 'BF-G100-2024-88412'");
        cleanupBlueforceCanonicalFixtures();
    }

    @Test
    void resolve409AdoptsMonotonicMeterHoursAndPersistsAuditTruth() throws Exception {
        insertQueue("W57-METER-409", "blueforce", "PH-G100-2024-88412", "CONFLICT_409");
        insertQueue("W57-METER-409-LOW", "blueforce", "BF-G100-2024-88412", "CONFLICT_409");

        mockMvc.perform(post("/api/v1/mobile/queue/W57-METER-409/resolve-409")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "resolution": "ADOPT_NEW",
                                  "selectedMeterHours": 2148.5
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.syncStatus", is("DRAFT_RESOLVED")))
                .andExpect(jsonPath("$.selectedMeterHours", is(2148.5)))
                .andExpect(jsonPath("$.assetMeterUpdated", is(true)));

        BigDecimal adopted = jdbcTemplate.queryForObject(
                "SELECT engine_hours FROM fixed_assets WHERE tenant_id = 'blueforce' AND serial_no = 'BF-G100-2024-88412'",
                BigDecimal.class);
        assertEquals(0, new BigDecimal("2148.5").compareTo(adopted));
        String adoptedPayload = jdbcTemplate.queryForObject(
                "SELECT payload_json FROM mobile_field_events WHERE tenant_id = 'blueforce' AND payload_json LIKE '%W57-METER-409%' ORDER BY created_at DESC LIMIT 1",
                String.class);
        assertTrue(adoptedPayload.contains("\"selectedMeterHours\":2148.5"));
        assertTrue(adoptedPayload.contains("\"assetMeterUpdated\":true"));

        mockMvc.perform(post("/api/v1/mobile/queue/W57-METER-409-LOW/resolve-409")
                        .header("X-Tenant-Id", "blueforce")
                        .header("X-Persona-Id", "p6")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "resolution": "KEEP_LOCAL",
                                  "meterHours": 1500.0
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.selectedMeterHours", is(1500.0)))
                .andExpect(jsonPath("$.assetMeterUpdated", is(false)));

        BigDecimal protectedMeter = jdbcTemplate.queryForObject(
                "SELECT engine_hours FROM fixed_assets WHERE tenant_id = 'blueforce' AND serial_no = 'BF-G100-2024-88412'",
                BigDecimal.class);
        assertEquals(0, new BigDecimal("2148.5").compareTo(protectedMeter));
        String lowPayload = jdbcTemplate.queryForObject(
                "SELECT payload_json FROM mobile_field_events WHERE tenant_id = 'blueforce' AND payload_json LIKE '%W57-METER-409-LOW%' ORDER BY created_at DESC LIMIT 1",
                String.class);
        assertTrue(lowPayload.contains("\"selectedMeterHours\":1500.0"));
        assertTrue(lowPayload.contains("\"assetMeterUpdated\":false"));
    }

    @Test
    void syncAllReportsUnresolvedConflictsAndSkipsNonClaimDraftPrefixes() throws Exception {
        insertQueue("OF-W57-CONFLICT", SYNC_TENANT, "BF-G100-2024-88412", "CONFLICT_409");
        insertQueue("OF-W57-STALE", SYNC_TENANT, "BF-G100-2024-88412", "STALE_CONFLICT_412");
        insertQueue("EU-OFFLINE-W57", SYNC_TENANT, "BF-G100-2024-88412", "DRAFT");
        insertQueue("PM-W57-500H", SYNC_TENANT, "BF-G100-2024-88412", "DRAFT");
        insertQueue("PDI-W57-001", SYNC_TENANT, "BF-G100-2024-88412", "DRAFT");
        insertQueue("OF-W57-REPAIR", SYNC_TENANT, "BF-G100-2024-88412", "DRAFT");

        mockMvc.perform(post("/api/v1/mobile/queue/sync-all")
                        .header("X-Tenant-Id", SYNC_TENANT)
                        .header("X-Persona-Id", "p6"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.failedItems[?(@.queueId=='OF-W57-CONFLICT')].reason", hasItem("UNRESOLVED_CONFLICT_409")))
                .andExpect(jsonPath("$.failedItems[?(@.queueId=='OF-W57-STALE')].reason", hasItem("UNRESOLVED_STALE_CONFLICT_412")))
                .andExpect(jsonPath("$.createdClaimNos", hasItem("WC-MOB-OF-W57-REPAIR")));

        Integer repairClaims = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM warranty_claims WHERE tenant_id = ? AND claim_no = 'WC-MOB-OF-W57-REPAIR'",
                Integer.class, SYNC_TENANT);
        assertEquals(1, repairClaims);
        Integer nonClaimClaims = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM warranty_claims WHERE tenant_id = ? AND claim_no IN (?,?,?)",
                Integer.class, SYNC_TENANT,
                "WC-MOB-EU-OFFLINE-W57", "WC-MOB-PM-W57-500H", "WC-MOB-PDI-W57-001");
        assertEquals(0, nonClaimClaims);
        String conflictStatus = jdbcTemplate.queryForObject(
                "SELECT sync_status FROM mobile_offline_queue WHERE queue_id = 'OF-W57-CONFLICT'",
                String.class);
        assertEquals("CONFLICT_409", conflictStatus);
    }

    @Test
    void nonBlueforceCanonicalWritesResolveTenantScopedPartyProductAndFacility() {
        seedCanonicalTenantFixtures(CANONICAL_TENANT);

        TradeStateEntity tradeState = new TradeStateEntity();
        tradeState.setTradeKey("TRD-W57-TENANT");
        tradeState.setTenantId(CANONICAL_TENANT);
        tradeState.setDownstreamRfqNo("RFQ-W57-TENANT");
        tradeState.setUpstreamRfqNo("RFQ-W57-UPSTREAM");
        tradeState.setRfqConverted(true);
        tradeState.setUpstreamPoNo("PO-W57-TENANT");
        tradeState.setDownstreamSoNo("SO-W57-TENANT");
        tradeState.setPaymentMilestoneStep(1);
        tradeState.setFxCadPerUsd(new BigDecimal("1.3800"));
        tradeState.setOceanBlNo("BL-W57-TENANT");
        tradeState.setContainerNo("CNTR-W57-TENANT");
        tradeState.setCustomsStatus("CUSTOMS_HOLD");
        tradeState.setIntakeCompleted(false);
        tradeState.setUpdatedAt(Instant.now());
        dualWriteService.syncTradeState(CANONICAL_TENANT, tradeState);

        PdiInspectionEntity pdi = new PdiInspectionEntity();
        pdi.setPdiNo("W57-PDI-001");
        pdi.setTenantId(CANONICAL_TENANT);
        pdi.setSerialNo("PH-W57-001");
        pdi.setDealerCode("DLR-W57");
        pdi.setChecklistCompleted(true);
        pdi.setStatus("WARRANTY_ACTIVATED");
        pdi.setActivatedAt(Instant.now());
        pdi.setUpdatedAt(Instant.now());
        workflowWriteService.recordPdiSubmitted(pdi, "p5");

        RmaInspectionEntity rma = new RmaInspectionEntity();
        rma.setRmaNo("W57-RMA-001");
        rma.setTenantId(CANONICAL_TENANT);
        rma.setClaimNo("W57-CLAIM-001");
        rma.setSerialNo("PH-W57-001");
        rma.setDockStatus("DOCK_SCAN_PENDING");
        rma.setLabVerdict("INSPECTION_ON_HOLD");
        rma.setUpdatedAt(Instant.now());
        workflowWriteService.recordRmaDock(rma, "p11");

        SubcontractorAssignmentEntity sub = new SubcontractorAssignmentEntity();
        sub.setAssignmentId("W57-SUB-001");
        sub.setTenantId(CANONICAL_TENANT);
        sub.setWorkOrderNo("WO-W57-001");
        sub.setSerialNo("PH-W57-001");
        sub.setSubcontractorName("PARTY-W57-SUBCONTRACTOR");
        sub.setStatus("ON_SITE");
        sub.setUpdatedAt(Instant.now());
        workflowWriteService.recordSubcontractorStatus(sub, "p6");

        workflowWriteService.recordClaimStatus(
                CANONICAL_TENANT, "W57-CLAIM-001", "SUBMITTED", "p6",
                "WAVE57_TEST", "Canonical claim status test");

        MobileFieldEventEntity fieldEvent = new MobileFieldEventEntity();
        fieldEvent.setEventId("MFE-W57-001");
        fieldEvent.setTenantId(CANONICAL_TENANT);
        fieldEvent.setEventType("CLOCK_IN_OUT");
        fieldEvent.setAssetSerial("PH-W57-001");
        fieldEvent.setActorRole("p6");
        fieldEvent.setPayloadJson("{\"hours\":1.25}");
        fieldEvent.setCreatedAt(Instant.now());
        workflowWriteService.recordFieldEvent(fieldEvent);

        workflowWriteService.recordPhysicalInventory(
                CANONICAL_TENANT, "W57-COUNT-001", "INV-W57-001", "PARTY-W57-CHANNEL");

        assertEquals("PARTY-W57-CHANNEL", singleString(
                "SELECT from_party_id FROM trade_rfqs WHERE tenant_id = ? AND rfq_id = 'RFQ-W57-TENANT'",
                CANONICAL_TENANT));
        assertEquals("PARTY-W57-OEM", singleString(
                "SELECT to_party_id FROM trade_rfqs WHERE tenant_id = ? AND rfq_id = 'RFQ-W57-TENANT'",
                CANONICAL_TENANT));
        assertEquals("PROD-W57-GEN", singleString(
                "SELECT product_id FROM trade_rfqs WHERE tenant_id = ? AND rfq_id = 'RFQ-W57-TENANT'",
                CANONICAL_TENANT));
        assertEquals("PARTY-W57-CHANNEL", singleString(
                "SELECT servicing_party_id FROM work_efforts WHERE tenant_id = ? AND work_effort_id = 'WE-PDI-W57-PDI-001'",
                CANONICAL_TENANT));
        assertEquals("FAC-W57-MAIN", singleString(
                "SELECT facility_id FROM work_efforts WHERE tenant_id = ? AND work_effort_id = 'WE-PDI-W57-PDI-001'",
                CANONICAL_TENANT));
        assertEquals("PROD-W57-GEN", singleString(
                "SELECT product_id FROM good_identifications WHERE tenant_id = ? AND ident_id = 'GID-PH-W57-001'",
                CANONICAL_TENANT));
        assertEquals("PARTY-W57-CHANNEL", singleString(
                "SELECT from_party_id FROM return_headers WHERE tenant_id = ? AND return_number = 'W57-RMA-001'",
                CANONICAL_TENANT));
        assertEquals("FAC-W57-RMA", singleString(
                "SELECT destination_facility_id FROM return_headers WHERE tenant_id = ? AND return_number = 'W57-RMA-001'",
                CANONICAL_TENANT));
        assertEquals("PROD-W57-GEN", singleString(
                "SELECT product_id FROM return_items WHERE tenant_id = ? AND return_item_id = 'RIT-W57-RMA-001'",
                CANONICAL_TENANT));
        assertEquals("FAC-W57-MAIN", singleString(
                "SELECT origin_facility_id FROM shipments WHERE tenant_id = ? AND shipment_id = 'SHP-W57-RMA-001'",
                CANONICAL_TENANT));
        assertEquals("FAC-W57-RMA", singleString(
                "SELECT destination_facility_id FROM shipments WHERE tenant_id = ? AND shipment_id = 'SHP-W57-RMA-001'",
                CANONICAL_TENANT));
        assertEquals("PARTY-W57-CHANNEL", singleString(
                "SELECT party_id_from FROM party_relationships WHERE tenant_id = ? AND relationship_id = 'REL-SUB-W57-SUB-001'",
                CANONICAL_TENANT));
        assertEquals("PARTY-W57-CHANNEL", singleString(
                "SELECT party_id FROM cust_request_parties WHERE tenant_id = ? AND claim_id = 'W57-CLAIM-001' AND role_type_id = 'DEALER_SERVICE_MGR'",
                CANONICAL_TENANT));
        assertEquals("FAC-W57-MAIN", singleString(
                "SELECT facility_id FROM physical_inventories WHERE tenant_id = ? AND physical_inventory_id = 'W57-COUNT-001'",
                CANONICAL_TENANT));
        assertEquals("FAC-W57-MAIN", singleString(
                "SELECT facility_id FROM work_efforts WHERE tenant_id = ? AND work_effort_id = 'WE-PH-W57-001'",
                CANONICAL_TENANT));

        assertFalse(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM trade_rfqs WHERE tenant_id = ? AND from_party_id = 'PARTY-DLR-001'",
                Integer.class, CANONICAL_TENANT) > 0);
        assertFalse(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM work_efforts WHERE tenant_id = ? AND facility_id IN ('FAC-AB-REDDEER-14','FAC-OEM-RMA-EDM')",
                Integer.class, CANONICAL_TENANT) > 0);
    }

    @Test
    void blueforceCanonicalContractsRemainExact() {
        seedCanonicalTenantFixtures(CANONICAL_TENANT);

        TradeStateEntity tradeState = new TradeStateEntity();
        tradeState.setTradeKey("TRD-W57-BF");
        tradeState.setTenantId("blueforce");
        tradeState.setDownstreamRfqNo("RFQ-W57-BF");
        tradeState.setUpstreamRfqNo("RFQ-W57-BF-UPSTREAM");
        tradeState.setRfqConverted(false);
        tradeState.setUpstreamPoNo("PO-W57-BF");
        tradeState.setDownstreamSoNo("SO-W57-BF");
        tradeState.setPaymentMilestoneStep(0);
        tradeState.setFxCadPerUsd(new BigDecimal("1.3800"));
        tradeState.setOceanBlNo("BL-W57-BF");
        tradeState.setContainerNo("CNTR-W57-BF");
        tradeState.setCustomsStatus("CUSTOMS_HOLD");
        tradeState.setIntakeCompleted(false);
        tradeState.setUpdatedAt(Instant.now());
        dualWriteService.syncTradeState("blueforce", tradeState);

        PdiInspectionEntity pdi = new PdiInspectionEntity();
        pdi.setPdiNo("W57-BF-PDI");
        pdi.setTenantId("blueforce");
        pdi.setSerialNo("W57-BF-SERIAL");
        pdi.setDealerCode("DLR-001");
        pdi.setChecklistCompleted(true);
        pdi.setStatus("WARRANTY_ACTIVATED");
        pdi.setActivatedAt(Instant.now());
        pdi.setUpdatedAt(Instant.now());
        workflowWriteService.recordPdiSubmitted(pdi, "p5");

        RmaInspectionEntity rma = new RmaInspectionEntity();
        rma.setRmaNo("W57-BF-RMA");
        rma.setTenantId("blueforce");
        rma.setClaimNo("W57-BF-CLAIM");
        rma.setSerialNo("W57-BF-SERIAL");
        rma.setDockStatus("DOCK_SCAN_PENDING");
        rma.setLabVerdict("INSPECTION_ON_HOLD");
        rma.setUpdatedAt(Instant.now());
        workflowWriteService.recordRmaDock(rma, "p11");
        workflowWriteService.recordPhysicalInventory(
                "blueforce", "W57-BF-COUNT", "INV-W57-BF", "UL-P12-FINANCE");

        assertEquals("PARTY-DLR-001", singleString(
                "SELECT from_party_id FROM trade_rfqs WHERE tenant_id = 'blueforce' AND rfq_id = 'RFQ-W57-BF'"));
        assertEquals("PARTY-OEM-A", singleString(
                "SELECT to_party_id FROM trade_rfqs WHERE tenant_id = 'blueforce' AND rfq_id = 'RFQ-W57-BF'"));
        assertEquals("G100-T4F", singleString(
                "SELECT product_id FROM trade_rfqs WHERE tenant_id = 'blueforce' AND rfq_id = 'RFQ-W57-BF'"));
        assertEquals("PARTY-DLR-001", singleString(
                "SELECT servicing_party_id FROM work_efforts WHERE tenant_id = 'blueforce' AND work_effort_id = 'WE-PDI-W57-BF-PDI'"));
        assertEquals("FAC-AB-REDDEER-14", singleString(
                "SELECT facility_id FROM work_efforts WHERE tenant_id = 'blueforce' AND work_effort_id = 'WE-PDI-W57-BF-PDI'"));
        assertEquals("G100-T4F", singleString(
                "SELECT product_id FROM good_identifications WHERE tenant_id = 'blueforce' AND ident_id = 'GID-W57-BF-SERIAL'"));
        assertEquals("FAC-OEM-RMA-EDM", singleString(
                "SELECT destination_facility_id FROM return_headers WHERE tenant_id = 'blueforce' AND return_number = 'W57-BF-RMA'"));
        assertEquals("G100-T4F", singleString(
                "SELECT product_id FROM return_items WHERE tenant_id = 'blueforce' AND return_item_id = 'RIT-W57-BF-RMA'"));
        assertEquals("FAC-AB-REDDEER-14", singleString(
                "SELECT facility_id FROM physical_inventories WHERE tenant_id = 'blueforce' AND physical_inventory_id = 'W57-BF-COUNT'"));
    }

    private void insertQueue(String queueId, String tenantId, String serialNo, String syncStatus) {
        jdbcTemplate.update("""
                        INSERT INTO mobile_offline_queue (
                            queue_id, tenant_id, serial_no, part_no, sync_status,
                            client_version, server_version, updated_at
                        ) VALUES (?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
                        """,
                queueId, tenantId, serialNo, "ST-4420-12V", syncStatus, 2, 2);
    }

    private void seedCanonicalTenantFixtures(String tenantId) {
        Timestamp now = Timestamp.from(Instant.now());
        jdbcTemplate.update("""
                        INSERT INTO parties (
                            party_id, tenant_id, party_type_id, party_class, party_code,
                            display_name, legal_name, preferred_currency_uom, status_id,
                            created_at, updated_at
                        ) VALUES (?,?,?,?,?,?,?,?,?,?,?)
                        """,
                "PARTY-W57-CHANNEL", tenantId, "PARTY_GROUP", "CHANNEL_PARTNER", "DLR-W57",
                "Wave57 Channel Partner", "Wave57 Channel Partner", "CAD", "PARTY_ENABLED", now, now);
        jdbcTemplate.update("""
                        INSERT INTO parties (
                            party_id, tenant_id, party_type_id, party_class, party_code,
                            display_name, legal_name, preferred_currency_uom, status_id,
                            created_at, updated_at
                        ) VALUES (?,?,?,?,?,?,?,?,?,?,?)
                        """,
                "PARTY-W57-OEM", tenantId, "PARTY_GROUP", "OEM_SUPPLIER", "OEM-W57",
                "Wave57 OEM Supplier", "Wave57 OEM Supplier", "CAD", "PARTY_ENABLED", now, now);
        jdbcTemplate.update("""
                        INSERT INTO facilities (
                            facility_id, tenant_id, facility_code, facility_type_id, owner_party_id,
                            facility_name, status_id, created_at, updated_at
                        ) VALUES (?,?,?,?,?,?,?,?,?)
                        """,
                "FAC-W57-MAIN", tenantId, "HQ-W57", "WAREHOUSE", "PARTY-W57-CHANNEL",
                "Wave57 Main Warehouse", "ACTIVE", now, now);
        jdbcTemplate.update("""
                        INSERT INTO facilities (
                            facility_id, tenant_id, facility_code, facility_type_id, owner_party_id,
                            facility_name, status_id, created_at, updated_at
                        ) VALUES (?,?,?,?,?,?,?,?,?)
                        """,
                "FAC-W57-RMA", tenantId, "RMA-W57", "WAREHOUSE", "PARTY-W57-OEM",
                "Wave57 OEM RMA Facility", "ACTIVE", now, now);
        jdbcTemplate.update("""
                        INSERT INTO products (
                            product_code, tenant_id, product_name, product_type, maturity_level,
                            is_serialized, category_tag, warranty_obligor_code,
                            standard_unit_cost_cad, updated_at
                        ) VALUES (?,?,?,?,?,?,?,?,?,?)
                        """,
                "PROD-W57-GEN", tenantId, "Wave57 Generator 900", "GOOD", "L3",
                true, "GENERATOR", "PARTY-W57-OEM", new BigDecimal("10000.00"), now);
        jdbcTemplate.update("""
                        INSERT INTO fixed_assets (
                            serial_no, tenant_id, model_name, category, dealer_code, site_code,
                            site_name_zh, site_name_en, region_province, gps_lat, gps_lng,
                            engine_hours, battery_voltage, oil_pressure_psi, coolant_temp_c,
                            telemetry_status, geofence_breach
                        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                        """,
                "PH-W57-001", tenantId, "Wave57 Generator 900", "GENERATOR", "DLR-W57",
                "SITE-W57", "Wave57测试工地", "Wave57 Test Site", "AB",
                56.7, -111.3, 100.0, 24.0, 45.0, 82.0, "ONLINE", false);
    }

    private void cleanupMobileTenant(String tenantId) {
        jdbcTemplate.update("DELETE FROM cust_request_statuses WHERE tenant_id = ?", tenantId);
        jdbcTemplate.update("DELETE FROM cust_request_parties WHERE tenant_id = ?", tenantId);
        jdbcTemplate.update("DELETE FROM warranty_claims WHERE tenant_id = ?", tenantId);
        jdbcTemplate.update("DELETE FROM mobile_field_events WHERE tenant_id = ?", tenantId);
        jdbcTemplate.update("DELETE FROM mobile_offline_queue WHERE tenant_id = ?", tenantId);
    }

    private void cleanupCanonicalTenant(String tenantId) {
        for (String table : CANONICAL_TENANT_TABLES) {
            jdbcTemplate.update("DELETE FROM " + table + " WHERE tenant_id = ?", tenantId);
        }
    }

    private void cleanupBlueforceCanonicalFixtures() {
        jdbcTemplate.update("DELETE FROM trade_rfqs WHERE tenant_id = 'blueforce' AND rfq_id = 'RFQ-W57-BF'");
        jdbcTemplate.update("DELETE FROM work_effort_statuses WHERE tenant_id = 'blueforce' AND work_effort_id = 'WE-PDI-W57-BF-PDI'");
        jdbcTemplate.update("DELETE FROM work_efforts WHERE tenant_id = 'blueforce' AND work_effort_id = 'WE-PDI-W57-BF-PDI'");
        jdbcTemplate.update("DELETE FROM fixed_asset_maints WHERE tenant_id = 'blueforce' AND maint_id = 'MNT-PDI-W57-BF-PDI'");
        jdbcTemplate.update("DELETE FROM asset_warranty_coverages WHERE tenant_id = 'blueforce' AND coverage_id = 'AWC-W57-BF-SERIAL'");
        jdbcTemplate.update("DELETE FROM good_identifications WHERE tenant_id = 'blueforce' AND ident_id = 'GID-W57-BF-SERIAL'");
        jdbcTemplate.update("DELETE FROM work_effort_good_standards WHERE tenant_id = 'blueforce' AND work_effort_good_standard_id = 'WEGS-PDI-W57-BF-PDI'");
        jdbcTemplate.update("DELETE FROM return_statuses WHERE tenant_id = 'blueforce' AND return_id = 'RET-W57-BF-RMA'");
        jdbcTemplate.update("DELETE FROM return_items WHERE tenant_id = 'blueforce' AND return_id = 'RET-W57-BF-RMA'");
        jdbcTemplate.update("DELETE FROM return_headers WHERE tenant_id = 'blueforce' AND return_id = 'RET-W57-BF-RMA'");
        jdbcTemplate.update("DELETE FROM shipment_statuses WHERE tenant_id = 'blueforce' AND shipment_id = 'SHP-W57-BF-RMA'");
        jdbcTemplate.update("DELETE FROM shipment_items WHERE tenant_id = 'blueforce' AND shipment_id = 'SHP-W57-BF-RMA'");
        jdbcTemplate.update("DELETE FROM shipment_receipts WHERE tenant_id = 'blueforce' AND receipt_id = 'SRC-W57-BF-RMA'");
        jdbcTemplate.update("DELETE FROM shipment_route_segments WHERE tenant_id = 'blueforce' AND shipment_route_segment_id = 'SRS-W57-BF-RMA-1'");
        jdbcTemplate.update("DELETE FROM shipments WHERE tenant_id = 'blueforce' AND shipment_id = 'SHP-W57-BF-RMA'");
        jdbcTemplate.update("DELETE FROM physical_inventories WHERE tenant_id = 'blueforce' AND physical_inventory_id = 'W57-BF-COUNT'");
    }

    private String singleString(String sql, Object... args) {
        return jdbcTemplate.queryForObject(sql, String.class, args);
    }
}
