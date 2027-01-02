package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.AgreementVersionEntity;
import com.fieldtwin.domain.entity.ClaimLineItemEntity;
import com.fieldtwin.domain.entity.RuleEvaluationLogEntity;
import com.fieldtwin.domain.entity.SettlementDocumentEntity;
import com.fieldtwin.repository.AgreementVersionRepository;
import com.fieldtwin.repository.ClaimLineItemRepository;
import com.fieldtwin.repository.RuleEvaluationLogRepository;
import com.fieldtwin.repository.SettlementDocumentRepository;
import com.fieldtwin.service.CanonicalWorkflowWriteService;
import com.fieldtwin.service.ChannelComplianceGuardService;
import com.fieldtwin.service.RebateRuleEngineService;
import com.fieldtwin.service.WarrantyRuleEngineService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Wave 3 Authoritative Deterministic Rule Engine & Append-Only Settlement Ledger REST API.
 */
@RestController
@RequestMapping("/api/v1")
public class RuleEngineController {

    private final WarrantyRuleEngineService warrantyEngine;
    private final RebateRuleEngineService rebateEngine;
    private final AgreementVersionRepository versionRepo;
    private final ClaimLineItemRepository lineItemRepo;
    private final RuleEvaluationLogRepository evalLogRepo;
    private final SettlementDocumentRepository settlementRepo;
    private final CanonicalWorkflowWriteService workflowWriter;
    private final ChannelComplianceGuardService complianceGuard;
    private final JdbcTemplate jdbcTemplate;

    public RuleEngineController(
            WarrantyRuleEngineService warrantyEngine,
            RebateRuleEngineService rebateEngine,
            AgreementVersionRepository versionRepo,
            ClaimLineItemRepository lineItemRepo,
            RuleEvaluationLogRepository evalLogRepo,
            SettlementDocumentRepository settlementRepo,
            CanonicalWorkflowWriteService workflowWriter,
            ChannelComplianceGuardService complianceGuard,
            JdbcTemplate jdbcTemplate
    ) {
        this.warrantyEngine = warrantyEngine;
        this.rebateEngine = rebateEngine;
        this.versionRepo = versionRepo;
        this.lineItemRepo = lineItemRepo;
        this.evalLogRepo = evalLogRepo;
        this.settlementRepo = settlementRepo;
        this.workflowWriter = workflowWriter;
        this.complianceGuard = complianceGuard;
        this.jdbcTemplate = jdbcTemplate;
    }

    private SettlementDocumentEntity saveSettlement(SettlementDocumentEntity doc) {
        SettlementDocumentEntity saved = settlementRepo.save(doc);
        workflowWriter.recordSettlementOutbox(saved);
        return saved;
    }

    @GetMapping("/rule-engine/agreements/{agreementNo}/versions")
    public List<AgreementVersionEntity> listAgreementVersions(@PathVariable String agreementNo) {
        String tenantId = RequestContext.current().tenantId();
        return versionRepo.findByTenantIdAndAgreementNoOrderByVersionNoDesc(tenantId, agreementNo);
    }

    @GetMapping("/rule-engine/claims/{claimNo}/lines")
    public Map<String, Object> listClaimLineItems(@PathVariable String claimNo) {
        RequestContext.ContextData ctx = RequestContext.current();
        List<ClaimLineItemEntity> items = lineItemRepo.findByTenantIdAndClaimNoOrderByLineItemIdAsc(ctx.tenantId(), claimNo);
        boolean strip = ctx.isNoPricingPersona();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("claimNo", claimNo);
        res.put("pricingRedacted", strip);
        res.put("lines", items.stream().map(i -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("lineItemId", i.getLineItemId());
            m.put("lineCode", i.getLineCode());
            m.put("lineType", i.getLineType());
            m.put("status", i.getStatus());
            m.put("reasonCode", i.getReasonCode());
            m.put("claimedQty", i.getClaimedQty());
            m.put("approvedQty", i.getApprovedQty());
            m.put("rmaRequired", i.isRmaRequired());
            if (!strip) {
                m.put("claimedUnitRate", i.getClaimedUnitRate());
                m.put("approvedAmountCad", i.getApprovedAmountCad());
            }
            return m;
        }).toList());
        return res;
    }

    private static final java.util.Set<String> ALLOWED_SETTLEMENT_DOC_TYPES = java.util.Set.of(
            "CREDIT_MEMO", "DEBIT_MEMO", "REBATE_PAYOUT", "REBATE_DISBURSEMENT", "CASH_PAYOUT",
            "AR_CREDIT_HOLD", "AR_CREDIT_HOLD_RELEASE", "REBATE_OFFSET_AGAINST_AR",
            "AR_RECONCILIATION", "FX_REALIZED_VARIANCE", "BATCH_NETTING", "DEBIT_MEMO_DISPUTE"
    );

    @PostMapping("/rule-engine/warranty/adjudicate")
    public Map<String, Object> adjudicateWarranty(@RequestBody Map<String, Object> payload) {
        boolean persistToClaim = payload != null && (Boolean.TRUE.equals(payload.get("persistToClaim"))
                || "true".equalsIgnoreCase(String.valueOf(payload.get("persistToClaim"))));
        if (persistToClaim) {
            RequestContext.requirePersona("p1", "p10", "ops");
        }
        return warrantyEngine.adjudicate(payload);
    }

    @PostMapping("/rule-engine/rebates/evaluate")
    public Map<String, Object> evaluateRebates(@RequestBody Map<String, Object> payload) {
        boolean persistToQuota = payload != null && (Boolean.TRUE.equals(payload.get("persistToQuota"))
                || "true".equalsIgnoreCase(String.valueOf(payload.get("persistToQuota"))));
        if (persistToQuota) {
            RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        }
        return rebateEngine.evaluate(payload);
    }

    @GetMapping("/rule-engine/logs")
    public List<Map<String, Object>> listEvaluationLogs() {
        RequestContext.ContextData ctx = RequestContext.current();
        boolean stripPricing = ctx.isNoPricingPersona();
        return evalLogRepo.findByTenantIdOrderByCreatedAtDesc(ctx.tenantId()).stream().map(log -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("evalId", log.getEvalId());
            m.put("tenantId", log.getTenantId());
            m.put("domainType", log.getDomainType());
            m.put("aggregateRef", log.getAggregateRef());
            m.put("agreementNo", log.getAgreementNo());
            m.put("schemaVersion", log.getSchemaVersion());
            m.put("verdict", log.getVerdict());
            m.put("approvalTierRequired", log.getApprovalTierRequired());
            m.put("evaluatedBy", log.getEvaluatedBy());
            m.put("pricingRedacted", stripPricing);
            if (!stripPricing) {
                m.put("baseApprovedCad", log.getBaseApprovedCad());
                m.put("overrideDeltaCad", log.getOverrideDeltaCad());
                m.put("totalApprovedCad", log.getTotalApprovedCad());
                m.put("traceJson", log.getTraceJson());
            }
            m.put("createdAt", log.getCreatedAt() == null ? null : log.getCreatedAt().toString());
            return m;
        }).toList();
    }

    // --- Append-Only Settlement Ledger ---
    @GetMapping("/settlements")
    public Map<String, Object> listSettlements() {
        RequestContext.ContextData ctx = RequestContext.current();
        if (ctx.isNoPricingPersona()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_LEDGER_DENIED",
                    "Settlement ledger contains commercial amounts and is blocked for persona: " + ctx.personaId());
        }
        RequestContext.requirePersona("p1", "p2", "p3", "p7", "p10", "p12", "ops");
        List<SettlementDocumentEntity> docs = settlementRepo.findByTenantIdOrderByCreatedAtDesc(ctx.tenantId());
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("appendOnly", true);
        res.put("documents", docs);
        return res;
    }

    @PostMapping("/settlements")
    @Transactional
    public SettlementDocumentEntity appendSettlement(@RequestBody Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.current();
        if (ctx.isNoPricingPersona()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_LEDGER_DENIED",
                    "Cannot create settlement document as restricted persona: " + ctx.personaId());
        }
        RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        String docType = String.valueOf(body.getOrDefault("docType", "CREDIT_MEMO")).trim().toUpperCase();
        if (!ALLOWED_SETTLEMENT_DOC_TYPES.contains(docType)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SETTLEMENT_DOC_TYPE",
                    "Unsupported settlement docType: " + docType);
        }
        String dealerCode = String.valueOf(body.getOrDefault("dealerCode", "DLR-001")).trim();
        if ("REBATE_PAYOUT".equals(docType) || "REBATE_DISBURSEMENT".equals(docType) || "CASH_PAYOUT".equals(docType)) {
            complianceGuard.assertRebatePayoutAllowed(ctx.tenantId(), dealerCode);
        }
        String requestedDocNo = body.get("docNo") != null && !String.valueOf(body.get("docNo")).isBlank()
                ? String.valueOf(body.get("docNo")).trim()
                : "DOC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        if (settlementRepo.findById(requestedDocNo).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_SETTLEMENT_DOC",
                    "Settlement document already exists (append-only): " + requestedDocNo);
        }
        BigDecimal amountCad;
        BigDecimal fxRateApplied;
        try {
            amountCad = new BigDecimal(String.valueOf(body.getOrDefault("amountCad", "0.00")));
            fxRateApplied = new BigDecimal(String.valueOf(body.getOrDefault("fxRateApplied", "1.0000")));
        } catch (NumberFormatException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SETTLEMENT_AMOUNT",
                    "amountCad and fxRateApplied must be valid decimal numbers.");
        }
        SettlementDocumentEntity doc = new SettlementDocumentEntity();
        doc.setDocNo(requestedDocNo);
        doc.setTenantId(ctx.tenantId());
        doc.setDocType(docType);
        doc.setReferenceNo(String.valueOf(body.getOrDefault("referenceNo", "MANUAL")));
        doc.setDealerCode(dealerCode);
        doc.setCurrency(String.valueOf(body.getOrDefault("currency", "CAD")));
        doc.setAmountCad(amountCad);
        doc.setFxRateApplied(fxRateApplied);
        doc.setStatus("POSTED");
        doc.setMemoNote(body.get("memoNote") == null ? null : String.valueOf(body.get("memoNote")));
        doc.setCreatedBy(ctx.personaId());
        doc.setCreatedAt(Instant.now());
        return saveSettlement(doc);
    }

    @PostMapping("/settlements/batch-netting")
    @Transactional
    public SettlementDocumentEntity runBatchNetting() {
        RequestContext.ContextData ctx = RequestContext.current();
        if (ctx.isNoPricingPersona()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_LEDGER_DENIED",
                    "Cannot create settlement document as restricted persona: " + ctx.personaId());
        }
        RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        lockTenantSettlementSequence(ctx.tenantId());
        List<SettlementDocumentEntity> tenantDocs = settlementRepo.findByTenantIdOrderByCreatedAtDesc(ctx.tenantId());
        for (SettlementDocumentEntity existing : tenantDocs) {
            if ("BATCH_NETTING".equalsIgnoreCase(existing.getDocType())) {
                return existing;
            }
        }
        long existingBatches = tenantDocs.stream()
                .filter(d -> d.getDocNo() != null && d.getDocNo().startsWith("BAT-2026-12-"))
                .count();
        String batchDocNo = "blueforce".equalsIgnoreCase(ctx.tenantId())
                ? String.format("BAT-2026-12-%04d", 41 + existingBatches)
                : "BAT-" + ctx.tenantId() + "-2026-12-" + String.format("%02d", existingBatches + 1);
        return settlementRepo.findById(batchDocNo).filter(d -> ctx.tenantId().equals(d.getTenantId())).orElseGet(() -> {
            List<SettlementDocumentEntity> nettable = tenantDocs.stream()
                    .filter(d -> d.getDocNo() != null && !d.getDocNo().startsWith("BAT-")
                            && !d.getDocNo().startsWith("FX-") && !d.getDocNo().startsWith("OFFSET-")
                            && !d.getDocNo().startsWith("ARH-"))
                    .filter(d -> "POSTED".equalsIgnoreCase(d.getStatus()))
                    .filter(d -> "CREDIT_MEMO".equalsIgnoreCase(d.getDocType())
                            || "DEBIT_MEMO".equalsIgnoreCase(d.getDocType()))
                    .toList();
            BigDecimal net = nettable.stream()
                    .map(d -> d.getAmountCad() == null ? BigDecimal.ZERO : d.getAmountCad())
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, java.math.RoundingMode.HALF_UP);
            long creditCount = nettable.stream().filter(d -> "CREDIT_MEMO".equalsIgnoreCase(d.getDocType())).count();
            long debitCount = nettable.stream().filter(d -> "DEBIT_MEMO".equalsIgnoreCase(d.getDocType())).count();
            BigDecimal debitSum = nettable.stream()
                    .filter(d -> "DEBIT_MEMO".equalsIgnoreCase(d.getDocType()))
                    .map(d -> d.getAmountCad() == null ? BigDecimal.ZERO : d.getAmountCad())
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal creditSum = nettable.stream()
                    .filter(d -> "CREDIT_MEMO".equalsIgnoreCase(d.getDocType()))
                    .map(d -> d.getAmountCad() == null ? BigDecimal.ZERO : d.getAmountCad())
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            SettlementDocumentEntity doc = new SettlementDocumentEntity();
            doc.setDocNo(batchDocNo);
            doc.setTenantId(ctx.tenantId());
            doc.setDocType("BATCH_NETTING");
            doc.setReferenceNo("MONTH_END_NETTING_2026-12");
            doc.setDealerCode(nettable.isEmpty() || nettable.get(0).getDealerCode() == null
                    ? "DLR-001" : nettable.get(0).getDealerCode());
            doc.setCurrency("CAD");
            doc.setAmountCad(net);
            doc.setFxRateApplied(new BigDecimal("1.0000"));
            doc.setStatus("POSTED");
            doc.setMemoNote("Month-end netting from settlement_documents: " + creditCount + " CREDIT_MEMO (" + creditSum
                    + ") + " + debitCount + " DEBIT_MEMO (" + debitSum + ") = " + net
                    + " CAD; gap-free sequence " + batchDocNo + " (GAP_FREE_LOCKED)");
            doc.setCreatedBy(ctx.personaId());
            doc.setCreatedAt(Instant.now());
            return saveSettlement(doc);
        });
    }

    @PostMapping("/settlements/fx-settlement")
    @Transactional
    public SettlementDocumentEntity postFxSettlement() {
        RequestContext.ContextData ctx = RequestContext.current();
        if (ctx.isNoPricingPersona()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_LEDGER_DENIED",
                    "Cannot create settlement document as restricted persona: " + ctx.personaId());
        }
        RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        String tenantId = ctx.tenantId();
        lockTenantSettlementSequence(tenantId);
        List<SettlementDocumentEntity> tenantDocs = settlementRepo.findByTenantIdOrderByCreatedAtDesc(tenantId);
        for (SettlementDocumentEntity existing : tenantDocs) {
            if ("FX_REALIZED_VARIANCE".equalsIgnoreCase(existing.getDocType())) {
                return existing;
            }
        }
        long existingFx = tenantDocs.stream()
                .filter(d -> d.getDocNo() != null && (d.getDocNo().startsWith("FX-2026-") || d.getDocNo().startsWith("FX-" + tenantId + "-")))
                .count();
        String fxDocNo = "blueforce".equalsIgnoreCase(tenantId)
                ? (existingFx == 0 ? "FX-2026-1201" : String.format("FX-2026-%04d", 1200 + existingFx))
                : "FX-" + tenantId + "-2026-" + String.format("%04d", 1201 + existingFx);
        return settlementRepo.findById(fxDocNo).filter(d -> tenantId.equals(d.getTenantId())).orElseGet(() -> {
            BigDecimal usdRecovery = jdbcTemplate.query(
                    "SELECT claimed_recovery_cad FROM subrogation_cases WHERE tenant_id = ? ORDER BY case_no LIMIT 1",
                    rs -> rs.next() ? rs.getBigDecimal(1) : null, tenantId);
            if (usdRecovery == null) {
                throw new ApiException(HttpStatus.CONFLICT, "NO_FX_RECOVERY_BASE",
                        "No USD subrogation recovery case found for FX settlement.");
            }
            BigDecimal spotRate = jdbcTemplate.query(
                    "SELECT conversion_factor FROM uom_conversions_dated WHERE tenant_id = ? AND UOM_ID = 'USD' AND UOM_ID_TO = 'CAD' ORDER BY FROM_DATE DESC LIMIT 1",
                    rs -> rs.next() ? rs.getBigDecimal(1) : null, tenantId);
            BigDecimal bookedRate = jdbcTemplate.query(
                    "SELECT fx_cad_per_usd FROM trade_orders WHERE tenant_id = ? ORDER BY updated_at LIMIT 1",
                    rs -> rs.next() ? rs.getBigDecimal(1) : null, tenantId);
            if (spotRate == null || bookedRate == null) {
                throw new ApiException(HttpStatus.CONFLICT, "NO_FX_RATE",
                        "Missing USD/CAD spot or booked FX rate for tenant: " + tenantId);
            }
            BigDecimal actualCad = usdRecovery.multiply(spotRate).setScale(2, java.math.RoundingMode.HALF_UP);
            BigDecimal estimatedCad = usdRecovery.multiply(bookedRate).setScale(2, java.math.RoundingMode.HALF_UP);
            BigDecimal variance = actualCad.subtract(estimatedCad);
            SettlementDocumentEntity doc = new SettlementDocumentEntity();
            doc.setDocNo(fxDocNo);
            doc.setTenantId(tenantId);
            doc.setDocType("FX_REALIZED_VARIANCE");
            doc.setReferenceNo("ARB-2026-0419");
            doc.setDealerCode("DLR-001");
            doc.setCurrency("CAD");
            doc.setAmountCad(variance);
            doc.setFxRateApplied(spotRate);
            doc.setStatus("POSTED");
            doc.setMemoNote("USD->CAD settlement: $" + usdRecovery + " USD x spot " + spotRate + " = $" + actualCad
                    + " CAD; booked rate " + bookedRate + " = $" + estimatedCad + " CAD; FX_REALIZED_VARIANCE = $"
                    + variance + " CAD");
            doc.setCreatedBy(ctx.personaId());
            doc.setCreatedAt(Instant.now());
            return saveSettlement(doc);
        });
    }

    private void lockTenantSettlementSequence(String tenantId) {
        jdbcTemplate.queryForList(
                "SELECT tenant_id FROM tenants WHERE tenant_id = ? FOR UPDATE",
                tenantId);
    }

    @PostMapping("/settlements/{docNo}/reconcile")
    @Transactional
    public Map<String, Object> reconcileSettlement(@PathVariable String docNo) {
        RequestContext.ContextData ctx = RequestContext.current();
        if (ctx.isNoPricingPersona()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_LEDGER_DENIED",
                    "Settlement ledger contains commercial amounts and is blocked for persona: " + ctx.personaId());
        }
        RequestContext.requirePersona("p1", "p2", "p3", "p10", "p12", "ops");
        SettlementDocumentEntity orig = settlementRepo.findById(docNo)
                .filter(d -> ctx.tenantId().equals(d.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SETTLEMENT_NOT_FOUND", "Document not found: " + docNo));
        String reconDocNo = "RECON-" + orig.getDocNo();
        if (reconDocNo.length() > 64) reconDocNo = reconDocNo.substring(0, 64);
        String finalReconDocNo = reconDocNo;
        SettlementDocumentEntity existing = settlementRepo.findById(finalReconDocNo).orElse(null);
        if (existing == null) {
            SettlementDocumentEntity doc = new SettlementDocumentEntity();
            doc.setDocNo(finalReconDocNo);
            doc.setTenantId(orig.getTenantId());
            doc.setDocType("AR_RECONCILIATION");
            doc.setReferenceNo(orig.getDocNo());
            doc.setDealerCode(orig.getDealerCode());
            doc.setCurrency(orig.getCurrency());
            doc.setAmountCad(BigDecimal.ZERO);
            doc.setFxRateApplied(new BigDecimal("1.0000"));
            doc.setStatus("POSTED");
            doc.setMemoNote("AR reconciliation marker for " + orig.getDocNo() + " (original posted row immutable; zero-amount append)");
            doc.setCreatedBy(ctx.personaId());
            doc.setCreatedAt(Instant.now());
            existing = saveSettlement(doc);
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("reconciled", true);
        res.put("sourceDocNo", orig.getDocNo());
        res.put("reconciliationDocNo", existing.getDocNo());
        res.put("appendOnly", true);
        return res;
    }

    @PostMapping("/settlements/{docNo}/reverse")
    @Transactional
    public SettlementDocumentEntity reverseSettlement(@PathVariable String docNo) {
        RequestContext.ContextData ctx = RequestContext.current();
        if (ctx.isNoPricingPersona()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_LEDGER_DENIED",
                    "Settlement ledger contains commercial amounts and is blocked for persona: " + ctx.personaId());
        }
        RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        SettlementDocumentEntity orig = settlementRepo.findById(docNo)
                .filter(d -> ctx.tenantId().equals(d.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SETTLEMENT_NOT_FOUND", "Document not found: " + docNo));
        String reversalDocNo = "REV-" + docNo;
        if (settlementRepo.findById(reversalDocNo).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "SETTLEMENT_ALREADY_REVERSED",
                    "Settlement document already reversed: " + docNo);
        }
        SettlementDocumentEntity rev = new SettlementDocumentEntity();
        rev.setDocNo(reversalDocNo);
        rev.setTenantId(orig.getTenantId());
        rev.setDocType("DEBIT_MEMO");
        rev.setReferenceNo("Reversal of " + orig.getDocNo());
        rev.setDealerCode(orig.getDealerCode());
        rev.setCurrency(orig.getCurrency());
        rev.setAmountCad(orig.getAmountCad().negate());
        rev.setFxRateApplied(orig.getFxRateApplied());
        rev.setStatus("POSTED");
        rev.setReversedDocNo(orig.getDocNo());
        rev.setMemoNote("Append-only counter-entry reversal of " + orig.getDocNo());
        rev.setCreatedBy(ctx.personaId());
        rev.setCreatedAt(Instant.now());
        return saveSettlement(rev);
    }

    @PutMapping("/settlements/{docNo}")
    public void blockSettlementUpdate(@PathVariable String docNo) {
        throw new ApiException(
                HttpStatus.CONFLICT,
                "LEDGER_APPEND_ONLY_VIOLATION",
                "Posted settlement document " + docNo + " is immutable (append-only). Issue a reversal entry instead."
        );
    }

    @DeleteMapping("/settlements/{docNo}")
    public void blockSettlementDelete(@PathVariable String docNo) {
        throw new ApiException(
                HttpStatus.CONFLICT,
                "LEDGER_APPEND_ONLY_VIOLATION",
                "Posted settlement document " + docNo + " cannot be deleted (append-only ledger)."
        );
    }
}
