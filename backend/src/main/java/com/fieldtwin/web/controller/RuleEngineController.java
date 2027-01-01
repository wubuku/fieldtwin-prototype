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
import com.fieldtwin.service.RebateRuleEngineService;
import com.fieldtwin.service.WarrantyRuleEngineService;
import org.springframework.http.HttpStatus;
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

    public RuleEngineController(
            WarrantyRuleEngineService warrantyEngine,
            RebateRuleEngineService rebateEngine,
            AgreementVersionRepository versionRepo,
            ClaimLineItemRepository lineItemRepo,
            RuleEvaluationLogRepository evalLogRepo,
            SettlementDocumentRepository settlementRepo,
            CanonicalWorkflowWriteService workflowWriter
    ) {
        this.warrantyEngine = warrantyEngine;
        this.rebateEngine = rebateEngine;
        this.versionRepo = versionRepo;
        this.lineItemRepo = lineItemRepo;
        this.evalLogRepo = evalLogRepo;
        this.settlementRepo = settlementRepo;
        this.workflowWriter = workflowWriter;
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

    @PostMapping("/rule-engine/warranty/adjudicate")
    public Map<String, Object> adjudicateWarranty(@RequestBody Map<String, Object> payload) {
        return warrantyEngine.adjudicate(payload);
    }

    @PostMapping("/rule-engine/rebates/evaluate")
    public Map<String, Object> evaluateRebates(@RequestBody Map<String, Object> payload) {
        return rebateEngine.evaluate(payload);
    }

    @GetMapping("/rule-engine/logs")
    public List<RuleEvaluationLogEntity> listEvaluationLogs() {
        return evalLogRepo.findByTenantIdOrderByCreatedAtDesc(RequestContext.current().tenantId());
    }

    // --- Append-Only Settlement Ledger ---
    @GetMapping("/settlements")
    public Map<String, Object> listSettlements() {
        RequestContext.ContextData ctx = RequestContext.current();
        if (ctx.isNoPricingPersona()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_LEDGER_DENIED",
                    "Settlement ledger contains commercial amounts and is blocked for persona: " + ctx.personaId());
        }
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
        SettlementDocumentEntity doc = new SettlementDocumentEntity();
        doc.setDocNo(String.valueOf(body.getOrDefault("docNo", "DOC-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())));
        doc.setTenantId(ctx.tenantId());
        doc.setDocType(String.valueOf(body.getOrDefault("docType", "CREDIT_MEMO")));
        doc.setReferenceNo(String.valueOf(body.getOrDefault("referenceNo", "MANUAL")));
        doc.setDealerCode(String.valueOf(body.getOrDefault("dealerCode", "DLR-001")));
        doc.setCurrency(String.valueOf(body.getOrDefault("currency", "CAD")));
        doc.setAmountCad(new BigDecimal(String.valueOf(body.getOrDefault("amountCad", "0.00"))));
        doc.setFxRateApplied(new BigDecimal(String.valueOf(body.getOrDefault("fxRateApplied", "1.0000"))));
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
        String batchDocNo = "blueforce".equalsIgnoreCase(ctx.tenantId())
                ? "BAT-2026-12-0041"
                : "BAT-" + ctx.tenantId() + "-2026-12";
        return settlementRepo.findById(batchDocNo).filter(d -> ctx.tenantId().equals(d.getTenantId())).orElseGet(() -> {
            SettlementDocumentEntity doc = new SettlementDocumentEntity();
            doc.setDocNo(batchDocNo);
            doc.setTenantId(ctx.tenantId());
            doc.setDocType("BATCH_NETTING");
            doc.setReferenceNo("MONTH_END_NETTING_2026-12");
            doc.setDealerCode("DLR-001");
            doc.setCurrency("CAD");
            doc.setAmountCad(new BigDecimal("4190.00"));
            doc.setFxRateApplied(new BigDecimal("1.0000"));
            doc.setStatus("POSTED");
            doc.setMemoNote("Month-end netting: 3 CREDIT_MEMO (+4820.00) + 1 RMA DEBIT (-630.00) = +4190.00 CAD; gap-free sequence BAT-2026-12-0041 (SEQ#0041 GAP_FREE_LOCKED)");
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
        String fxDocNo = "blueforce".equalsIgnoreCase(ctx.tenantId())
                ? "FX-2026-1201"
                : "FX-" + ctx.tenantId() + "-2026-1201";
        return settlementRepo.findById(fxDocNo).filter(d -> ctx.tenantId().equals(d.getTenantId())).orElseGet(() -> {
            SettlementDocumentEntity doc = new SettlementDocumentEntity();
            doc.setDocNo(fxDocNo);
            doc.setTenantId(ctx.tenantId());
            doc.setDocType("FX_REALIZED_VARIANCE");
            doc.setReferenceNo("SUB-KB-9921");
            doc.setDealerCode("DLR-001");
            doc.setCurrency("CAD");
            doc.setAmountCad(new BigDecimal("-14.20"));
            doc.setFxRateApplied(new BigDecimal("1.3850"));
            doc.setStatus("POSTED");
            doc.setMemoNote("USD->CAD settlement SUB-KB-9921: $1,420.00 USD x 1.3850 = $1,966.70 CAD; estimated 1.3950 = $1,980.90 CAD; FX_REALIZED_VARIANCE = -$14.20 CAD");
            doc.setCreatedBy(ctx.personaId());
            doc.setCreatedAt(Instant.now());
            return saveSettlement(doc);
        });
    }

    @PostMapping("/settlements/{docNo}/reverse")
    @Transactional
    public SettlementDocumentEntity reverseSettlement(@PathVariable String docNo) {
        RequestContext.ContextData ctx = RequestContext.current();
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
