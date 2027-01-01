package com.fieldtwin.bootstrap;

import com.fieldtwin.domain.entity.OemFactoryPortalEntity;
import com.fieldtwin.domain.entity.RebateLedgerEntryEntity;
import com.fieldtwin.domain.entity.TelematicsAlarmEntity;
import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.domain.entity.TradeStateEntity;
import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import com.fieldtwin.repository.OemFactoryPortalRepository;
import com.fieldtwin.repository.RebateLedgerRepository;
import com.fieldtwin.repository.TelematicsAlarmRepository;
import com.fieldtwin.repository.TelematicsAssetRepository;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.repository.TradeStateRepository;
import com.fieldtwin.repository.WarrantyClaimRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Idempotently seeds canonical FieldTwin demo data into JPA/Hibernate tables on startup.
 * Strictly avoids any real third-party brand names.
 */
@Component
public class FieldTwinDataSeeder implements ApplicationRunner {

    private final TenantRepository tenantRepository;
    private final TelematicsAssetRepository assetRepository;
    private final TelematicsAlarmRepository alarmRepository;
    private final WarrantyClaimRepository claimRepository;
    private final RebateLedgerRepository rebateRepository;
    private final OemFactoryPortalRepository oemPortalRepository;
    private final TradeStateRepository tradeStateRepository;

    public FieldTwinDataSeeder(
            TenantRepository tenantRepository,
            TelematicsAssetRepository assetRepository,
            TelematicsAlarmRepository alarmRepository,
            WarrantyClaimRepository claimRepository,
            RebateLedgerRepository rebateRepository,
            OemFactoryPortalRepository oemPortalRepository,
            TradeStateRepository tradeStateRepository
    ) {
        this.tenantRepository = tenantRepository;
        this.assetRepository = assetRepository;
        this.alarmRepository = alarmRepository;
        this.claimRepository = claimRepository;
        this.rebateRepository = rebateRepository;
        this.oemPortalRepository = oemPortalRepository;
        this.tradeStateRepository = tradeStateRepository;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        seedTenants();
        seedTelemetryAssets();
        seedTelemetryAlarms();
        seedWarrantyClaims();
        seedRebateLedger();
        seedOemFactoryPortal();
        seedTradeState();
    }

    private void seedTenants() {
        if (tenantRepository.count() > 0) {
            return;
        }
        Instant now = Instant.now();

        TenantEntity blueforce = new TenantEntity();
        blueforce.setTenantId("blueforce");
        blueforce.setTenantCode("blueforce");
        blueforce.setBrandNameZh("蓝力重工加拿大（总代理）");
        blueforce.setBrandNameEn("BlueForce Equipment Canada (Master Distributor)");
        blueforce.setBusinessMode("MASTER_DISTRIBUTOR");
        blueforce.setStatus("ACTIVE");
        blueforce.setActivePreset("full_enterprise");
        blueforce.setErpConnectorName("NorthStar ERP / EDI Sync");
        blueforce.setDefaultCurrency("CAD");
        blueforce.setGpsTelemetry(true);
        blueforce.setRequiresGpsHours(true);
        blueforce.setPdiCommissioning(true);
        blueforce.setMobileOffline(true);
        blueforce.setParts3dTwin(true);
        blueforce.setRmaInspection(true);
        blueforce.setRebateQuota(true);
        blueforce.setOemSubrogation(true);
        blueforce.setErpIntegration(true);
        blueforce.setTradeUpstream(true);
        blueforce.setMaskDownstreamToUpstream(true);
        blueforce.setMaskUpstreamToDownstream(true);
        blueforce.setMaskGpsLocationToUpstream(true);
        blueforce.setRequirePhotoRedactionForUpstream(true);
        blueforce.setDisableHouseAccountCarveout(false);
        blueforce.setUpdatedAt(now);

        TenantEntity distB = new TenantEntity();
        distB.setTenantId("distributor_b");
        distB.setTenantCode("distributor_b");
        distB.setBrandNameZh("北境动力装备分销（轻量化）");
        distB.setBrandNameEn("NordicPower Equipment Distribution (Light MVP)");
        distB.setBusinessMode("MASTER_DISTRIBUTOR");
        distB.setStatus("ACTIVE");
        distB.setActivePreset("light_tower_mvp");
        distB.setErpConnectorName("CloudLedger CSV Bridge");
        distB.setDefaultCurrency("CAD");
        distB.setGpsTelemetry(true);
        distB.setRequiresGpsHours(false);
        distB.setPdiCommissioning(true);
        distB.setMobileOffline(true);
        distB.setParts3dTwin(true);
        distB.setRmaInspection(false);
        distB.setRebateQuota(false);
        distB.setOemSubrogation(false);
        distB.setErpIntegration(false);
        distB.setTradeUpstream(false);
        distB.setMaskDownstreamToUpstream(true);
        distB.setMaskUpstreamToDownstream(true);
        distB.setMaskGpsLocationToUpstream(true);
        distB.setRequirePhotoRedactionForUpstream(true);
        distB.setDisableHouseAccountCarveout(false);
        distB.setUpdatedAt(now);

        TenantEntity oemDirect = new TenantEntity();
        oemDirect.setTenantId("oem_direct");
        oemDirect.setTenantCode("oem_direct");
        oemDirect.setBrandNameZh("顶峰动力直营制造商");
        oemDirect.setBrandNameEn("ApexPower Direct OEM");
        oemDirect.setBusinessMode("DIRECT_OEM");
        oemDirect.setStatus("ACTIVE");
        oemDirect.setActivePreset("full_enterprise");
        oemDirect.setErpConnectorName("FactoryMES Direct API");
        oemDirect.setDefaultCurrency("USD");
        oemDirect.setGpsTelemetry(true);
        oemDirect.setRequiresGpsHours(true);
        oemDirect.setPdiCommissioning(true);
        oemDirect.setMobileOffline(true);
        oemDirect.setParts3dTwin(true);
        oemDirect.setRmaInspection(true);
        oemDirect.setRebateQuota(true);
        oemDirect.setOemSubrogation(false);
        oemDirect.setErpIntegration(true);
        oemDirect.setTradeUpstream(false);
        oemDirect.setMaskDownstreamToUpstream(false);
        oemDirect.setMaskUpstreamToDownstream(false);
        oemDirect.setMaskGpsLocationToUpstream(false);
        oemDirect.setRequirePhotoRedactionForUpstream(false);
        oemDirect.setDisableHouseAccountCarveout(false);
        oemDirect.setUpdatedAt(now);

        TenantEntity dealerOp = new TenantEntity();
        dealerOp.setTenantId("dealer_operator");
        dealerOp.setTenantCode("dealer_operator");
        dealerOp.setBrandNameZh("晴空工地机械租赁（单层经销商）");
        dealerOp.setBrandNameEn("ClearSite Machinery Rentals (Dealer Operator)");
        dealerOp.setBusinessMode("DEALER_OPERATOR");
        dealerOp.setStatus("ACTIVE");
        dealerOp.setActivePreset("utv_dealer");
        dealerOp.setErpConnectorName("Standalone Mode");
        dealerOp.setDefaultCurrency("CAD");
        dealerOp.setGpsTelemetry(false);
        dealerOp.setRequiresGpsHours(false);
        dealerOp.setPdiCommissioning(true);
        dealerOp.setMobileOffline(true);
        dealerOp.setParts3dTwin(false);
        dealerOp.setRmaInspection(false);
        dealerOp.setRebateQuota(false);
        dealerOp.setOemSubrogation(false);
        dealerOp.setErpIntegration(false);
        dealerOp.setTradeUpstream(false);
        dealerOp.setMaskDownstreamToUpstream(true);
        dealerOp.setMaskUpstreamToDownstream(true);
        dealerOp.setMaskGpsLocationToUpstream(true);
        dealerOp.setRequirePhotoRedactionForUpstream(true);
        dealerOp.setDisableHouseAccountCarveout(true);
        dealerOp.setUpdatedAt(now);

        tenantRepository.saveAll(List.of(blueforce, distB, oemDirect, dealerOp));
    }

    private void seedTelemetryAssets() {
        if (assetRepository.count() > 0) {
            return;
        }
        TelematicsAssetEntity a1 = new TelematicsAssetEntity();
        a1.setSerialNo("BF-G100-2024-88412");
        a1.setTenantId("blueforce");
        a1.setModelName("BlueForce G100 Tier-4F Generator");
        a1.setCategory("GENERATOR");
        a1.setDealerCode("DLR-001");
        a1.setSiteCode("SITE-014B");
        a1.setSiteNameZh("阿尔伯塔北部油砂 14B 区块");
        a1.setSiteNameEn("Northern Alberta Oil Sands Pad 14B");
        a1.setRegionProvince("AB");
        a1.setGpsLat(56.7267);
        a1.setGpsLng(-111.3790);
        a1.setEngineHours(1842.4);
        a1.setBatteryVoltage(23.8);
        a1.setOilPressurePsi(46.2);
        a1.setCoolantTempC(88.5);
        a1.setTelemetryStatus("ALARM");
        a1.setActiveDtcCode("DTC-P0615");
        a1.setActiveDtcDesc("Starter Relay Circuit Fault (Cold Cranking Drop)");
        a1.setGeofenceBreach(false);

        TelematicsAssetEntity a2 = new TelematicsAssetEntity();
        a2.setSerialNo("BF-LT20-2025-44109");
        a2.setTenantId("blueforce");
        a2.setModelName("BlueForce LT20 Pro LED Light Tower");
        a2.setCategory("LIGHT_TOWER");
        a2.setDealerCode("DLR-001");
        a2.setSiteCode("SITE-014B");
        a2.setSiteNameZh("阿尔伯塔北部油砂 14B 区块");
        a2.setSiteNameEn("Northern Alberta Oil Sands Pad 14B");
        a2.setRegionProvince("AB");
        a2.setGpsLat(56.7291);
        a2.setGpsLng(-111.3742);
        a2.setEngineHours(612.8);
        a2.setBatteryVoltage(13.9);
        a2.setOilPressurePsi(51.0);
        a2.setCoolantTempC(79.0);
        a2.setTelemetryStatus("ONLINE");
        a2.setGeofenceBreach(false);

        TelematicsAssetEntity a3 = new TelematicsAssetEntity();
        a3.setSerialNo("BF-UTV4-2025-33018");
        a3.setTenantId("blueforce");
        a3.setModelName("BlueForce UTV-800 Utility Vehicle");
        a3.setCategory("UTV");
        a3.setDealerCode("DLR-002");
        a3.setSiteCode("SITE-022N");
        a3.setSiteNameZh("萨斯喀彻温北部矿区 22N 营地");
        a3.setSiteNameEn("Northern Saskatchewan Mine Camp 22N");
        a3.setRegionProvince("SK");
        a3.setGpsLat(57.8124);
        a3.setGpsLng(-105.4910);
        a3.setEngineHours(1490.2);
        a3.setBatteryVoltage(12.2);
        a3.setOilPressurePsi(39.4);
        a3.setCoolantTempC(94.1);
        a3.setTelemetryStatus("ALARM");
        a3.setActiveDtcCode("DTC-P0087");
        a3.setActiveDtcDesc("Fuel Rail / System Pressure Too Low");
        a3.setGeofenceBreach(false);

        TelematicsAssetEntity a4 = new TelematicsAssetEntity();
        a4.setSerialNo("BF-TR24-2026-77001");
        a4.setTenantId("blueforce");
        a4.setModelName("BlueForce OTR-24R Heavy Tire Set");
        a4.setCategory("TIRE");
        a4.setDealerCode("DLR-001");
        a4.setSiteCode("SITE-022N");
        a4.setSiteNameZh("萨斯喀彻温北部矿区 22N 营地");
        a4.setSiteNameEn("Northern Saskatchewan Mine Camp 22N");
        a4.setRegionProvince("SK");
        a4.setGpsLat(57.8100);
        a4.setGpsLng(-105.4895);
        a4.setEngineHours(0.0);
        a4.setBatteryVoltage(0.0);
        a4.setOilPressurePsi(0.0);
        a4.setCoolantTempC(0.0);
        a4.setTelemetryStatus("OFFLINE");
        a4.setGeofenceBreach(false);

        assetRepository.saveAll(List.of(a1, a2, a3, a4));
    }

    private void seedTelemetryAlarms() {
        if (alarmRepository.count() > 0) {
            return;
        }
        TelematicsAlarmEntity alarm = new TelematicsAlarmEntity();
        alarm.setAlarmId("ALM-2026-0942");
        alarm.setTenantId("blueforce");
        alarm.setSerialNo("BF-G100-2024-88412");
        alarm.setAlarmType("DTC_FAULT");
        alarm.setSeverity("CRITICAL");
        alarm.setMessage("DTC-P0615 Starter Relay Circuit Fault detected at 1842.4h");
        alarm.setStatus("OPEN");
        alarm.setCreatedAt(Instant.now());
        alarmRepository.save(alarm);
    }

    private void seedWarrantyClaims() {
        if (claimRepository.count() > 0) {
            return;
        }
        Instant now = Instant.now();

        WarrantyClaimEntity c1 = new WarrantyClaimEntity();
        c1.setClaimNo("WC-2026-0891");
        c1.setTenantId("blueforce");
        c1.setSerialNo("BF-G100-2024-88412");
        c1.setModelName("BlueForce G100 Tier-4F Generator");
        c1.setDealerCode("DLR-001");
        c1.setDealerName("NorthWest Rentals Ltd.");
        c1.setStatus("PENDING_REVIEW");
        c1.setFailureCode("ALT-AVR-04");
        c1.setSummaryZh("励磁调压模块过热烧毁（含 GPS 1842h 与拆检证据）");
        c1.setSummaryEn("AVR Excitation Module Overheat Failure (GPS 1842h + Teardown Evidence)");
        c1.setClaimedAmountCad(new BigDecimal("2480.00"));
        c1.setPartsCostCad(new BigDecimal("1820.00"));
        c1.setLaborCostCad(new BigDecimal("660.00"));
        c1.setRiskScore(24);
        c1.setPhotoRedacted(false);
        c1.setUpdatedAt(now);

        WarrantyClaimEntity c2 = new WarrantyClaimEntity();
        c2.setClaimNo("WC-2026-0904");
        c2.setTenantId("blueforce");
        c2.setSerialNo("BF-LT20-2025-44109");
        c2.setModelName("BlueForce LT20 Pro LED Light Tower");
        c2.setDealerCode("DLR-001");
        c2.setDealerName("NorthWest Rentals Ltd.");
        c2.setStatus("AUTO_ELIGIBLE");
        c2.setFailureCode("LED-DRV-11");
        c2.setSummaryZh("左侧 LED 恒流驱动电源失效（低风险小额，符合自动批复）");
        c2.setSummaryEn("Left LED Constant-Current Driver Failure (Low Risk Auto-Approve Eligible)");
        c2.setClaimedAmountCad(new BigDecimal("420.00"));
        c2.setPartsCostCad(new BigDecimal("290.00"));
        c2.setLaborCostCad(new BigDecimal("130.00"));
        c2.setRiskScore(8);
        c2.setPhotoRedacted(true);
        c2.setUpdatedAt(now);

        WarrantyClaimEntity c3 = new WarrantyClaimEntity();
        c3.setClaimNo("WC-2026-0912");
        c3.setTenantId("blueforce");
        c3.setSerialNo("BF-UTV4-2025-33018");
        c3.setModelName("BlueForce UTV-800 Utility Vehicle");
        c3.setDealerCode("DLR-002");
        c3.setDealerName("Prairie Fleet Services");
        c3.setStatus("PENDING_RMA");
        c3.setFailureCode("FUEL-PUMP-07");
        c3.setSummaryZh("高压燃油泵总成失压，等待退件实验室拆检判定");
        c3.setSummaryEn("High-Pressure Fuel Pump Pressure Loss, Awaiting RMA Lab Inspection");
        c3.setClaimedAmountCad(new BigDecimal("1650.00"));
        c3.setPartsCostCad(new BigDecimal("1190.00"));
        c3.setLaborCostCad(new BigDecimal("460.00"));
        c3.setRiskScore(61);
        c3.setPhotoRedacted(true);
        c3.setUpdatedAt(now);

        claimRepository.saveAll(List.of(c1, c2, c3));
    }

    private void seedRebateLedger() {
        if (rebateRepository.count() > 0) {
            return;
        }
        RebateLedgerEntryEntity e1 = new RebateLedgerEntryEntity();
        e1.setInvoiceNo("INV-2026-1042");
        e1.setTenantId("blueforce");
        e1.setDealerCode("DLR-001");
        e1.setTrack("WHOLEGOODS_FY26");
        e1.setDescriptionZh("整机提货：12 台 LT20 Pro 照明车");
        e1.setDescriptionEn("Wholegoods Shipment: 12x LT20 Pro Light Towers");
        e1.setAmountCad(new BigDecimal("480000.00"));
        e1.setHouseAccountCarveout(false);
        e1.setPostingDate(LocalDate.of(2026, 1, 18));

        RebateLedgerEntryEntity e2 = new RebateLedgerEntryEntity();
        e2.setInvoiceNo("INV-2026-1198");
        e2.setTenantId("blueforce");
        e2.setDealerCode("DLR-001");
        e2.setTrack("WHOLEGOODS_FY26");
        e2.setDescriptionZh("整机提货：8 台 G100 静音发电机组");
        e2.setDescriptionEn("Wholegoods Shipment: 8x G100 Quiet Generators");
        e2.setAmountCad(new BigDecimal("640000.00"));
        e2.setHouseAccountCarveout(false);
        e2.setPostingDate(LocalDate.of(2026, 2, 14));

        RebateLedgerEntryEntity e3 = new RebateLedgerEntryEntity();
        e3.setInvoiceNo("INV-2026-1405");
        e3.setTenantId("blueforce");
        e3.setDealerCode("DLR-001");
        e3.setTrack("PARTS_FY26");
        e3.setDescriptionZh("配件常备库存补货（滤芯/皮带/传感器包）");
        e3.setDescriptionEn("Parts Stocking Replenishment (Filters/Belts/Sensors)");
        e3.setAmountCad(new BigDecimal("185000.00"));
        e3.setHouseAccountCarveout(false);
        e3.setPostingDate(LocalDate.of(2026, 3, 6));

        RebateLedgerEntryEntity e4 = new RebateLedgerEntryEntity();
        e4.setInvoiceNo("CR-2026-0087");
        e4.setTenantId("blueforce");
        e4.setDealerCode("DLR-001");
        e4.setTrack("WHOLEGOODS_FY26");
        e4.setDescriptionZh("直签大客户剥离冲减（House Account Carve-out）");
        e4.setDescriptionEn("Direct National Account Carve-out Deduction");
        e4.setAmountCad(new BigDecimal("-95000.00"));
        e4.setHouseAccountCarveout(true);
        e4.setPostingDate(LocalDate.of(2026, 3, 21));

        rebateRepository.saveAll(List.of(e1, e2, e3, e4));
    }

    private void seedOemFactoryPortal() {
        if (oemPortalRepository.count() > 0) {
            return;
        }
        OemFactoryPortalEntity portal = new OemFactoryPortalEntity();
        portal.setPortalKey("oem-portal-blueforce");
        portal.setTenantId("blueforce");
        portal.setProxyClaimNo("UP-WC-2026-0891");
        portal.setProxyClaimStatus("PENDING_OEM_REVIEW");
        portal.setProxyClaimNote("Sanitized engineering evidence attached (EXIF & dealer identity stripped).");
        portal.setPurchaseOrderNo("PO-2026-BF-0088");
        portal.setPoStage("PO_RECEIVED");
        portal.setUpdatedAt(Instant.now());
        oemPortalRepository.save(portal);
    }

    private void seedTradeState() {
        if (tradeStateRepository.count() > 0) {
            return;
        }
        TradeStateEntity trade = new TradeStateEntity();
        trade.setTradeKey("trade-blueforce-primary");
        trade.setTenantId("blueforce");
        trade.setDownstreamRfqNo("RFQ-CA-2026-019");
        trade.setUpstreamRfqNo("RFQ-CN-2026-019");
        trade.setRfqConverted(false);
        trade.setUpstreamPoNo("PO-2026-CN-041");
        trade.setDownstreamSoNo("SO-2026-CA-088");
        trade.setPaymentMilestoneStep(2);
        trade.setFxCadPerUsd(new BigDecimal("1.3650"));
        trade.setOceanBlNo("BL-2026-88412");
        trade.setContainerNo("MSCU-774120-9");
        trade.setCustomsStatus("CUSTOMS_HOLD");
        trade.setIntakeCompleted(false);
        trade.setUpdatedAt(Instant.now());
        tradeStateRepository.save(trade);
    }
}
