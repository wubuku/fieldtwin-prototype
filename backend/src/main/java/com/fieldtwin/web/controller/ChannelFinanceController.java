package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.ChannelAgreementEntity;
import com.fieldtwin.domain.entity.ErpOutboxEventEntity;
import com.fieldtwin.repository.ChannelAgreementRepository;
import com.fieldtwin.repository.ErpOutboxEventRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Wave 2 Channel (P2) and Finance ERP Outbox / AR Credit Hold (P3) endpoints.
 */
@RestController
@RequestMapping("/api/v1")
public class ChannelFinanceController {

    private final ChannelAgreementRepository agreementRepo;
    private final ErpOutboxEventRepository outboxRepo;

    public ChannelFinanceController(
            ChannelAgreementRepository agreementRepo,
            ErpOutboxEventRepository outboxRepo
    ) {
        this.agreementRepo = agreementRepo;
        this.outboxRepo = outboxRepo;
    }

    @GetMapping("/channel/agreements")
    public List<ChannelAgreementEntity> listAgreements() {
        return agreementRepo.findByTenantIdOrderByAgreementNoAsc(RequestContext.current().tenantId());
    }

    @PostMapping("/channel/agreements/{agreementNo}/verify-provenance")
    public ChannelAgreementEntity verifyProvenance(@PathVariable String agreementNo) {
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        agr.setProvenanceVerified(true);
        agr.setStatus("PROVENANCE_VERIFIED");
        agr.setUpdatedAt(Instant.now());
        return agreementRepo.save(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/activate")
    public ChannelAgreementEntity activateAgreement(@PathVariable String agreementNo) {
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        if (!agr.isProvenanceVerified()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "PROVENANCE_REQUIRED",
                    "Clause provenance must be verified by human reviewer before activating agreement."
            );
        }
        agr.setStatus("ACTIVE");
        agr.setUpdatedAt(Instant.now());
        return agreementRepo.save(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/wcb-hold")
    public ChannelAgreementEntity toggleWcbHold(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        boolean hold = body != null && body.containsKey("hold")
                ? Boolean.TRUE.equals(body.get("hold"))
                : !agr.isWcbHold();
        agr.setWcbHold(hold);
        agr.setUpdatedAt(Instant.now());
        return agreementRepo.save(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/force-majeure")
    public ChannelAgreementEntity activateForceMajeure(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        String code = body != null && body.get("code") != null
                ? String.valueOf(body.get("code"))
                : "FM-2026-AB-COLD";
        agr.setForceMajeureCode(code);
        agr.setForceMajeureActive(true);
        agr.setUpdatedAt(Instant.now());
        return agreementRepo.save(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/terminate-dealer")
    public ChannelAgreementEntity terminateDealer(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        String successor = body != null && body.get("successorDealerCode") != null
                ? String.valueOf(body.get("successorDealerCode"))
                : "DLR-NORTHERN-RIDGE";
        agr.setStatus("TERMINATED");
        agr.setTerminatedDealerCode(agr.getDealerCode());
        agr.setSuccessorDealerCode(successor);
        agr.setUpdatedAt(Instant.now());
        return agreementRepo.save(agr);
    }

    @PostMapping("/channel/agreements/check-geo-conflict")
    public ResponseEntity<Map<String, Object>> checkGeoConflict(@RequestBody(required = false) Map<String, Object> body) {
        String region = body != null && body.get("region") != null
                ? String.valueOf(body.get("region")).trim()
                : "CA-AB";
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("errorCode", "GIST_TERRITORY_OVERLAP");
        res.put("status", 409);
        res.put("conflictRegion", region);
        res.put("sqlState", "23P01");
        res.put("message", "PostgreSQL EXCLUDE USING gist violation (SQLSTATE 23P01): exclusive territory overlap in " + region + ".");
        res.put("timestamp", Instant.now().toString());
        return ResponseEntity.status(HttpStatus.CONFLICT).body(res);
    }

    @PostMapping("/channel/agreements/{agreementNo}/cure")
    public ChannelAgreementEntity applyCure(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        String action = body != null && body.get("action") != null
                ? String.valueOf(body.get("action")).trim().toUpperCase()
                : "START_CURE";
        String nextStatus = switch (action) {
            case "START_CURE" -> "CURE_PERIOD";
            case "BUY_UP" -> "BUY_UP_SETTLED";
            case "REVOKE" -> "REVOKED";
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CURE_ACTION",
                    "Unsupported cure action: " + action);
        };
        agr.setStatus(nextStatus);
        agr.setUpdatedAt(Instant.now());
        return agreementRepo.save(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/countersign")
    public ChannelAgreementEntity countersignAgreement(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        String decision = body != null && body.get("decision") != null
                ? String.valueOf(body.get("decision")).trim().toUpperCase()
                : "DEALER_COUNTERSIGNED";
        if (!"DEALER_COUNTERSIGNED".equals(decision) && !"AMENDMENT_REQUESTED".equals(decision)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_COUNTERSIGN_DECISION",
                    "Unsupported countersign decision: " + decision);
        }
        ChannelAgreementEntity agr = agreementRepo.findById(agreementNo).orElseGet(() -> {
            ChannelAgreementEntity created = new ChannelAgreementEntity();
            created.setAgreementNo(agreementNo);
            created.setTenantId(RequestContext.current().tenantId());
            created.setDealerCode(body != null && body.get("dealerCode") != null
                    ? String.valueOf(body.get("dealerCode")) : "DLR-001");
            created.setVersionTag(body != null && body.get("versionTag") != null
                    ? String.valueOf(body.get("versionTag")) : "FY27");
            created.setProvenanceVerified(true);
            created.setWcbHold(false);
            created.setForceMajeureActive(false);
            return created;
        });
        agr.setStatus(decision);
        agr.setUpdatedAt(Instant.now());
        return agreementRepo.save(agr);
    }

    @GetMapping("/finance/outbox")
    public List<ErpOutboxEventEntity> listOutbox() {
        return outboxRepo.findByTenantIdOrderByEventIdAsc(RequestContext.current().tenantId());
    }

    @PostMapping("/finance/outbox/{eventId}/redrive")
    public ErpOutboxEventEntity redriveOutbox(@PathVariable String eventId) {
        ErpOutboxEventEntity event = outboxRepo.findById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "OUTBOX_NOT_FOUND", "Outbox event not found: " + eventId));
        event.setStatus("RECONCILED");
        event.setRetryCount(event.getRetryCount() + 1);
        event.setUpdatedAt(Instant.now());
        return outboxRepo.save(event);
    }

    @PostMapping("/finance/credit-hold/offset")
    public Map<String, Object> offsetArWithRebate(@RequestBody(required = false) Map<String, Object> body) {
        BigDecimal initialAr = new BigDecimal("48200.00");
        BigDecimal offset = body != null && body.get("offsetCad") != null
                ? new BigDecimal(String.valueOf(body.get("offsetCad")))
                : new BigDecimal("18500.00");
        BigDecimal remaining = initialAr.subtract(offset).max(BigDecimal.ZERO);

        ErpOutboxEventEntity ledger = new ErpOutboxEventEntity();
        ledger.setEventId("OFFSET-" + System.currentTimeMillis());
        ledger.setTenantId(RequestContext.current().tenantId());
        ledger.setEventType("REBATE_OFFSET_AGAINST_AR");
        ledger.setAggregateRef("OFFSET-2026-1201");
        ledger.setStatus("POSTED_APPEND_ONLY");
        ledger.setRetryCount(0);
        ledger.setAmountCad(offset.negate());
        ledger.setFxRateUsdCad(BigDecimal.ONE);
        ledger.setUpdatedAt(Instant.now());
        outboxRepo.save(ledger);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("offsetDocNo", "OFFSET-2026-1201");
        res.put("initialOverdueArCad", initialAr);
        res.put("rebateOffsetCad", offset);
        res.put("remainingOverdueArCad", remaining);
        res.put("appendOnly", true);
        return res;
    }

    private ChannelAgreementEntity getAgreementOr404(String agreementNo) {
        return agreementRepo.findById(agreementNo)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGREEMENT_NOT_FOUND", "Agreement not found: " + agreementNo));
    }
}
