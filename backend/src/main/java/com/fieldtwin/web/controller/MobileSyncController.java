package com.fieldtwin.web.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.MobileFieldEventEntity;
import com.fieldtwin.domain.entity.MobileOfflineQueueEntity;
import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import com.fieldtwin.repository.MobileFieldEventRepository;
import com.fieldtwin.repository.MobileOfflineQueueRepository;
import com.fieldtwin.repository.TelematicsAssetRepository;
import com.fieldtwin.repository.WarrantyClaimRepository;
import com.fieldtwin.service.CanonicalWorkflowWriteService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Wave 2 / Wave 7 Mobile PWA Offline Sync Queue & Field Events endpoints with strict NO PRICING enforcement.
 */
@RestController
@RequestMapping("/api/v1/mobile")
@Transactional
public class MobileSyncController {

    private final MobileOfflineQueueRepository mobileRepo;
    private final MobileFieldEventRepository fieldEventRepo;
    private final WarrantyClaimRepository warrantyClaimRepo;
    private final TelematicsAssetRepository assetRepo;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;
    private final CanonicalWorkflowWriteService workflowWriter;

    public MobileSyncController(
            MobileOfflineQueueRepository mobileRepo,
            MobileFieldEventRepository fieldEventRepo,
            WarrantyClaimRepository warrantyClaimRepo,
            TelematicsAssetRepository assetRepo,
            JdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper,
            CanonicalWorkflowWriteService workflowWriter
    ) {
        this.mobileRepo = mobileRepo;
        this.fieldEventRepo = fieldEventRepo;
        this.warrantyClaimRepo = warrantyClaimRepo;
        this.assetRepo = assetRepo;
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
        this.workflowWriter = workflowWriter;
    }

    @GetMapping("/queue")
    public Map<String, Object> listQueue() {
        List<MobileOfflineQueueEntity> items = mobileRepo.findByTenantIdOrderByQueueIdAsc(RequestContext.current().tenantId());
        long pending = items.stream()
                .filter(i -> !"SUBMITTED".equals(i.getSyncStatus()) && !"REBASED_SYNCED".equals(i.getSyncStatus()))
                .count();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", true);
        res.put("pendingCount", pending);
        res.put("items", items);
        return res;
    }

    @PostMapping("/queue/{queueId}/resolve-409")
    public Map<String, Object> resolveConflict409(
            @PathVariable String queueId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p5", "p6", "p7", "p11", "eu", "ops");
        String tenantId = ctx.tenantId();
        MobileOfflineQueueEntity item = mobileRepo.findById(queueId)
                .filter(i -> tenantId.equals(i.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "QUEUE_ITEM_NOT_FOUND", "Queue item not found: " + queueId));
        String resolution = body != null && body.get("resolution") != null
                ? String.valueOf(body.get("resolution")).trim().toUpperCase()
                : "KEEP_LOCAL";
        boolean keepServer = "ACCEPT_SERVER".equals(resolution)
                || "KEEP_HISTORY".equals(resolution)
                || "KEEP_SERVER".equals(resolution);
        Object rawMeterHours = body == null ? null
                : (body.get("selectedMeterHours") != null
                        ? body.get("selectedMeterHours") : body.get("meterHours"));
        BigDecimal selectedMeterHours = parseOptionalDecimal(rawMeterHours);
        boolean assetMeterUpdated = false;
        if (!keepServer && selectedMeterHours != null && selectedMeterHours.compareTo(BigDecimal.ZERO) > 0) {
            TelematicsAssetEntity asset = resolveAssetForMeterUpdate(tenantId, item.getSerialNo());
            if (asset != null) {
                BigDecimal currentEngineHours = BigDecimal.valueOf(asset.getEngineHours());
                if (selectedMeterHours.compareTo(currentEngineHours) >= 0) {
                    asset.setEngineHours(selectedMeterHours.doubleValue());
                    assetRepo.save(asset);
                    assetMeterUpdated = true;
                }
            }
        }
        item.setSyncStatus(keepServer ? "RESOLVED_SERVER" : "DRAFT_RESOLVED");
        item.setUpdatedAt(Instant.now());
        MobileOfflineQueueEntity saved = mobileRepo.save(item);

        MobileFieldEventEntity auditEvent = new MobileFieldEventEntity();
        auditEvent.setEventId("MFE-409-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        auditEvent.setTenantId(tenantId);
        auditEvent.setEventType("SYNC_CONFLICT_409_RESOLVED");
        auditEvent.setAssetSerial(saved.getSerialNo() != null ? saved.getSerialNo() : "BF-G100-2024-88412");
        auditEvent.setActorRole(ctx.personaId());
        Map<String, Object> auditPayload = new LinkedHashMap<>();
        auditPayload.put("queueId", queueId);
        auditPayload.put("resolution", resolution);
        auditPayload.put("syncStatus", saved.getSyncStatus());
        auditPayload.put("selectedMeterHours", selectedMeterHours);
        auditPayload.put("assetMeterUpdated", assetMeterUpdated);
        auditEvent.setPayloadJson(writeAuditPayload(auditPayload));
        auditEvent.setCreatedAt(Instant.now());
        workflowWriter.recordFieldEvent(fieldEventRepo.save(auditEvent));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("queueId", saved.getQueueId());
        res.put("tenantId", saved.getTenantId());
        res.put("serialNo", saved.getSerialNo());
        res.put("partNo", saved.getPartNo());
        res.put("syncStatus", saved.getSyncStatus());
        res.put("clientVersion", saved.getClientVersion());
        res.put("serverVersion", saved.getServerVersion());
        res.put("updatedAt", saved.getUpdatedAt());
        res.put("selectedMeterHours", selectedMeterHours);
        res.put("assetMeterUpdated", assetMeterUpdated);
        return res;
    }

    @PostMapping("/queue/{queueId}/rebase-412")
    public MobileOfflineQueueEntity rebaseStaleVersion412(@PathVariable String queueId) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p5", "p6", "p7", "p11", "eu", "ops");
        String tenantId = ctx.tenantId();
        MobileOfflineQueueEntity item = mobileRepo.findById(queueId)
                .filter(i -> tenantId.equals(i.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "QUEUE_ITEM_NOT_FOUND", "Queue item not found: " + queueId));
        int nextVersion = Math.max(item.getClientVersion(), item.getServerVersion()) + 1;
        item.setClientVersion(nextVersion);
        item.setServerVersion(nextVersion);
        item.setSyncStatus("REBASED_SYNCED");
        item.setUpdatedAt(Instant.now());
        MobileOfflineQueueEntity saved = mobileRepo.save(item);

        MobileFieldEventEntity auditEvent = new MobileFieldEventEntity();
        auditEvent.setEventId("MFE-412-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        auditEvent.setTenantId(tenantId);
        auditEvent.setEventType("SYNC_REBASE_412_COMPLETED");
        auditEvent.setAssetSerial(saved.getSerialNo() != null ? saved.getSerialNo() : "BF-G100-2024-88412");
        auditEvent.setActorRole(ctx.personaId());
        auditEvent.setPayloadJson("{\"queueId\":\"" + queueId + "\",\"rebasedVersion\":" + nextVersion + "}");
        auditEvent.setCreatedAt(Instant.now());
        workflowWriter.recordFieldEvent(fieldEventRepo.save(auditEvent));
        return saved;
    }

    @PostMapping("/queue/sync-all")
    public Map<String, Object> syncAll() {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p5", "p6", "p7", "p11", "eu", "ops");
        String tenantId = ctx.tenantId();
        List<MobileOfflineQueueEntity> items = mobileRepo.findByTenantIdOrderByQueueIdAsc(tenantId);
        Instant now = Instant.now();
        int synced = 0;
        int skipped = 0;
        List<String> createdClaimNos = new ArrayList<>();
        List<Map<String, Object>> failedItems = new ArrayList<>();
        for (MobileOfflineQueueEntity item : items) {
            String st = item.getSyncStatus() == null ? "" : item.getSyncStatus().toUpperCase();
            if (st.contains("CONFLICT_409") || st.contains("STALE_CONFLICT_412")) {
                skipped++;
                Map<String, Object> failed = new LinkedHashMap<>();
                failed.put("queueId", item.getQueueId());
                failed.put("syncStatus", item.getSyncStatus());
                failed.put("reason", "UNRESOLVED_" + st);
                failedItems.add(failed);
                continue;
            }
            if (!"SUBMITTED".equalsIgnoreCase(st)) {
                item.setSyncStatus("SUBMITTED");
                item.setClientVersion(Math.max(item.getClientVersion(), item.getServerVersion()));
                item.setUpdatedAt(now);
                synced++;
                if (isNonClaimDraft(item.getQueueId())) {
                    continue;
                }
                String claimNo = "WC-MOB-" + item.getQueueId().replaceAll("[^A-Za-z0-9_-]", "_");
                if (claimNo.length() > 48) claimNo = claimNo.substring(0, 48);
                if (!warrantyClaimRepo.existsById(claimNo)) {
                    WarrantyClaimEntity claim = new WarrantyClaimEntity();
                    claim.setClaimNo(claimNo);
                    claim.setTenantId(tenantId);
                    TelematicsAssetEntity resolvedAsset = null;
                    if (item.getSerialNo() != null && !item.getSerialNo().isBlank()) {
                        resolvedAsset = assetRepo.findById(item.getSerialNo())
                                .filter(a -> tenantId.equals(a.getTenantId()))
                                .orElse(null);
                    }
                    if (resolvedAsset == null) {
                        List<TelematicsAssetEntity> tenantAssets = assetRepo.findByTenantIdOrderBySerialNoAsc(tenantId);
                        if (!tenantAssets.isEmpty()) {
                            resolvedAsset = tenantAssets.get(0);
                        }
                    }
                    String serialNo = item.getSerialNo() != null && !item.getSerialNo().isBlank()
                            ? item.getSerialNo()
                            : (resolvedAsset != null ? resolvedAsset.getSerialNo() : "BF-G100-2024-88412");
                    String modelName = resolvedAsset != null && resolvedAsset.getModelName() != null && !resolvedAsset.getModelName().isBlank()
                            ? resolvedAsset.getModelName()
                            : "Field Asset " + serialNo;
                    String dealerCode = resolvedAsset != null && resolvedAsset.getDealerCode() != null && !resolvedAsset.getDealerCode().isBlank()
                            ? resolvedAsset.getDealerCode()
                            : "DLR-001";
                    String dealerName = resolveDealerName(tenantId, dealerCode);
                    claim.setSerialNo(serialNo);
                    claim.setModelName(modelName);
                    claim.setDealerCode(dealerCode);
                    claim.setDealerName(dealerName);
                    claim.setStatus("SUBMITTED");
                    claim.setFailureCode("MOBILE_OFFLINE_SYNC");
                    String partNo = item.getPartNo() != null ? item.getPartNo() : "ST-4420-12V";
                    claim.setSummaryZh("移动离线队列同步 · " + partNo + " · " + item.getQueueId());
                    claim.setSummaryEn("Synced from mobile offline queue " + item.getQueueId() + " · " + partNo);
                    claim.setClaimedAmountCad(java.math.BigDecimal.ZERO.setScale(2));
                    claim.setApprovedAmountCad(java.math.BigDecimal.ZERO);
                    claim.setPartsCostCad(java.math.BigDecimal.ZERO.setScale(2));
                    claim.setLaborCostCad(java.math.BigDecimal.ZERO.setScale(2));
                    claim.setRiskScore(25);
                    claim.setPhotoRedacted(false);
                    claim.setUpdatedAt(now);
                    claim.setRowVersion(1);
                    String clientSubmissionId = "MOBILE-QUEUE:" + item.getQueueId();
                    claim.setClientSubmissionId(clientSubmissionId.length() > 128
                            ? clientSubmissionId.substring(0, 128) : clientSubmissionId);
                    warrantyClaimRepo.save(claim);
                    workflowWriter.recordClaimStatus(tenantId, claimNo, "SUBMITTED", ctx.personaId(),
                            "MOBILE_OFFLINE_SYNC", "Submitted via mobile offline queue " + item.getQueueId());
                    createdClaimNos.add(claimNo);
                }
            }
        }
        mobileRepo.saveAll(items);
        long pending = items.stream()
                .filter(i -> !"SUBMITTED".equalsIgnoreCase(i.getSyncStatus())
                        && !"REBASED_SYNCED".equalsIgnoreCase(i.getSyncStatus()))
                .count();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", true);
        res.put("pendingCount", pending);
        res.put("syncedCount", synced);
        res.put("skippedUnresolvedCount", skipped);
        res.put("failedItems", failedItems);
        res.put("createdClaimNos", createdClaimNos);
        res.put("items", items);
        return res;
    }

    @PostMapping("/queue/drafts")
    public ResponseEntity<MobileOfflineQueueEntity> createOfflineDraft(
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p5", "p6", "p7", "p11", "eu", "ops");
        Map<String, Object> b = body != null ? body : Map.of();
        String queueId = b.get("queueId") != null ? String.valueOf(b.get("queueId")).trim() : "";
        if (queueId.isBlank()) {
            queueId = "OF-DRAFT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        MobileOfflineQueueEntity existingDraft = mobileRepo.findById(queueId).orElse(null);
        if (existingDraft != null && !ctx.tenantId().equals(existingDraft.getTenantId())) {
            throw new ApiException(HttpStatus.CONFLICT, "QUEUE_ID_CONFLICT",
                    "Queue draft ID already belongs to another tenant: " + queueId);
        }
        MobileOfflineQueueEntity draft = existingDraft != null ? existingDraft : new MobileOfflineQueueEntity();
        draft.setQueueId(queueId);
        draft.setTenantId(ctx.tenantId());
        draft.setSerialNo(b.get("serialNo") != null
                ? String.valueOf(b.get("serialNo")) : "BF-G100-2024-88412");
        draft.setPartNo(b.get("partNo") != null
                ? String.valueOf(b.get("partNo")) : "ST-4420-12V");
        draft.setSyncStatus("DRAFT");
        draft.setClientVersion(1);
        draft.setServerVersion(1);
        draft.setUpdatedAt(Instant.now());
        return ResponseEntity.status(HttpStatus.CREATED).body(mobileRepo.save(draft));
    }

    @GetMapping("/field-events")
    public Map<String, Object> listFieldEvents() {
        List<MobileFieldEventEntity> rows = fieldEventRepo.findByTenantIdOrderByEventIdAsc(RequestContext.current().tenantId());
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", true);
        res.put("count", rows.size());
        res.put("events", rows);
        return res;
    }

    @PostMapping("/field-events")
    public MobileFieldEventEntity createFieldEvent(@RequestBody(required = false) Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p5", "p6", "p7", "p11", "eu", "ops");
        Map<String, Object> b = body != null ? body : Map.of();
        String eventType = b.get("eventType") == null ? null : String.valueOf(b.get("eventType")).trim();
        if (eventType == null || eventType.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MISSING_FIELD_EVENT_TYPE",
                    "eventType is required for mobile field event.");
        }
        String assetSerial = b.get("assetSerial") != null
                ? String.valueOf(b.get("assetSerial")) : "BF-G100-2024-88412";
        String actorRole = ctx.personaId();
        Object payloadObj = b.get("payloadJson") != null ? b.get("payloadJson") : b.get("payload_json");
        String payloadJson;
        if (payloadObj == null) {
            payloadJson = "{}";
        } else if (payloadObj instanceof String s) {
            payloadJson = s;
        } else {
            try {
                payloadJson = objectMapper.writeValueAsString(payloadObj);
            } catch (Exception ex) {
                payloadJson = String.valueOf(payloadObj);
            }
        }

        MobileFieldEventEntity event = new MobileFieldEventEntity();
        event.setEventId("MFE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        event.setTenantId(ctx.tenantId());
        event.setEventType(eventType);
        event.setAssetSerial(assetSerial);
        event.setActorRole(actorRole);
        event.setPayloadJson(payloadJson);
        event.setCreatedAt(Instant.now());
        MobileFieldEventEntity savedEvent = fieldEventRepo.save(event);
        workflowWriter.recordFieldEvent(savedEvent);
        return savedEvent;
    }

    private BigDecimal parseOptionalDecimal(Object raw) {
        if (raw == null) return null;
        if (raw instanceof BigDecimal value) return value;
        if (raw instanceof Number number) {
            try {
                return new BigDecimal(number.toString());
            } catch (NumberFormatException ignored) {
                return null;
            }
        }
        String text = String.valueOf(raw).trim();
        if (text.isEmpty()) return null;
        try {
            return new BigDecimal(text);
        } catch (NumberFormatException ignored) {
            return null;
        }
    }

    private TelematicsAssetEntity resolveAssetForMeterUpdate(String tenantId, String serialNo) {
        if (serialNo == null || serialNo.isBlank()) return null;
        String requestedSerial = serialNo.trim();
        TelematicsAssetEntity exact = assetRepo.findById(requestedSerial)
                .filter(a -> tenantId.equals(a.getTenantId()))
                .orElse(null);
        if (exact != null) return exact;
        String normalized = normalizeSerial(requestedSerial);
        for (TelematicsAssetEntity candidate : assetRepo.findByTenantIdOrderBySerialNoAsc(tenantId)) {
            if (normalized.equals(normalizeSerial(candidate.getSerialNo()))) {
                return candidate;
            }
        }
        return null;
    }

    private String normalizeSerial(String serialNo) {
        if (serialNo == null) return "";
        String normalized = serialNo.trim().toUpperCase(Locale.ROOT);
        if (normalized.startsWith("PH-") || normalized.startsWith("BF-")) {
            return normalized.substring(3);
        }
        return normalized;
    }

    private boolean isNonClaimDraft(String queueId) {
        if (queueId == null) return false;
        String normalized = queueId.trim().toUpperCase(Locale.ROOT);
        return normalized.startsWith("EU-")
                || normalized.startsWith("PM-")
                || normalized.startsWith("PDI-");
    }

    private String writeAuditPayload(Map<String, Object> payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (Exception ex) {
            return "{\"queueId\":\"" + payload.getOrDefault("queueId", "")
                    + "\",\"resolution\":\"" + payload.getOrDefault("resolution", "")
                    + "\",\"selectedMeterHours\":" + payload.get("selectedMeterHours")
                    + ",\"assetMeterUpdated\":" + payload.getOrDefault("assetMeterUpdated", false) + "}";
        }
    }

    private String resolveDealerName(String tenantId, String dealerCode) {
        try {
            List<String> names = jdbcTemplate.queryForList(
                    "SELECT display_name FROM parties WHERE tenant_id = ? AND party_code = ? FETCH FIRST 1 ROWS ONLY",
                    String.class, tenantId, dealerCode);
            if (!names.isEmpty() && names.get(0) != null && !names.get(0).isBlank()) {
                return names.get(0);
            }
        } catch (Exception ignored) {
            // Fall through to deterministic dealer label
        }
        if ("DLR-001".equalsIgnoreCase(dealerCode)) return "Dealer A";
        if ("DLR-002".equalsIgnoreCase(dealerCode)) return "Dealer B";
        if ("DLR-003".equalsIgnoreCase(dealerCode)) return "Dealer C";
        return "Channel Dealer " + dealerCode;
    }
}
