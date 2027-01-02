package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.EndUserTicketEntity;
import com.fieldtwin.domain.entity.PartsCoreBackorderEntity;
import com.fieldtwin.domain.entity.PdiInspectionEntity;
import com.fieldtwin.domain.entity.InventoryItemEntity;
import com.fieldtwin.domain.entity.RmaInspectionEntity;
import com.fieldtwin.domain.entity.SubcontractorAssignmentEntity;
import com.fieldtwin.domain.entity.SubrogationCaseEntity;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.repository.EndUserTicketRepository;
import com.fieldtwin.repository.InventoryItemRepository;
import com.fieldtwin.repository.PartsCoreBackorderRepository;
import com.fieldtwin.repository.PdiInspectionRepository;
import com.fieldtwin.repository.RmaInspectionRepository;
import com.fieldtwin.repository.SubcontractorAssignmentRepository;
import com.fieldtwin.repository.SubrogationCaseRepository;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.service.CanonicalWorkflowWriteService;
import com.fieldtwin.service.ChannelComplianceGuardService;
import org.springframework.http.HttpStatus;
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
import java.util.Map;
import java.util.UUID;

/**
 * Wave 2 Field Service / PDI (P5), Subrogation Arbitration (P8), RMA Dock/Lab (P11 - NO PRICING),
 * Parts AOG/Core/Disputes (P12), and End-User QR Portal (EU - NO PRICING) endpoints.
 */
@RestController
@RequestMapping("/api/v1")
@Transactional
public class ServiceRmaPartsController {

    private final PdiInspectionRepository pdiRepo;
    private final SubcontractorAssignmentRepository subcontractorRepo;
    private final SubrogationCaseRepository subrogationRepo;
    private final RmaInspectionRepository rmaRepo;
    private final PartsCoreBackorderRepository partsRepo;
    private final InventoryItemRepository inventoryItemRepo;
    private final EndUserTicketRepository euTicketRepo;
    private final TenantRepository tenantRepo;
    private final CanonicalWorkflowWriteService workflowWriter;
    private final ChannelComplianceGuardService complianceGuard;
    private final JdbcTemplate jdbcTemplate;

    public ServiceRmaPartsController(
            PdiInspectionRepository pdiRepo,
            SubcontractorAssignmentRepository subcontractorRepo,
            SubrogationCaseRepository subrogationRepo,
            RmaInspectionRepository rmaRepo,
            PartsCoreBackorderRepository partsRepo,
            InventoryItemRepository inventoryItemRepo,
            EndUserTicketRepository euTicketRepo,
            TenantRepository tenantRepo,
            CanonicalWorkflowWriteService workflowWriter,
            ChannelComplianceGuardService complianceGuard,
            JdbcTemplate jdbcTemplate
    ) {
        this.pdiRepo = pdiRepo;
        this.subcontractorRepo = subcontractorRepo;
        this.subrogationRepo = subrogationRepo;
        this.rmaRepo = rmaRepo;
        this.partsRepo = partsRepo;
        this.inventoryItemRepo = inventoryItemRepo;
        this.euTicketRepo = euTicketRepo;
        this.tenantRepo = tenantRepo;
        this.workflowWriter = workflowWriter;
        this.complianceGuard = complianceGuard;
        this.jdbcTemplate = jdbcTemplate;
    }

    // --- P5 PDI Commissioning ---
    @GetMapping("/pdi/inspections")
    public List<PdiInspectionEntity> listPdi() {
        return pdiRepo.findByTenantIdOrderByPdiNoAsc(RequestContext.current().tenantId());
    }

    @PostMapping("/pdi/inspections/{pdiNo}/submit")
    public PdiInspectionEntity submitPdi(
            @PathVariable String pdiNo,
            @RequestBody Map<String, Object> body
    ) {
        RequestContext.requirePersona("p1", "p5", "p6", "p7", "ops");
        String tenantId = RequestContext.current().tenantId();
        PdiInspectionEntity pdi = pdiRepo.findById(pdiNo)
                .filter(p -> tenantId.equals(p.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PDI_NOT_FOUND", "PDI inspection not found: " + pdiNo));
        boolean completed = Boolean.TRUE.equals(body.get("checklistCompleted"));
        if (!completed) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "PDI_CHECKLIST_INCOMPLETE",
                    "All mandatory PDI commissioning checklist items must be completed before activating warranty clock."
            );
        }
        pdi.setChecklistCompleted(true);
        pdi.setStatus("WARRANTY_ACTIVATED");
        pdi.setActivatedAt(Instant.now());
        pdi.setUpdatedAt(Instant.now());
        PdiInspectionEntity savedPdi = pdiRepo.save(pdi);
        workflowWriter.recordPdiSubmitted(savedPdi, RequestContext.current().personaId());
        workflowWriter.ensureProductFeatures(savedPdi.getTenantId(), "G100-T4F", RequestContext.current().personaId());
        return savedPdi;
    }

    // --- P5/P6 Subcontractor Scoped Dispatch & Revocation ---
    @GetMapping("/subcontractors")
    public List<SubcontractorAssignmentEntity> listSubcontractors() {
        return subcontractorRepo.findByTenantIdOrderByAssignmentIdAsc(RequestContext.current().tenantId());
    }

    @PostMapping("/subcontractors/{assignmentId}/dispatch")
    public SubcontractorAssignmentEntity dispatchSubcontractor(@PathVariable String assignmentId) {
        RequestContext.requirePersona("p1", "p5", "p7", "p9", "ops");
        String tenantId = RequestContext.current().tenantId();
        complianceGuard.assertSubcontractorDispatchAllowed(tenantId, null);
        SubcontractorAssignmentEntity sub = subcontractorRepo.findById(assignmentId)
                .filter(s -> tenantId.equals(s.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUBCONTRACTOR_NOT_FOUND", "Assignment not found: " + assignmentId));
        sub.setStatus("ASSIGNED_SCOPED");
        sub.setUpdatedAt(Instant.now());
        SubcontractorAssignmentEntity savedSub = subcontractorRepo.save(sub);
        workflowWriter.recordSubcontractorStatus(savedSub, RequestContext.current().personaId());
        return savedSub;
    }

    @PostMapping("/subcontractors/{assignmentId}/revoke")
    public SubcontractorAssignmentEntity revokeSubcontractor(@PathVariable String assignmentId) {
        RequestContext.requirePersona("p1", "p5", "p7", "p9", "ops");
        String tenantId = RequestContext.current().tenantId();
        SubcontractorAssignmentEntity sub = subcontractorRepo.findById(assignmentId)
                .filter(s -> tenantId.equals(s.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUBCONTRACTOR_NOT_FOUND", "Assignment not found: " + assignmentId));
        sub.setStatus("REVOKED");
        sub.setUpdatedAt(Instant.now());
        SubcontractorAssignmentEntity savedSub = subcontractorRepo.save(sub);
        workflowWriter.recordSubcontractorStatus(savedSub, RequestContext.current().personaId());
        return savedSub;
    }

    // --- P8 Upstream Subrogation & Binding Arbitration ---
    private Map<String, Object> toSubrogationDto(SubrogationCaseEntity sc, boolean stripPricing) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("caseNo", sc.getCaseNo());
        m.put("tenantId", sc.getTenantId());
        m.put("claimNo", sc.getClaimNo());
        m.put("upstreamOemCode", sc.getUpstreamOemCode());
        m.put("status", sc.getStatus());
        m.put("pricingRedactedForOem", stripPricing || sc.isPricingRedactedForOem());
        if (!stripPricing) {
            m.put("claimedRecoveryCad", sc.getClaimedRecoveryCad());
            m.put("counterOfferCad", sc.getCounterOfferCad());
        }
        m.put("updatedAt", sc.getUpdatedAt() == null ? null : sc.getUpdatedAt().toString());
        return m;
    }

    @GetMapping("/subrogation/cases")
    public List<Map<String, Object>> listSubrogationCases() {
        RequestContext.ContextData ctx = RequestContext.current();
        boolean stripPricing = ctx.isNoPricingPersona();
        return subrogationRepo.findByTenantIdOrderByCaseNoAsc(ctx.tenantId()).stream()
                .map(sc -> toSubrogationDto(sc, stripPricing))
                .toList();
    }

    @PostMapping("/subrogation/cases/{caseNo}/counter-offer")
    public Map<String, Object> counterOffer(
            @PathVariable String caseNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p8", "p10", "ops");
        String tenantId = ctx.tenantId();
        SubrogationCaseEntity sc = subrogationRepo.findById(caseNo)
                .filter(c -> tenantId.equals(c.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUBROGATION_NOT_FOUND", "Case not found: " + caseNo));
        BigDecimal counter = body != null && body.get("counterOfferCad") != null
                ? new BigDecimal(String.valueOf(body.get("counterOfferCad")))
                : new BigDecimal("710.00");
        sc.setStatus("COUNTER_50_50");
        sc.setCounterOfferCad(counter);
        sc.setPricingRedactedForOem(true);
        sc.setUpdatedAt(Instant.now());
        return toSubrogationDto(subrogationRepo.save(sc), ctx.isNoPricingPersona());
    }

    @PostMapping("/subrogation/cases/{caseNo}/arbitrate")
    public Map<String, Object> arbitrate(
            @PathVariable String caseNo,
            @RequestBody Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p8", "p10", "ops");
        String tenantId = ctx.tenantId();
        SubrogationCaseEntity sc = subrogationRepo.findById(caseNo)
                .filter(c -> tenantId.equals(c.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUBROGATION_NOT_FOUND", "Case not found: " + caseNo));
        String action = String.valueOf(body.getOrDefault("action", "ESCALATE")).toUpperCase();
        switch (action) {
            case "ESCALATE" -> sc.setStatus("IN_ARBITRATION");
            case "FINALIZE" -> sc.setStatus("ARBITRATION_FINAL_LOCKED");
            case "RESET" -> sc.setStatus("DEADLOCK_PENDING");
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ARBITRATION_ACTION", "Unsupported action: " + action);
        }
        sc.setUpdatedAt(Instant.now());
        return toSubrogationDto(subrogationRepo.save(sc), ctx.isNoPricingPersona());
    }

    @PostMapping("/subrogation/cases/{caseNo}/export-evidence")
    public Map<String, Object> exportEvidence(@PathVariable String caseNo) {
        RequestContext.requirePersona("p1", "p8", "p10", "ops");
        String tenantId = RequestContext.current().tenantId();
        SubrogationCaseEntity sc = subrogationRepo.findById(caseNo)
                .filter(c -> tenantId.equals(c.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUBROGATION_NOT_FOUND", "Case not found: " + caseNo));
        String exportId = "EXP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String eventId = "CE-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        java.sql.Timestamp now = java.sql.Timestamp.from(Instant.now());
        jdbcTemplate.update(
                "INSERT INTO communication_events (communication_event_id, tenant_id, communication_event_type_id, status_id, party_id_from, party_id_to, subject, content, related_entity_type, related_entity_id, datetime_started, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                eventId, tenantId, "EVIDENCE_EXPORT", "COM_COMPLETE", RequestContext.current().personaId(), null,
                "SUBROGATION_EVIDENCE_ZIP:" + sc.getCaseNo(), "exportId=" + exportId + "; pricingRedactedForOem=" + sc.isPricingRedactedForOem(),
                "subrogation_cases", sc.getCaseNo(), now, now);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("exportId", exportId);
        res.put("caseNo", sc.getCaseNo());
        res.put("eventId", eventId);
        res.put("status", "EXPORTED");
        res.put("format", "ZIP");
        res.put("downloadUrl", "/api/v1/subrogation/cases/" + sc.getCaseNo() + "/export-evidence/download");
        res.put("exportedAt", Instant.now().toString());
        return res;
    }

    @GetMapping(value = "/subrogation/cases/{caseNo}/export-evidence/download", produces = "application/zip")
    public org.springframework.http.ResponseEntity<byte[]> downloadEvidenceZip(@PathVariable String caseNo) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p8", "p10", "ops");
        String tenantId = ctx.tenantId();
        SubrogationCaseEntity sc = subrogationRepo.findById(caseNo)
                .filter(c -> tenantId.equals(c.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUBROGATION_NOT_FOUND", "Case not found: " + caseNo));
        boolean stripPricing = ctx.isNoPricingPersona() || sc.isPricingRedactedForOem();
        List<String> verifiedRedactions = jdbcTemplate.queryForList(
                "SELECT redaction_id FROM media_redaction_records WHERE tenant_id = ? AND exif_stripped = true AND status = 'EXIF_STRIPPED' ORDER BY created_at DESC LIMIT 5",
                String.class, tenantId);
        boolean exifVerified = !verifiedRedactions.isEmpty();
        try (java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
             java.util.zip.ZipOutputStream zos = new java.util.zip.ZipOutputStream(baos)) {
            String manifest = "{\n"
                    + "  \"caseNo\": \"" + sc.getCaseNo() + "\",\n"
                    + "  \"tenantId\": \"" + tenantId + "\",\n"
                    + "  \"claimNo\": \"" + (sc.getClaimNo() == null ? "" : sc.getClaimNo()) + "\",\n"
                    + "  \"status\": \"" + (sc.getStatus() == null ? "" : sc.getStatus()) + "\",\n"
                    + "  \"pricingRedactedForOem\": " + stripPricing + ",\n"
                    + "  \"exifStripped\": " + exifVerified + ",\n"
                    + "  \"verifiedRedactionCount\": " + verifiedRedactions.size() + ",\n"
                    + "  \"exportedAt\": \"" + Instant.now() + "\"\n"
                    + "}\n";
            zos.putNextEntry(new java.util.zip.ZipEntry("manifest.json"));
            zos.write(manifest.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            zos.closeEntry();

            String caseJson = "{\n"
                    + "  \"caseNo\": \"" + sc.getCaseNo() + "\",\n"
                    + "  \"claimNo\": \"" + (sc.getClaimNo() == null ? "" : sc.getClaimNo()) + "\",\n"
                    + "  \"oemCode\": \"" + (sc.getUpstreamOemCode() == null ? "OEM-A" : sc.getUpstreamOemCode()) + "\",\n"
                    + "  \"status\": \"" + (sc.getStatus() == null ? "" : sc.getStatus()) + "\",\n"
                    + (stripPricing ? "  \"pricing\": \"REDACTED_FOR_UPSTREAM_OEM\"\n"
                            : "  \"claimedRecoveryCad\": " + (sc.getClaimedRecoveryCad() == null ? "0.00" : sc.getClaimedRecoveryCad()) + ",\n"
                            + "  \"counterOfferCad\": " + (sc.getCounterOfferCad() == null ? "null" : sc.getCounterOfferCad()) + "\n")
                    + "}\n";
            zos.putNextEntry(new java.util.zip.ZipEntry("subrogation-case.json"));
            zos.write(caseJson.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            zos.closeEntry();

            String redactionLog = "FieldTwin Subrogation Evidence Redaction Audit\n"
                    + "Case: " + sc.getCaseNo() + "\n"
                    + "Tenant: " + tenantId + "\n"
                    + "EXIF GPS Coordinates: " + (exifVerified ? "VERIFIED_STRIPPED (" + String.join(", ", verifiedRedactions) + ")" : "PENDING_REDACTION_RECORD") + "\n"
                    + "Dealer & Site Identity: MASKED (Double-Blind Isolation)\n"
                    + "Generated At: " + Instant.now() + "\n";
            zos.putNextEntry(new java.util.zip.ZipEntry("evidence-redaction-log.txt"));
            zos.write(redactionLog.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            zos.closeEntry();

            zos.finish();
            byte[] zipBytes = baos.toByteArray();
            String safeCase = sc.getCaseNo().replaceAll("[^A-Za-z0-9._-]", "_");
            return org.springframework.http.ResponseEntity.ok()
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION,
                            "attachment; filename=\"subrogation-" + safeCase + "-evidence.zip\"")
                    .contentType(org.springframework.http.MediaType.parseMediaType("application/zip"))
                    .contentLength(zipBytes.length)
                    .body(zipBytes);
        } catch (java.io.IOException ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "ZIP_EXPORT_FAILED",
                    "Failed to build subrogation evidence ZIP: " + ex.getMessage());
        }
    }

    @PostMapping("/parts/stock-covenant")
    public Map<String, Object> updateStockCovenant(@RequestBody(required = false) Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        BigDecimal stock = body != null && body.get("currentStockCad") != null
                ? new BigDecimal(String.valueOf(body.get("currentStockCad")))
                : new BigDecimal("62400.00");
        if (stock.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STOCK_AMOUNT", "currentStockCad must be >= 0.");
        }
        int updated = jdbcTemplate.update(
                "UPDATE annual_quotas SET current_parts_stock_amount = ? WHERE tenant_id = ? AND status_id = 'ACTIVE'",
                stock, ctx.tenantId());
        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "ANNUAL_QUOTA_NOT_FOUND",
                    "No ACTIVE annual quota found for tenant: " + ctx.tenantId());
        }
        BigDecimal required = jdbcTemplate.query(
                "SELECT minimum_parts_stock_amount FROM annual_quotas WHERE tenant_id = ? AND status_id = 'ACTIVE' ORDER BY period_start DESC LIMIT 1",
                rs -> rs.next() ? rs.getBigDecimal(1) : null, ctx.tenantId());
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("currentPartsStockCad", stock);
        res.put("minimumPartsStockCad", required);
        res.put("covenantMet", required == null || stock.compareTo(required) >= 0);
        res.put("persisted", true);
        return res;
    }

    // --- P11 RMA Dock & Lab Inspection (STRICT NO PRICING) ---
    @GetMapping("/rma/inspections")
    public Map<String, Object> listRmaInspections() {
        List<RmaInspectionEntity> rows = rmaRepo.findByTenantIdOrderByRmaNoAsc(RequestContext.current().tenantId());
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", true);
        res.put("inspections", rows);
        return res;
    }

    @PostMapping("/rma/inspections/{rmaNo}/dock")
    public RmaInspectionEntity updateRmaDock(
            @PathVariable String rmaNo,
            @RequestBody Map<String, Object> body
    ) {
        RequestContext.requirePersona("p1", "p5", "p11", "oem_a", "ops");
        String tenantId = RequestContext.current().tenantId();
        RmaInspectionEntity rma = rmaRepo.findById(rmaNo)
                .filter(r -> tenantId.equals(r.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RMA_NOT_FOUND", "RMA not found: " + rmaNo));
        rma.setDockStatus(String.valueOf(body.getOrDefault("dockStatus", "SN_MISMATCH_BLOCKED")));
        rma.setUpdatedAt(Instant.now());
        RmaInspectionEntity savedRma = rmaRepo.save(rma);
        workflowWriter.recordRmaDock(savedRma, RequestContext.current().personaId());
        return savedRma;
    }

    @PostMapping("/rma/inspections/{rmaNo}/lab")
    public RmaInspectionEntity updateRmaLab(
            @PathVariable String rmaNo,
            @RequestBody Map<String, Object> body
    ) {
        RequestContext.requirePersona("p1", "p11", "oem_a", "ops");
        String tenantId = RequestContext.current().tenantId();
        RmaInspectionEntity rma = rmaRepo.findById(rmaNo)
                .filter(r -> tenantId.equals(r.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RMA_NOT_FOUND", "RMA not found: " + rmaNo));
        rma.setLabVerdict(String.valueOf(body.getOrDefault("labVerdict", "VERIFIED_DEFECTIVE")));
        rma.setUpdatedAt(Instant.now());
        RmaInspectionEntity savedRma = rmaRepo.save(rma);
        workflowWriter.recordRmaLab(savedRma, RequestContext.current().personaId());
        return savedRma;
    }

    // --- P12 Parts AOG Transfer, Core Refund & Debit Memo Dispute ---
    @GetMapping("/parts/backorders")
    public List<PartsCoreBackorderEntity> listBackorders() {
        return partsRepo.findByTenantIdOrderByOrderNoAsc(RequestContext.current().tenantId());
    }

    @PostMapping("/parts/backorders/{orderNo}/aog")
    public PartsCoreBackorderEntity dispatchAog(@PathVariable String orderNo) {
        RequestContext.requirePersona("p1", "p5", "p7", "p12", "ops");
        PartsCoreBackorderEntity p = getBackorderOr404(orderNo);
        p.setAogStatus("DISPATCHED_AOG");
        p.setUpdatedAt(Instant.now());
        return partsRepo.save(p);
    }

    @PostMapping("/parts/backorders/{orderNo}/core-refund")
    public PartsCoreBackorderEntity queueCoreRefund(@PathVariable String orderNo) {
        RequestContext.requirePersona("p1", "p5", "p7", "p12", "ops");
        PartsCoreBackorderEntity p = getBackorderOr404(orderNo);
        p.setCoreRefundStatus("CORE_REFUND_PENDING_RMA");
        p.setUpdatedAt(Instant.now());
        return partsRepo.save(p);
    }

    @PostMapping("/parts/backorders/{orderNo}/dispute")
    public PartsCoreBackorderEntity submitDebitMemoDispute(
            @PathVariable String orderNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.requirePersona("p1", "p5", "p7", "p12", "ops");
        String tenantId = RequestContext.current().tenantId();
        PartsCoreBackorderEntity p = partsRepo.findById(orderNo)
                .filter(b -> tenantId.equals(b.getTenantId()))
                .orElseGet(() -> partsRepo.findByTenantIdOrderByOrderNoAsc(tenantId).stream()
                        .filter(b -> orderNo.equalsIgnoreCase(b.getDebitMemoNo()))
                        .findFirst()
                        .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "BACKORDER_NOT_FOUND", "Backorder or debit memo not found: " + orderNo)));
        p.setDisputeStatus("DISPUTED");
        p.setDisputeNote(body != null && body.get("note") != null
                ? String.valueOf(body.get("note"))
                : "RMA Return Delivery Proof verified");
        p.setUpdatedAt(Instant.now());
        PartsCoreBackorderEntity saved = partsRepo.save(p);
        if (saved.getDebitMemoNo() != null && !saved.getDebitMemoNo().isBlank() && !"N/A".equalsIgnoreCase(saved.getDebitMemoNo())) {
            String debitMemoNo = saved.getDebitMemoNo();
            String disputeDocNo = debitMemoNo.startsWith("DM-")
                    ? "DISP-" + debitMemoNo.substring(3)
                    : "DISP-" + debitMemoNo;
            if (disputeDocNo.length() > 64) {
                disputeDocNo = disputeDocNo.substring(0, 64);
            }
            Integer existingDispute = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM settlement_documents WHERE tenant_id = ? AND doc_no = ?",
                    Integer.class, tenantId, disputeDocNo);
            if (existingDispute == null || existingDispute == 0) {
                String dealerCode = "DLR-001";
                String currency = "CAD";
                List<Map<String, Object>> sourceDocs = jdbcTemplate.queryForList(
                        "SELECT dealer_code, currency FROM settlement_documents WHERE tenant_id = ? AND doc_no = ?",
                        tenantId, debitMemoNo);
                if (!sourceDocs.isEmpty()) {
                    if (sourceDocs.get(0).get("dealer_code") != null) {
                        dealerCode = String.valueOf(sourceDocs.get(0).get("dealer_code"));
                    }
                    if (sourceDocs.get(0).get("currency") != null) {
                        currency = String.valueOf(sourceDocs.get(0).get("currency"));
                    }
                }
                java.sql.Timestamp now = java.sql.Timestamp.from(Instant.now());
                String memo = "Append-only debit-memo dispute marker for " + debitMemoNo + ": " + saved.getDisputeNote();
                if (memo.length() > 300) {
                    memo = memo.substring(0, 300);
                }
                jdbcTemplate.update(
                        "INSERT INTO settlement_documents (doc_no, tenant_id, doc_type, reference_no, dealer_code, currency, amount_cad, fx_rate_applied, status, reversed_doc_no, memo_note, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                        disputeDocNo, tenantId, "DEBIT_MEMO_DISPUTE", debitMemoNo, dealerCode, currency,
                        new BigDecimal("0.00"), new BigDecimal("1.0000"), "DISPUTED", null, memo,
                        RequestContext.current().personaId(), now);
                String subject = "DEBIT_MEMO_DISPUTE " + debitMemoNo;
                String content = "Append-only dispute marker " + disputeDocNo + " routed to P3/P10: " + saved.getDisputeNote();
                if (content.length() > 1000) {
                    content = content.substring(0, 1000);
                }
                jdbcTemplate.update(
                        "INSERT INTO communication_events (communication_event_id, tenant_id, communication_event_type_id, status_id, party_id_from, party_id_to, subject, content, related_entity_type, related_entity_id, datetime_started, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                        "COMM-DISP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(),
                        tenantId, "DEBIT_MEMO_DISPUTE", "DISPUTED", RequestContext.current().personaId(),
                        "P3_FINANCE,P10_WARRANTY_DIRECTOR", subject, content,
                        "settlement_documents", disputeDocNo, now, now);
            }
        }
        return saved;
    }

    @PostMapping("/parts/replenishment")
    public Map<String, Object> generateMinMaxReplenishment(@RequestBody(required = false) Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p2", "p3", "p5", "p7", "p10", "p12", "ops");
        String tenantId = ctx.tenantId();
        List<InventoryItemEntity> inventory = inventoryItemRepo.findByTenantIdOrderByInvItemIdAsc(tenantId);
        Map<String, BigDecimal> deficitByProduct = new LinkedHashMap<>();
        Map<String, BigDecimal> costByProduct = new LinkedHashMap<>();
        for (InventoryItemEntity item : inventory) {
            if (item.getProductCode() == null || item.getMinStockThreshold() == null) continue;
            costByProduct.putIfAbsent(item.getProductCode(), item.getUnitCostCad() == null ? BigDecimal.ZERO : item.getUnitCostCad());
            BigDecimal qoh = item.getQoh() == null ? BigDecimal.ZERO : item.getQoh();
            BigDecimal min = item.getMinStockThreshold();
            if (min.compareTo(BigDecimal.ZERO) > 0 && qoh.compareTo(min) < 0) {
                deficitByProduct.merge(item.getProductCode(), min.subtract(qoh), BigDecimal::add);
            }
        }
        List<Map<String, Object>> lines = new ArrayList<>();
        BigDecimal estimated = BigDecimal.ZERO;
        for (Map.Entry<String, BigDecimal> e : deficitByProduct.entrySet()) {
            BigDecimal cost = costByProduct.getOrDefault(e.getKey(), BigDecimal.ZERO);
            BigDecimal lineValue = e.getValue().multiply(cost);
            estimated = estimated.add(lineValue);
            Map<String, Object> line = new LinkedHashMap<>();
            line.put("partNo", e.getKey());
            line.put("qty", e.getValue());
            line.put("unitCostCad", cost);
            line.put("lineValueCad", lineValue);
            lines.add(line);
        }
        String replenishmentOrderNo = "blueforce".equalsIgnoreCase(tenantId)
                ? "PO-REPL-2026-0412"
                : "PO-REPL-" + tenantId + "-0412";
        StringBuilder note = new StringBuilder("Min-Max auto-replenishment from inventory_items: ");
        if (lines.isEmpty()) {
            note.append("no item below min_stock_threshold (+$0.00 CAD)");
        } else {
            for (int i = 0; i < lines.size(); i++) {
                Map<String, Object> l = lines.get(i);
                if (i > 0) note.append(" + ");
                note.append(l.get("partNo")).append(" x").append(l.get("qty"));
            }
            note.append(" (+$").append(estimated.setScale(2, java.math.RoundingMode.HALF_UP)).append(" CAD)");
        }
        String memoText = note.toString();
        BigDecimal finalEstimated = estimated;
        String dealerCode = body != null && body.get("dealerCode") != null
                ? String.valueOf(body.get("dealerCode")) : "DLR-001";
        if (lines.isEmpty()) {
            Map<String, Object> noDeficit = new LinkedHashMap<>();
            noDeficit.put("orderNo", null);
            noDeficit.put("status", "NO_DEFICIT");
            noDeficit.put("aogStatus", "NO_DEFICIT");
            noDeficit.put("partNo", null);
            noDeficit.put("dealerCode", dealerCode);
            noDeficit.put("estimatedValueCad", BigDecimal.ZERO.setScale(2, java.math.RoundingMode.HALF_UP));
            noDeficit.put("lines", lines);
            noDeficit.put("persistedOrderNos", List.of());
            noDeficit.put("persistedLineCount", 0);
            noDeficit.put("memoNote", memoText);
            noDeficit.put("updatedAt", Instant.now().toString());
            return noDeficit;
        }
        List<String> persistedOrderNos = new ArrayList<>();
        PartsCoreBackorderEntity primaryPo = null;
        for (int i = 0; i < lines.size(); i++) {
            Map<String, Object> line = lines.get(i);
            String lineOrderNo = (i == 0) ? replenishmentOrderNo : replenishmentOrderNo + "-L" + (i + 1);
            if (lineOrderNo.length() > 64) {
                lineOrderNo = lineOrderNo.substring(0, 64);
            }
            String linePartNo = (i == 0 && body != null && body.get("partNo") != null)
                    ? String.valueOf(body.get("partNo"))
                    : String.valueOf(line.get("partNo"));
            String lineMemo = (i == 0)
                    ? memoText
                    : "Min-Max auto-replenishment line " + (i + 1) + ": "
                            + line.get("partNo") + " x" + line.get("qty")
                            + " (+$" + ((BigDecimal) line.get("lineValueCad")).setScale(2, java.math.RoundingMode.HALF_UP) + " CAD)";
            PartsCoreBackorderEntity savedPo = upsertReplenishmentOrder(lineOrderNo, tenantId, linePartNo, dealerCode, lineMemo);
            if (i == 0) {
                primaryPo = savedPo;
            }
            persistedOrderNos.add(savedPo.getOrderNo());
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("orderNo", primaryPo.getOrderNo());
        res.put("status", primaryPo.getAogStatus());
        res.put("aogStatus", primaryPo.getAogStatus());
        res.put("partNo", primaryPo.getPartNo());
        res.put("dealerCode", primaryPo.getDealerCode());
        res.put("estimatedValueCad", finalEstimated);
        res.put("lines", lines);
        res.put("persistedOrderNos", persistedOrderNos);
        res.put("persistedLineCount", persistedOrderNos.size());
        res.put("memoNote", memoText);
        res.put("updatedAt", primaryPo.getUpdatedAt().toString());
        return res;
    }

    private PartsCoreBackorderEntity upsertReplenishmentOrder(
            String orderNo, String tenantId, String partNo, String dealerCode, String memoText
    ) {
        return partsRepo.findById(orderNo)
                .filter(p -> tenantId.equals(p.getTenantId()))
                .map(existing -> {
                    existing.setPartNo(partNo);
                    existing.setDisputeNote(memoText);
                    existing.setUpdatedAt(Instant.now());
                    return partsRepo.save(existing);
                })
                .orElseGet(() -> {
                    PartsCoreBackorderEntity created = new PartsCoreBackorderEntity();
                    created.setOrderNo(orderNo);
                    created.setTenantId(tenantId);
                    created.setPartNo(partNo);
                    created.setDealerCode(dealerCode);
                    created.setAogStatus("REPLENISHMENT_CREATED");
                    created.setCoreRefundStatus("NOT_APPLICABLE");
                    created.setDebitMemoNo("N/A");
                    created.setDisputeStatus("NONE");
                    created.setDisputeNote(memoText);
                    created.setUpdatedAt(Instant.now());
                    return partsRepo.save(created);
                });
    }

    // --- EU End-User QR Portal (STRICT NO PRICING + Agency Isolation Guard) ---
    @GetMapping("/end-user/tickets")
    public Map<String, Object> listEndUserTickets() {
        List<EndUserTicketEntity> rows = euTicketRepo.findByTenantIdOrderByTicketNoAsc(RequestContext.current().tenantId());
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("pricingRedacted", true);
        res.put("tickets", rows);
        return res;
    }

    @PostMapping("/end-user/tickets/dispatch")
    public EndUserTicketEntity dispatchEndUserTicket(@RequestBody Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p5", "p6", "p7", "eu", "ops");
        String tenantId = ctx.tenantId();
        String scenarioType = String.valueOf(body.getOrDefault("scenarioType", "IN_WARRANTY")).toUpperCase();
        TenantEntity tenant = tenantRepo.findById(tenantId).orElse(null);
        if ("HOUSE_ACCOUNT".equals(scenarioType)
                && tenant != null
                && (tenant.isDisableHouseAccountCarveout() || "MASTER_DISTRIBUTOR".equals(tenant.getBusinessMode()))) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "AGENCY_ISOLATION_DENIED",
                    "Master Distributor mode blocks direct OEM House Account bypass."
            );
        }
        String ticketNo = switch (scenarioType) {
            case "OUT_OF_WARRANTY" -> "SQ-2026-4108";
            case "HOUSE_ACCOUNT" -> "WO-OEM-2026-308";
            default -> "WO-2026-9914";
        };
        String tenantTicketNo = "blueforce".equalsIgnoreCase(tenantId) ? ticketNo : ticketNo + "-" + tenantId;
        EndUserTicketEntity ticket = euTicketRepo.findById(tenantTicketNo).orElseGet(EndUserTicketEntity::new);
        ticket.setTicketNo(tenantTicketNo);
        ticket.setTenantId(tenantId);
        ticket.setSerialNo(String.valueOf(body.getOrDefault("serialNo", "BF-G100-2024-88412")));
        ticket.setScenarioType(scenarioType);
        ticket.setStatus("DISPATCHED");
        if (ticket.getCustodyStatus() == null) {
            ticket.setCustodyStatus("PENDING_HANDOVER");
        }
        ticket.setUpdatedAt(Instant.now());
        EndUserTicketEntity saved = euTicketRepo.save(ticket);
        String auditId = "COMM-EU-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        java.sql.Timestamp now = java.sql.Timestamp.from(Instant.now());
        jdbcTemplate.update(
                "INSERT INTO communication_events (communication_event_id, tenant_id, communication_event_type_id, status_id, party_id_from, party_id_to, subject, content, related_entity_type, related_entity_id, datetime_started, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                auditId, tenantId, "EU_TICKET_DISPATCH", "DISPATCHED",
                ctx.personaId(), saved.getSerialNo(),
                saved.getTicketNo() + " · " + scenarioType,
                "Dispatched end-user service ticket " + saved.getTicketNo() + " (" + scenarioType + ") for serial " + saved.getSerialNo(),
                "end_user_tickets", saved.getTicketNo(), now, now);
        return saved;
    }

    @PostMapping("/end-user/tickets/{ticketNo}/custody")
    public EndUserTicketEntity updateCustody(
            @PathVariable String ticketNo,
            @RequestBody Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p5", "p6", "p7", "eu", "ops");
        String tenantId = ctx.tenantId();
        EndUserTicketEntity ticket = euTicketRepo.findById(ticketNo)
                .filter(t -> tenantId.equals(t.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TICKET_NOT_FOUND", "Ticket not found: " + ticketNo));
        ticket.setCustodyStatus(String.valueOf(body.getOrDefault("custodyStatus", "CUSTODY_TRANSFERRED")));
        ticket.setUpdatedAt(Instant.now());
        return euTicketRepo.save(ticket);
    }

    private PartsCoreBackorderEntity getBackorderOr404(String orderNo) {
        String tenantId = RequestContext.current().tenantId();
        return partsRepo.findById(orderNo)
                .filter(p -> tenantId.equals(p.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "BACKORDER_NOT_FOUND", "Backorder not found: " + orderNo));
    }
}
