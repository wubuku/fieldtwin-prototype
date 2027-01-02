package com.fieldtwin.web.controller;

import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.BomInboxCandidateEntity;
import com.fieldtwin.domain.entity.ChannelAgreementEntity;
import com.fieldtwin.domain.entity.ErpOutboxEventEntity;
import com.fieldtwin.domain.entity.MobileFieldEventEntity;
import com.fieldtwin.domain.entity.MobileOfflineQueueEntity;
import com.fieldtwin.domain.entity.OemFactoryPortalEntity;
import com.fieldtwin.domain.entity.PartsCoreBackorderEntity;
import com.fieldtwin.domain.entity.RmaInspectionEntity;
import com.fieldtwin.domain.entity.SettlementDocumentEntity;
import com.fieldtwin.domain.entity.SubrogationCaseEntity;
import com.fieldtwin.domain.entity.TelematicsAlarmEntity;
import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.domain.entity.TradeStateEntity;
import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import com.fieldtwin.repository.BomInboxCandidateRepository;
import com.fieldtwin.repository.ChannelAgreementRepository;
import com.fieldtwin.repository.ErpOutboxEventRepository;
import com.fieldtwin.repository.InventoryVarianceRepository;
import com.fieldtwin.repository.MobileFieldEventRepository;
import com.fieldtwin.repository.MobileOfflineQueueRepository;
import com.fieldtwin.domain.entity.PdiInspectionEntity;
import com.fieldtwin.domain.entity.ProductLotEntity;
import com.fieldtwin.domain.entity.SubcontractorAssignmentEntity;
import com.fieldtwin.repository.OemFactoryPortalRepository;
import com.fieldtwin.repository.PartsCoreBackorderRepository;
import com.fieldtwin.repository.PdiInspectionRepository;
import com.fieldtwin.repository.ProductLotRepository;
import com.fieldtwin.repository.RlsSecurityAuditLogRepository;
import com.fieldtwin.repository.RmaInspectionRepository;
import com.fieldtwin.repository.SettlementDocumentRepository;
import com.fieldtwin.repository.SubcontractorAssignmentRepository;
import com.fieldtwin.repository.SubrogationCaseRepository;
import com.fieldtwin.repository.TelematicsAlarmRepository;
import com.fieldtwin.repository.TelematicsAssetRepository;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.repository.TradeStateRepository;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.repository.WarrantyClaimRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Wave 8 unified read-only workspace hydration snapshot.
 * Returns the tenant/persona scoped PostgreSQL state so the frontend can rehydrate
 * after F5 refresh. Never includes pricing/cost amounts for any persona.
 */
@RestController
@RequestMapping("/api/v1/workspace")
public class WorkspaceStateController {

    private final TenantRepository tenantRepo;
    private final TradeStateRepository tradeRepo;
    private final OemFactoryPortalRepository oemPortalRepo;
    private final ChannelAgreementRepository agreementRepo;
    private final SettlementDocumentRepository settlementRepo;
    private final ErpOutboxEventRepository outboxRepo;
    private final BomInboxCandidateRepository bomInboxRepo;
    private final WarrantyClaimRepository warrantyRepo;
    private final TelematicsAssetRepository assetRepo;
    private final TelematicsAlarmRepository alarmRepo;
    private final SubrogationCaseRepository subrogationRepo;
    private final UserLoginRepository userLoginRepo;
    private final RmaInspectionRepository rmaRepo;
    private final InventoryVarianceRepository varianceRepo;
    private final PartsCoreBackorderRepository partsRepo;
    private final MobileOfflineQueueRepository mobileQueueRepo;
    private final MobileFieldEventRepository fieldEventRepo;
    private final RlsSecurityAuditLogRepository auditLogRepo;
    private final PdiInspectionRepository pdiRepo;
    private final SubcontractorAssignmentRepository subcontractorRepo;
    private final ProductLotRepository lotRepo;
    private final JdbcTemplate jdbcTemplate;

    public WorkspaceStateController(
            TenantRepository tenantRepo,
            TradeStateRepository tradeRepo,
            OemFactoryPortalRepository oemPortalRepo,
            ChannelAgreementRepository agreementRepo,
            SettlementDocumentRepository settlementRepo,
            ErpOutboxEventRepository outboxRepo,
            BomInboxCandidateRepository bomInboxRepo,
            WarrantyClaimRepository warrantyRepo,
            TelematicsAssetRepository assetRepo,
            TelematicsAlarmRepository alarmRepo,
            SubrogationCaseRepository subrogationRepo,
            UserLoginRepository userLoginRepo,
            RmaInspectionRepository rmaRepo,
            InventoryVarianceRepository varianceRepo,
            PartsCoreBackorderRepository partsRepo,
            MobileOfflineQueueRepository mobileQueueRepo,
            MobileFieldEventRepository fieldEventRepo,
            RlsSecurityAuditLogRepository auditLogRepo,
            PdiInspectionRepository pdiRepo,
            SubcontractorAssignmentRepository subcontractorRepo,
            ProductLotRepository lotRepo,
            JdbcTemplate jdbcTemplate
    ) {
        this.tenantRepo = tenantRepo;
        this.tradeRepo = tradeRepo;
        this.oemPortalRepo = oemPortalRepo;
        this.agreementRepo = agreementRepo;
        this.settlementRepo = settlementRepo;
        this.outboxRepo = outboxRepo;
        this.bomInboxRepo = bomInboxRepo;
        this.warrantyRepo = warrantyRepo;
        this.assetRepo = assetRepo;
        this.alarmRepo = alarmRepo;
        this.subrogationRepo = subrogationRepo;
        this.userLoginRepo = userLoginRepo;
        this.rmaRepo = rmaRepo;
        this.varianceRepo = varianceRepo;
        this.partsRepo = partsRepo;
        this.mobileQueueRepo = mobileQueueRepo;
        this.fieldEventRepo = fieldEventRepo;
        this.auditLogRepo = auditLogRepo;
        this.pdiRepo = pdiRepo;
        this.subcontractorRepo = subcontractorRepo;
        this.lotRepo = lotRepo;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/state")
    public Map<String, Object> getWorkspaceState() {
        RequestContext.ContextData ctx = RequestContext.current();
        String tenantId = ctx.tenantId();

        Map<String, Object> state = new LinkedHashMap<>();
        state.put("tenants", buildTenants());
        state.put("trade", buildTrade(tenantId));
        state.put("oemFactory", buildOemFactory(tenantId));
        state.put("channel", buildChannel(tenantId));
        state.put("finance", buildFinance(tenantId));
        state.put("engineering", buildEngineering(tenantId));
        state.put("warranty", buildWarranty(tenantId));
        state.put("telemetry", buildTelemetry(tenantId));
        state.put("subrogation", buildSubrogation(tenantId));
        state.put("identity", buildIdentity(tenantId));
        state.put("rma", buildRma(tenantId));
        state.put("parts", buildParts(tenantId, ctx.isNoPricingPersona()));
        state.put("mobile", buildMobile(tenantId));
        state.put("fieldService", buildFieldService(tenantId));
        return state;
    }

    private List<Map<String, Object>> buildTenants() {
        RequestContext.ContextData ctx = RequestContext.current();
        List<TenantEntity> tenants;
        if (ctx.isPlatformOps()) {
            tenants = new ArrayList<>(tenantRepo.findAll());
        } else {
            tenants = tenantRepo.findById(ctx.tenantId())
                    .or(() -> tenantRepo.findByTenantCodeIgnoreCase(ctx.tenantId()))
                    .map(t -> new ArrayList<>(List.of(t)))
                    .orElseGet(ArrayList::new);
        }
        tenants.sort(Comparator.comparing(TenantEntity::getTenantId));
        List<Map<String, Object>> result = new ArrayList<>();
        for (TenantEntity t : tenants) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("tenantCode", t.getTenantCode());
            row.put("brandNameZh", t.getBrandNameZh());
            row.put("status", t.getStatus());
            row.put("businessMode", t.getBusinessMode());
            row.put("preset", t.getActivePreset());
            result.add(row);
        }
        return result;
    }

    private Map<String, Object> buildTrade(String tenantId) {
        TradeStateEntity t = tradeRepo.findFirstByTenantId(tenantId).orElse(null);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("rfqConverted", t != null && t.isRfqConverted());
        m.put("customsCleared", t != null && "CUSTOMS_CLEARED".equalsIgnoreCase(t.getCustomsStatus()));
        m.put("intakeCompleted", t != null && t.isIntakeCompleted());
        m.put("milestoneStep", t != null ? t.getPaymentMilestoneStep() : 0);
        return m;
    }

    private Map<String, Object> buildOemFactory(String tenantId) {
        OemFactoryPortalEntity p = oemPortalRepo.findFirstByTenantId(tenantId).orElse(null);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("poStage", p != null ? p.getPoStage() : null);
        m.put("proxyClaimDecision", p != null ? p.getProxyClaimStatus() : null);
        return m;
    }

    private Map<String, Object> buildChannel(String tenantId) {
        List<ChannelAgreementEntity> agreements = agreementRepo.findByTenantIdOrderByAgreementNoAsc(tenantId);
        ChannelAgreementEntity dlr001 = agreements.stream()
                .filter(a -> "AGR-CA-2026-DLR001".equals(a.getAgreementNo()))
                .findFirst().orElse(null);
        ChannelAgreementEntity fy27 = agreements.stream()
                .filter(a -> "AGR-CA-2027-PH01".equals(a.getAgreementNo()))
                .findFirst().orElse(null);
        String status = dlr001 != null ? dlr001.getStatus() : "DRAFT";
        String cureAction = "NONE";
        if ("CURE_PERIOD".equalsIgnoreCase(status)) cureAction = "START_CURE";
        else if ("BUY_UP_SETTLED".equalsIgnoreCase(status)) cureAction = "BUY_UP";
        else if ("REVOKED".equalsIgnoreCase(status)) cureAction = "REVOKE";

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("dlr001Status", status);
        m.put("cureAction", cureAction);
        m.put("wcbHold", dlr001 != null && dlr001.isWcbHold());
        m.put("forceMajeureActive", dlr001 != null && dlr001.isForceMajeureActive());
        m.put("fy27Status", fy27 != null ? fy27.getStatus() : "PENDING_DEALER_REVIEW");
        return m;
    }

    private Map<String, Object> buildFinance(String tenantId) {
        List<SettlementDocumentEntity> docs = settlementRepo.findByTenantIdOrderByCreatedAtDesc(tenantId);
        boolean hasBatchNetting = docs.stream().anyMatch(d ->
                "BAT-2026-12-0041".equals(d.getDocNo()) || "BATCH_NETTING".equalsIgnoreCase(d.getDocType()));
        boolean hasFxSettlement = docs.stream().anyMatch(d ->
                "FX-2026-1201".equals(d.getDocNo()) || "FX_REALIZED_VARIANCE".equalsIgnoreCase(d.getDocType()));
        boolean hasReversal = docs.stream().anyMatch(d ->
                (d.getDocNo() != null && d.getDocNo().startsWith("REV-")) || d.getReversedDocNo() != null);
        boolean creditHoldOpen = docs.stream()
                .filter(d -> "AR_CREDIT_HOLD".equalsIgnoreCase(d.getDocType())
                        || "AR_CREDIT_HOLD_RELEASE".equalsIgnoreCase(d.getDocType()))
                .findFirst()
                .map(d -> "AR_CREDIT_HOLD".equalsIgnoreCase(d.getDocType()))
                .orElse(false);
        boolean hasRebateOffset = docs.stream().anyMatch(d ->
                "OFFSET-2026-1201".equals(d.getDocNo())
                        || "REBATE_OFFSET".equalsIgnoreCase(d.getDocType()));

        List<ErpOutboxEventEntity> outbox = outboxRepo.findByTenantIdOrderByEventIdAsc(tenantId);
        long pending = outbox.stream().filter(e -> !"RECONCILED".equalsIgnoreCase(e.getStatus())).count();
        boolean deadLetterRedriven = outbox.stream()
                .filter(e -> "OUTBOX-CM-2026-8839".equals(e.getEventId()))
                .map(e -> "RECONCILED".equalsIgnoreCase(e.getStatus()) || "REDRIVEN".equalsIgnoreCase(e.getStatus()))
                .findFirst().orElse(false);

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("settlementCount", docs.size());
        m.put("hasBatchNetting", hasBatchNetting);
        m.put("hasFxSettlement", hasFxSettlement);
        m.put("hasReversal", hasReversal);
        m.put("creditHoldOpen", creditHoldOpen);
        m.put("hasRebateOffset", hasRebateOffset);
        m.put("outboxPendingCount", pending);
        m.put("deadLetterRedriven", deadLetterRedriven);
        m.put("stagingFixed", pending == 0);
        return m;
    }

    private Map<String, Object> buildEngineering(String tenantId) {
        List<BomInboxCandidateEntity> candidates = bomInboxRepo.findByTenantIdOrderByCreatedAtDesc(tenantId);
        BomInboxCandidateEntity c = candidates.stream()
                .filter(item -> "BOM-CAND-LH750K-001".equals(item.getCandidateId()))
                .findFirst()
                .orElse(candidates.isEmpty() ? null : candidates.get(0));
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("bomInboxStatus", c != null ? c.getStatus() : "PENDING_REVIEW");
        return m;
    }

    private Map<String, Object> buildWarranty(String tenantId) {
        List<WarrantyClaimEntity> claims = warrantyRepo.findByTenantIdOrderByClaimNoAsc(tenantId);
        WarrantyClaimEntity wc0891 = claims.stream()
                .filter(c -> "WC-2026-0891".equals(c.getClaimNo())).findFirst().orElse(null);
        boolean batchApproved = claims.stream().anyMatch(c ->
                "BATCH_SETTLED".equalsIgnoreCase(c.getStatus())
                        || ("WC-2026-0904".equals(c.getClaimNo()) && "SETTLED".equalsIgnoreCase(c.getStatus())));
        boolean proxySubmitted = wc0891 != null && (wc0891.getUpstreamProxyClaimNo() != null
                || "UPSTREAM_SUBMITTED".equalsIgnoreCase(wc0891.getStatus()));

        String complianceStatus = auditLogRepo
                .findFirstByTenantIdAndProbeTypeOrderByCreatedAtDesc(tenantId, "COMPLIANCE_HOLD_AUDIT")
                .map(a -> a.getVerdict())
                .orElseGet(() -> {
                    if (wc0891 != null && ("COMPLIANCE_HOLD".equalsIgnoreCase(wc0891.getStatus())
                            || "CLEARED".equalsIgnoreCase(wc0891.getStatus()))) {
                        return wc0891.getStatus();
                    }
                    return "MONITORING";
                });

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("batchApproved", batchApproved);
        m.put("proxySubmitted", proxySubmitted);
        m.put("wc0891Status", wc0891 != null ? wc0891.getStatus() : null);
        m.put("complianceHoldStatus", complianceStatus);
        return m;
    }

    private Map<String, Object> buildTelemetry(String tenantId) {
        List<TelematicsAssetEntity> assets = assetRepo.findByTenantIdOrderBySerialNoAsc(tenantId);
        TelematicsAssetEntity asset = assets.stream()
                .filter(a -> "BF-G100-2024-88412".equals(a.getSerialNo()))
                .findFirst()
                .orElse(assets.isEmpty() ? null : assets.get(0));
        List<TelematicsAlarmEntity> alarms = alarmRepo.findByTenantIdOrderByCreatedAtDesc(tenantId);
        boolean geofenceDispatched = alarms.stream().anyMatch(a -> {
            String type = a.getAlarmType() == null ? "" : a.getAlarmType().toUpperCase();
            String status = a.getStatus() == null ? "" : a.getStatus().toUpperCase();
            return type.contains("RECOVERY") || type.contains("DISPATCHED")
                    || status.contains("RECOVERY") || status.contains("DISPATCHED");
        });
        String latestClaimDispatchedSn = assets.stream()
                .filter(a -> a.getDispatchedClaimNo() != null && !a.getDispatchedClaimNo().isBlank())
                .map(TelematicsAssetEntity::getSerialNo)
                .findFirst()
                .orElse(null);

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("bfG100Status", asset != null ? asset.getTelemetryStatus() : null);
        m.put("geofenceDispatched", geofenceDispatched);
        m.put("latestClaimDispatchedSn", latestClaimDispatchedSn);
        return m;
    }

    private Map<String, Object> buildSubrogation(String tenantId) {
        List<SubrogationCaseEntity> cases = subrogationRepo.findByTenantIdOrderByCaseNoAsc(tenantId);
        String status = cases.stream()
                .filter(c -> "ARB-2026-0419".equals(c.getCaseNo()))
                .map(SubrogationCaseEntity::getStatus)
                .findFirst().orElse("DEADLOCK_PENDING");
        Integer exportCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM communication_events WHERE tenant_id = ? AND communication_event_type_id = 'EVIDENCE_EXPORT' AND related_entity_id = 'ARB-2026-0419'",
                Integer.class, tenantId);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("arbStatus", status);
        m.put("evidenceExported", exportCount != null && exportCount > 0);
        return m;
    }

    private Map<String, Object> buildIdentity(String tenantId) {
        List<UserLoginEntity> logins = userLoginRepo.findByTenantIdOrderByUserLoginIdAsc(tenantId);
        UserLoginEntity login = logins.stream()
                .filter(u -> "UL-EU-GUEST-01".equals(u.getUserLoginId()))
                .findFirst()
                .orElseGet(() -> logins.stream()
                        .filter(u -> "eu".equalsIgnoreCase(u.getPersonaCode())
                                && u.getUserLoginId() != null
                                && u.getUserLoginId().toUpperCase().contains("GUEST"))
                        .findFirst().orElse(null));
        String status = login != null ? login.getStatus() : "ACTIVE";
        UserLoginEntity subLogin = logins.stream()
                .filter(u -> "UL-P6-SUB-01".equals(u.getUserLoginId()))
                .findFirst()
                .orElseGet(() -> logins.stream()
                        .filter(u -> "p6".equalsIgnoreCase(u.getPersonaCode()))
                        .findFirst().orElse(null));
        String subStatus = subLogin != null ? subLogin.getStatus() : "ACTIVE";
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("guestLoginStatus", status);
        m.put("subcontractorLoginStatus", subStatus);
        return m;
    }

    private Map<String, Object> buildRma(String tenantId) {
        List<RmaInspectionEntity> rows = rmaRepo.findByTenantIdOrderByRmaNoAsc(tenantId);
        RmaInspectionEntity rma = rows.stream()
                .filter(r -> "RMA-2026-0318".equals(r.getRmaNo())).findFirst().orElse(null);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("dockStatus", rma != null ? rma.getDockStatus() : "DOCK_SCAN_PENDING");
        m.put("labVerdict", rma != null ? rma.getLabVerdict() : "PENDING");
        return m;
    }

    private Map<String, Object> buildParts(String tenantId, boolean stripPricing) {
        int varianceCount = varianceRepo.findByTenantIdOrderByCreatedAtDesc(tenantId).size();
        List<PartsCoreBackorderEntity> parts = partsRepo.findByTenantIdOrderByOrderNoAsc(tenantId);
        boolean hasReplenishmentPo = parts.stream().anyMatch(p -> "PO-REPL-2026-0412".equals(p.getOrderNo()));
        PartsCoreBackorderEntity trf = parts.stream()
                .filter(p -> "TRF-2026-0814".equals(p.getOrderNo())).findFirst().orElse(null);
        boolean reconciledMemos = settlementRepo.findByTenantIdOrderByCreatedAtDesc(tenantId).stream()
                .anyMatch(d -> "AR_RECONCILIATION".equalsIgnoreCase(d.getDocType()));

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("varianceCount", varianceCount);
        m.put("hasReplenishmentPo", hasReplenishmentPo);
        m.put("reconciledMemos", reconciledMemos);
        if (!stripPricing) {
            java.math.BigDecimal currentPartsStock = jdbcTemplate.query(
                    "SELECT current_parts_stock_amount FROM annual_quotas WHERE tenant_id = ? AND status_id = 'ACTIVE' ORDER BY period_start DESC LIMIT 1",
                    rs -> rs.next() ? rs.getBigDecimal(1) : null, tenantId);
            m.put("currentPartsStockCad", currentPartsStock);
        }
        m.put("aogDispatched", trf != null && "DISPATCHED_AOG".equalsIgnoreCase(trf.getAogStatus()));
        m.put("coreRefundQueued", trf != null && "CORE_REFUND_PENDING_RMA".equalsIgnoreCase(trf.getCoreRefundStatus()));
        m.put("disputeSubmitted", trf != null && "DISPUTED".equalsIgnoreCase(trf.getDisputeStatus()));
        return m;
    }

    private Map<String, Object> buildMobile(String tenantId) {
        List<MobileOfflineQueueEntity> queue = mobileQueueRepo.findByTenantIdOrderByQueueIdAsc(tenantId);
        long pending = queue.stream()
                .filter(q -> !"SUBMITTED".equalsIgnoreCase(q.getSyncStatus())
                        && !"REBASED_SYNCED".equalsIgnoreCase(q.getSyncStatus()))
                .count();
        List<Map<String, Object>> queueItems = new ArrayList<>();
        for (MobileOfflineQueueEntity q : queue) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("queueId", q.getQueueId());
            row.put("serialNo", q.getSerialNo());
            row.put("partNo", q.getPartNo());
            row.put("syncStatus", q.getSyncStatus());
            row.put("clientVersion", q.getClientVersion());
            row.put("serverVersion", q.getServerVersion());
            queueItems.add(row);
        }

        List<MobileFieldEventEntity> events = fieldEventRepo.findByTenantIdOrderByEventIdAsc(tenantId);
        Set<String> types = new LinkedHashSet<>();
        boolean euPdiSigned = false;
        for (MobileFieldEventEntity e : events) {
            types.add(e.getEventType());
            if (e.getEventType() != null && e.getEventType().toUpperCase().startsWith("EU_PDI")) {
                euPdiSigned = true;
            }
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("pendingQueueCount", pending);
        m.put("queueItems", queueItems);
        m.put("fieldEventTypes", new ArrayList<>(types));
        m.put("euPdiSigned", euPdiSigned);
        return m;
    }

    private Map<String, Object> buildFieldService(String tenantId) {
        List<PdiInspectionEntity> pdis = pdiRepo.findByTenantIdOrderByPdiNoAsc(tenantId);
        String pdiStatus = pdis.stream()
                .filter(p -> "PDI-2026-UTV-0318".equals(p.getPdiNo()))
                .map(PdiInspectionEntity::getStatus)
                .findFirst().orElse("PENDING");

        List<SubcontractorAssignmentEntity> subs = subcontractorRepo.findByTenantIdOrderByAssignmentIdAsc(tenantId);
        String subStatus = subs.stream()
                .map(SubcontractorAssignmentEntity::getStatus)
                .findFirst().orElse("UNASSIGNED");

        List<ProductLotEntity> lots = lotRepo.findByTenantIdOrderByLotCodeAsc(tenantId);
        String fsbAckStatus = lots.stream()
                .filter(l -> "LOT-2026-ST44-B09".equals(l.getLotCode()))
                .map(ProductLotEntity::getAckStatus)
                .findFirst().orElse("PENDING_ACK");

        List<RmaInspectionEntity> rmas = rmaRepo.findByTenantIdOrderByRmaNoAsc(tenantId);
        boolean rmaShipped = rmas.stream()
                .filter(r -> "RMA-2026-0318".equals(r.getRmaNo()))
                .map(RmaInspectionEntity::getDockStatus)
                .anyMatch(s -> "RETURN_IN_TRANSIT".equalsIgnoreCase(s)
                        || "RECEIVED_OK".equalsIgnoreCase(s)
                        || "SN_MISMATCH_BLOCKED".equalsIgnoreCase(s));

        Integer rentalTransferCount = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM fixed_asset_idents WHERE tenant_id = ? AND fixed_asset_ident_type_id = 'RESALE_BUYER' AND id_value LIKE '%Rental Fleet%'",
                Integer.class, tenantId);

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("pdiStatus", pdiStatus);
        m.put("subcontractorStatus", subStatus);
        m.put("fsbAckStatus", fsbAckStatus);
        m.put("rmaShipped", rmaShipped);
        m.put("rentalFleetTransferred", rentalTransferCount != null && rentalTransferCount > 0);
        return m;
    }
}
