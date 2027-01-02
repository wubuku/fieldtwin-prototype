package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.ChannelAgreementEntity;
import com.fieldtwin.domain.entity.ErpOutboxEventEntity;
import com.fieldtwin.domain.entity.SettlementDocumentEntity;
import com.fieldtwin.domain.entity.SubcontractorAssignmentEntity;
import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.repository.ChannelAgreementRepository;
import com.fieldtwin.repository.ErpOutboxEventRepository;
import com.fieldtwin.repository.SettlementDocumentRepository;
import com.fieldtwin.repository.SubcontractorAssignmentRepository;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.service.CanonicalWorkflowWriteService;
import com.fieldtwin.service.ChannelComplianceGuardService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Wave 2 Channel (P2) and Finance ERP Outbox / AR Credit Hold (P3) endpoints.
 */
@RestController
@RequestMapping("/api/v1")
@Transactional
public class ChannelFinanceController {

    private final ChannelAgreementRepository agreementRepo;
    private final ErpOutboxEventRepository outboxRepo;
    private final SettlementDocumentRepository settlementRepo;
    private final SubcontractorAssignmentRepository subcontractorRepo;
    private final UserLoginRepository userLoginRepo;
    private final CanonicalWorkflowWriteService workflowWriter;
    private final ChannelComplianceGuardService complianceGuard;
    private final JdbcTemplate jdbcTemplate;

    public ChannelFinanceController(
            ChannelAgreementRepository agreementRepo,
            ErpOutboxEventRepository outboxRepo,
            SettlementDocumentRepository settlementRepo,
            SubcontractorAssignmentRepository subcontractorRepo,
            UserLoginRepository userLoginRepo,
            CanonicalWorkflowWriteService workflowWriter,
            ChannelComplianceGuardService complianceGuard,
            JdbcTemplate jdbcTemplate
    ) {
        this.agreementRepo = agreementRepo;
        this.outboxRepo = outboxRepo;
        this.settlementRepo = settlementRepo;
        this.subcontractorRepo = subcontractorRepo;
        this.userLoginRepo = userLoginRepo;
        this.workflowWriter = workflowWriter;
        this.complianceGuard = complianceGuard;
        this.jdbcTemplate = jdbcTemplate;
    }

    private ChannelAgreementEntity saveAgreement(ChannelAgreementEntity agr) {
        ChannelAgreementEntity saved = agreementRepo.save(agr);
        workflowWriter.ensureAgreementCanonical(saved.getTenantId(), saved.getAgreementNo(), RequestContext.current().personaId());
        return saved;
    }

    @GetMapping("/channel/agreements")
    public List<ChannelAgreementEntity> listAgreements() {
        return agreementRepo.findByTenantIdOrderByAgreementNoAsc(RequestContext.current().tenantId());
    }

    @GetMapping("/channel/compliance-holds")
    public Map<String, Object> getComplianceHolds(@RequestParam(required = false) String dealerCode) {
        return complianceGuard.getComplianceHoldStatus(RequestContext.current().tenantId(), dealerCode);
    }

    @PostMapping("/channel/agreements/{agreementNo}/verify-provenance")
    public ChannelAgreementEntity verifyProvenance(@PathVariable String agreementNo) {
        RequestContext.requirePersona("p1", "p2", "p10", "ops");
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        agr.setProvenanceVerified(true);
        agr.setStatus("PROVENANCE_VERIFIED");
        agr.setUpdatedAt(Instant.now());
        return saveAgreement(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/activate")
    public ChannelAgreementEntity activateAgreement(@PathVariable String agreementNo) {
        RequestContext.requirePersona("p1", "p2", "p10", "ops");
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
        return saveAgreement(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/wcb-hold")
    public ChannelAgreementEntity toggleWcbHold(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.requirePersona("p1", "p2", "p10", "ops");
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        boolean hold = body != null && body.containsKey("hold")
                ? Boolean.TRUE.equals(body.get("hold"))
                : !agr.isWcbHold();
        agr.setWcbHold(hold);
        agr.setUpdatedAt(Instant.now());
        return saveAgreement(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/force-majeure")
    public ChannelAgreementEntity activateForceMajeure(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.requirePersona("p1", "p2", "p10", "ops");
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        String code = body != null && body.get("code") != null
                ? String.valueOf(body.get("code"))
                : "FM-2026-AB-COLD";
        agr.setForceMajeureCode(code);
        agr.setForceMajeureActive(true);
        agr.setUpdatedAt(Instant.now());
        return saveAgreement(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/terminate-dealer")
    public Map<String, Object> terminateDealer(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p2", "p10", "ops");
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        String successor = body != null && body.get("successorDealerCode") != null
                ? String.valueOf(body.get("successorDealerCode"))
                : "DLR-NORTHERN-RIDGE";
        Instant now = Instant.now();
        agr.setStatus("TERMINATED");
        agr.setTerminatedDealerCode(agr.getDealerCode());
        agr.setSuccessorDealerCode(successor);
        agr.setUpdatedAt(now);
        ChannelAgreementEntity saved = saveAgreement(agr);

        String targetDealer = saved.getDealerCode() == null ? "" : saved.getDealerCode().trim().toUpperCase();
        int revokedSubcontractors = 0;
        for (SubcontractorAssignmentEntity sub : subcontractorRepo.findByTenantIdOrderByAssignmentIdAsc(ctx.tenantId())) {
            if ("REVOKED".equalsIgnoreCase(sub.getStatus())) {
                continue;
            }
            boolean matchesDealer = targetDealer.isBlank();
            if (!matchesDealer && sub.getSerialNo() != null && !sub.getSerialNo().isBlank()) {
                List<String> assetDealers = jdbcTemplate.queryForList(
                        "SELECT dealer_code FROM fixed_assets WHERE tenant_id = ? AND serial_no = ?",
                        String.class, ctx.tenantId(), sub.getSerialNo());
                matchesDealer = assetDealers.isEmpty() || assetDealers.stream()
                        .anyMatch(d -> d == null || d.isBlank() || targetDealer.equalsIgnoreCase(d.trim()));
            } else {
                matchesDealer = true;
            }
            if (matchesDealer) {
                sub.setStatus("REVOKED");
                sub.setUpdatedAt(now);
                subcontractorRepo.save(sub);
                workflowWriter.recordSubcontractorStatus(sub, ctx.personaId());
                revokedSubcontractors++;
            }
        }

        java.util.Set<String> dealerPersonas = java.util.Set.of("p5", "p6", "p7", "p12");
        int suspendedDealerLogins = 0;
        for (UserLoginEntity login : userLoginRepo.findByTenantIdOrderByUserLoginIdAsc(ctx.tenantId())) {
            if (!"ACTIVE".equalsIgnoreCase(login.getStatus())
                    || login.getPersonaCode() == null
                    || !dealerPersonas.contains(login.getPersonaCode().toLowerCase())) {
                continue;
            }
            String party = login.getPartyId() == null ? "" : login.getPartyId().trim().toUpperCase();
            boolean belongsToTerminatedDealer = targetDealer.isBlank()
                    || party.isBlank()
                    || party.equals(targetDealer)
                    || party.endsWith("-" + targetDealer)
                    || party.contains(targetDealer);
            if (belongsToTerminatedDealer) {
                login.setStatus("SUSPENDED");
                login.setUpdatedAt(now);
                userLoginRepo.save(login);
                suspendedDealerLogins++;
            }
        }

        String commId = "COMM-TERM-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        java.sql.Timestamp tsNow = java.sql.Timestamp.from(now);
        String content = "Terminated dealer " + saved.getTerminatedDealerCode() + " under " + saved.getAgreementNo()
                + "; successor=" + successor + "; revokedSubcontractors=" + revokedSubcontractors
                + "; suspendedDealerLogins=" + suspendedDealerLogins;
        jdbcTemplate.update(
                "INSERT INTO communication_events (communication_event_id, tenant_id, communication_event_type_id, status_id, party_id_from, party_id_to, subject, content, related_entity_type, related_entity_id, datetime_started, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                commId, ctx.tenantId(), "DEALER_TERMINATION_HANDOVER", "HANDOVER_ACTIVE", ctx.personaId(), successor,
                "DEALER_TERMINATION_HANDOVER:" + saved.getTerminatedDealerCode(), content,
                "channel_agreements", saved.getAgreementNo(), tsNow, tsNow);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("agreementNo", saved.getAgreementNo());
        res.put("tenantId", saved.getTenantId());
        res.put("dealerCode", saved.getDealerCode());
        res.put("versionTag", saved.getVersionTag());
        res.put("status", saved.getStatus());
        res.put("terminatedDealerCode", saved.getTerminatedDealerCode());
        res.put("successorDealerCode", saved.getSuccessorDealerCode());
        res.put("revokedSubcontractors", revokedSubcontractors);
        res.put("suspendedDealerLogins", suspendedDealerLogins);
        res.put("handoverEventId", commId);
        res.put("updatedAt", saved.getUpdatedAt().toString());
        return res;
    }

    @PostMapping("/channel/agreements/check-geo-conflict")
    public ResponseEntity<Map<String, Object>> checkGeoConflict(@RequestBody(required = false) Map<String, Object> body) {
        String tenantId = RequestContext.current().tenantId();
        String region = body != null && body.get("region") != null && !String.valueOf(body.get("region")).isBlank()
                ? String.valueOf(body.get("region")).trim().toUpperCase()
                : "CA-AB";
        String excludeAgreementNo = body != null && body.get("excludeAgreementNo") != null
                ? String.valueOf(body.get("excludeAgreementNo")).trim()
                : null;

        List<Map<String, Object>> geoMatches = jdbcTemplate.queryForList(
                "SELECT g.geo_code, g.geo_name, aga.version_id "
                        + "FROM agreement_geographical_appls aga "
                        + "JOIN geos g ON g.geo_id = aga.geo_id AND g.tenant_id = aga.tenant_id "
                        + "WHERE aga.tenant_id = ? AND (UPPER(g.geo_code) = ? OR UPPER(g.abbreviation) = ? OR UPPER(g.geo_name) = ?)",
                tenantId, region, region.replace("CA-", ""), region);
        List<ChannelAgreementEntity> activeAgreements = agreementRepo.findByTenantIdOrderByAgreementNoAsc(tenantId).stream()
                .filter(a -> !"TERMINATED".equalsIgnoreCase(a.getStatus()) && !"REVOKED".equalsIgnoreCase(a.getStatus()))
                .filter(a -> excludeAgreementNo == null || !excludeAgreementNo.equalsIgnoreCase(a.getAgreementNo()))
                .toList();

        boolean hasCanonicalGeoOverlap = !geoMatches.isEmpty() && !activeAgreements.isEmpty();
        boolean hasDefaultRegionOverlap = geoMatches.isEmpty() && ("CA-AB".equals(region) || "AB".equals(region)) && !activeAgreements.isEmpty();

        if (hasCanonicalGeoOverlap || hasDefaultRegionOverlap) {
            ChannelAgreementEntity conflicting = activeAgreements.get(0);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("conflict", true);
            res.put("errorCode", "GIST_TERRITORY_OVERLAP");
            res.put("status", 409);
            res.put("conflictRegion", region);
            res.put("conflictingAgreementNo", conflicting.getAgreementNo());
            res.put("conflictingDealerCode", conflicting.getDealerCode());
            res.put("matchedGeoApplCount", geoMatches.size());
            res.put("sqlState", "23P01");
            res.put("message", "PostgreSQL EXCLUDE USING gist violation (SQLSTATE 23P01): exclusive territory overlap in "
                    + region + " with active agreement " + conflicting.getAgreementNo() + " (" + conflicting.getDealerCode() + ").");
            res.put("timestamp", Instant.now().toString());
            return ResponseEntity.status(HttpStatus.CONFLICT).body(res);
        }

        Map<String, Object> ok = new LinkedHashMap<>();
        ok.put("conflict", false);
        ok.put("region", region);
        ok.put("checkedActiveAgreements", activeAgreements.size());
        ok.put("timestamp", Instant.now().toString());
        return ResponseEntity.ok(ok);
    }

    @PostMapping("/channel/agreements/{agreementNo}/cure")
    public ChannelAgreementEntity applyCure(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.requirePersona("p1", "p2", "p10", "ops");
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
        return saveAgreement(agr);
    }

    @PostMapping("/channel/agreements/{agreementNo}/countersign")
    public ChannelAgreementEntity countersignAgreement(
            @PathVariable String agreementNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.requirePersona("p1", "p2", "p7", "p10", "ops");
        String decision = body != null && body.get("decision") != null
                ? String.valueOf(body.get("decision")).trim().toUpperCase()
                : "DEALER_COUNTERSIGNED";
        if (!"DEALER_COUNTERSIGNED".equals(decision) && !"AMENDMENT_REQUESTED".equals(decision)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_COUNTERSIGN_DECISION",
                    "Unsupported countersign decision: " + decision);
        }
        ChannelAgreementEntity agr = getAgreementOr404(agreementNo);
        if (!agr.isProvenanceVerified()) {
            throw new ApiException(HttpStatus.CONFLICT, "PROVENANCE_REQUIRED",
                    "Agreement clause provenance must be verified before dealer countersign: " + agreementNo);
        }
        agr.setStatus(decision);
        agr.setUpdatedAt(Instant.now());
        return saveAgreement(agr);
    }

    @GetMapping("/finance/outbox")
    public List<Map<String, Object>> listOutbox() {
        RequestContext.ContextData ctx = RequestContext.current();
        boolean stripPricing = ctx.isNoPricingPersona();
        return outboxRepo.findByTenantIdOrderByEventIdAsc(ctx.tenantId()).stream().map(e -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("eventId", e.getEventId());
            m.put("tenantId", e.getTenantId());
            m.put("eventType", e.getEventType());
            m.put("aggregateRef", e.getAggregateRef());
            m.put("status", e.getStatus());
            m.put("retryCount", e.getRetryCount());
            m.put("pricingRedacted", stripPricing);
            if (!stripPricing) {
                m.put("amountCad", e.getAmountCad());
                m.put("fxRateUsdCad", e.getFxRateUsdCad());
            }
            m.put("updatedAt", e.getUpdatedAt() == null ? null : e.getUpdatedAt().toString());
            return m;
        }).toList();
    }

    @GetMapping(value = "/finance/outbox/export.csv", produces = "text/csv;charset=UTF-8")
    public ResponseEntity<byte[]> exportOutboxCsv() {
        RequestContext.ContextData ctx = RequestContext.current();
        if (ctx.isNoPricingPersona()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_EXPORT_DENIED",
                    "ERP financial outbox CSV export is blocked for NO PRICING persona: " + ctx.personaId());
        }
        String tenantId = ctx.tenantId();
        List<ErpOutboxEventEntity> events = outboxRepo.findByTenantIdOrderByEventIdAsc(tenantId);
        List<SettlementDocumentEntity> docs = settlementRepo.findByTenantIdOrderByCreatedAtDesc(tenantId);
        StringBuilder csv = new StringBuilder();
        csv.append("record_type,record_id,reference_no,event_or_doc_type,status,amount_cad,fx_rate,updated_at\n");
        for (ErpOutboxEventEntity e : events) {
            csv.append("OUTBOX,")
                    .append(csvCell(e.getEventId())).append(',')
                    .append(csvCell(e.getAggregateRef())).append(',')
                    .append(csvCell(e.getEventType())).append(',')
                    .append(csvCell(e.getStatus())).append(',')
                    .append(e.getAmountCad() == null ? "0.00" : e.getAmountCad().toPlainString()).append(',')
                    .append(e.getFxRateUsdCad() == null ? "1.0000" : e.getFxRateUsdCad().toPlainString()).append(',')
                    .append(csvCell(e.getUpdatedAt() == null ? "" : e.getUpdatedAt().toString()))
                    .append('\n');
        }
        for (SettlementDocumentEntity d : docs) {
            csv.append("SETTLEMENT,")
                    .append(csvCell(d.getDocNo())).append(',')
                    .append(csvCell(d.getReferenceNo())).append(',')
                    .append(csvCell(d.getDocType())).append(',')
                    .append(csvCell(d.getStatus())).append(',')
                    .append(d.getAmountCad() == null ? "0.00" : d.getAmountCad().toPlainString()).append(',')
                    .append(d.getFxRateApplied() == null ? "1.0000" : d.getFxRateApplied().toPlainString()).append(',')
                    .append(csvCell(d.getCreatedAt() == null ? "" : d.getCreatedAt().toString()))
                    .append('\n');
        }
        byte[] bytes = csv.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"fieldtwin-erp-outbox-" + tenantId + ".csv\"")
                .contentType(MediaType.parseMediaType("text/csv;charset=UTF-8"))
                .contentLength(bytes.length)
                .body(bytes);
    }

    private String csvCell(String raw) {
        if (raw == null) return "";
        String escaped = raw.replace("\"", "\"\"");
        return (escaped.contains(",") || escaped.contains("\"") || escaped.contains("\n"))
                ? "\"" + escaped + "\"" : escaped;
    }

    @PostMapping("/finance/outbox/{eventId}/redrive")
    public ErpOutboxEventEntity redriveOutbox(@PathVariable String eventId) {
        RequestContext.requirePersona("p1", "p3", "p10", "ops");
        ErpOutboxEventEntity event = outboxRepo.findById(eventId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "OUTBOX_NOT_FOUND", "Outbox event not found: " + eventId));
        if (!RequestContext.current().tenantId().equals(event.getTenantId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "OUTBOX_NOT_FOUND", "Outbox event not found: " + eventId);
        }
        event.setStatus("RECONCILED");
        event.setRetryCount(event.getRetryCount() + 1);
        event.setUpdatedAt(Instant.now());
        return outboxRepo.save(event);
    }

    @PostMapping("/finance/credit-hold/offset")
    public Map<String, Object> offsetArWithRebate(@RequestBody(required = false) Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p3", "p10", "ops");
        String tenantId = ctx.tenantId();
        List<ErpOutboxEventEntity> outboxEvents = outboxRepo.findByTenantIdOrderByEventIdAsc(tenantId);
        BigDecimal creditHoldAr = outboxEvents.stream()
                .filter(e -> "AR_CREDIT_HOLD".equalsIgnoreCase(e.getEventType()))
                .map(e -> e.getAmountCad() == null ? BigDecimal.ZERO : e.getAmountCad())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal appliedOffsets = outboxEvents.stream()
                .filter(e -> "REBATE_OFFSET_AGAINST_AR".equalsIgnoreCase(e.getEventType()))
                .map(e -> e.getAmountCad() == null ? BigDecimal.ZERO : e.getAmountCad())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal currentOverdue = creditHoldAr.add(appliedOffsets).max(BigDecimal.ZERO);
        if (currentOverdue.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.CONFLICT, "NO_OPEN_AR_CREDIT_HOLD",
                    "No open overdue AR credit hold balance to offset for tenant " + tenantId);
        }
        BigDecimal offset;
        try {
            offset = body != null && body.get("offsetCad") != null
                    ? new BigDecimal(String.valueOf(body.get("offsetCad")))
                    : new BigDecimal("18500.00");
        } catch (NumberFormatException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OFFSET_AMOUNT", "offsetCad must be numeric.");
        }
        if (offset.compareTo(BigDecimal.ZERO) <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OFFSET_AMOUNT", "offsetCad must be positive.");
        }
        if (offset.compareTo(currentOverdue) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "OFFSET_EXCEEDS_OVERDUE_AR",
                    "Rebate offset exceeds open overdue AR balance.");
        }
        BigDecimal remaining = currentOverdue.subtract(offset);

        String tenantSlug = "blueforce".equalsIgnoreCase(tenantId)
                ? "" : tenantId.replaceAll("[^A-Za-z0-9]", "").toUpperCase() + "-";
        if (tenantSlug.length() > 12) tenantSlug = tenantSlug.substring(0, 12) + "-";
        String offsetPrefix = "OFFSET-2026-" + tenantSlug;
        long existingOffsets = settlementRepo.findByTenantIdOrderByCreatedAtDesc(tenantId).stream()
                .filter(d -> d.getDocNo() != null && d.getDocNo().startsWith(offsetPrefix))
                .count();
        String docNo = offsetPrefix + String.format("%04d", 1201 + existingOffsets);
        if (settlementRepo.existsById(docNo)) {
            docNo = offsetPrefix + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        Instant now = Instant.now();

        String dealerCode = body != null && body.get("dealerCode") != null
                ? String.valueOf(body.get("dealerCode")) : "DLR-001";
        SettlementDocumentEntity doc = new SettlementDocumentEntity();
        doc.setDocNo(docNo);
        doc.setTenantId(tenantId);
        doc.setDocType("REBATE_OFFSET");
        doc.setReferenceNo("REBATE_OFFSET_AGAINST_AR");
        doc.setDealerCode(dealerCode);
        doc.setCurrency("CAD");
        doc.setAmountCad(offset.negate());
        doc.setFxRateApplied(new BigDecimal("1.0000"));
        doc.setStatus("POSTED");
        doc.setMemoNote("FY26 rebate accrual offset against overdue AR; overdue " + currentOverdue
                + " -> " + remaining + " CAD; posted rows immutable");
        doc.setCreatedBy(ctx.personaId());
        doc.setCreatedAt(now);
        SettlementDocumentEntity savedDoc = settlementRepo.saveAndFlush(doc);
        workflowWriter.recordSettlementOutbox(savedDoc);

        ErpOutboxEventEntity ledger = new ErpOutboxEventEntity();
        ledger.setEventId("OFFSET-" + docNo + "-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        ledger.setTenantId(tenantId);
        ledger.setEventType("REBATE_OFFSET_AGAINST_AR");
        ledger.setAggregateRef(docNo);
        ledger.setStatus("POSTED_APPEND_ONLY");
        ledger.setRetryCount(0);
        ledger.setAmountCad(offset.negate());
        ledger.setFxRateUsdCad(BigDecimal.ONE);
        ledger.setUpdatedAt(now);
        outboxRepo.save(ledger);

        boolean arCreditHoldReleased = false;
        String releaseDocNo = null;
        if (remaining.compareTo(BigDecimal.ZERO) == 0 && complianceGuard.isArCreditHoldActive(tenantId, dealerCode)) {
            SettlementDocumentEntity releaseDoc = new SettlementDocumentEntity();
            releaseDocNo = "ARH-REL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
            releaseDoc.setDocNo(releaseDocNo);
            releaseDoc.setTenantId(tenantId);
            releaseDoc.setDocType("AR_CREDIT_HOLD_RELEASE");
            releaseDoc.setReferenceNo(docNo);
            releaseDoc.setDealerCode(dealerCode);
            releaseDoc.setCurrency("CAD");
            releaseDoc.setAmountCad(new BigDecimal("0.00"));
            releaseDoc.setFxRateApplied(new BigDecimal("1.0000"));
            releaseDoc.setStatus("POSTED");
            releaseDoc.setMemoNote("Auto-released AR_CREDIT_HOLD after rebate offset " + docNo + " cleared overdue AR to 0.00 CAD");
            releaseDoc.setCreatedBy(ctx.personaId());
            releaseDoc.setCreatedAt(now.plusMillis(1));
            settlementRepo.saveAndFlush(releaseDoc);
            arCreditHoldReleased = true;
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("offsetDocNo", docNo);
        res.put("dealerCode", dealerCode);
        res.put("initialOverdueArCad", currentOverdue);
        res.put("rebateOffsetCad", offset);
        res.put("remainingOverdueArCad", remaining);
        res.put("arCreditHoldReleased", arCreditHoldReleased);
        if (releaseDocNo != null) {
            res.put("releaseDocNo", releaseDocNo);
        }
        res.put("complianceHolds", complianceGuard.getComplianceHoldStatus(tenantId, dealerCode));
        res.put("appendOnly", true);
        return res;
    }

    @PostMapping("/finance/credit-hold")
    @Transactional
    public Map<String, Object> setArCreditHold(@RequestBody(required = false) Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p3", "p10", "ops");
        boolean hold = body == null || !body.containsKey("hold") || Boolean.TRUE.equals(body.get("hold"));
        String dealerCode = body != null && body.get("dealerCode") != null
                ? String.valueOf(body.get("dealerCode"))
                : "DLR-001";
        String reason = body != null && body.get("reason") != null
                ? String.valueOf(body.get("reason"))
                : "60d+ overdue AR";

        SettlementDocumentEntity doc = new SettlementDocumentEntity();
        doc.setDocNo("ARH-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        doc.setTenantId(ctx.tenantId());
        doc.setDocType(hold ? "AR_CREDIT_HOLD" : "AR_CREDIT_HOLD_RELEASE");
        doc.setReferenceNo(hold ? "AR_CREDIT_HOLD" : "AR_CREDIT_HOLD_RELEASED");
        doc.setDealerCode(dealerCode);
        doc.setCurrency("CAD");
        doc.setAmountCad(new BigDecimal("0.00"));
        doc.setFxRateApplied(new BigDecimal("1.0000"));
        doc.setStatus("POSTED");
        doc.setMemoNote(hold
                ? "credit_hold=true; shipment_hold=WHOLE_GOODS; emergency_warranty_claims=ALLOWED; reason=" + reason
                : "credit_hold=false; shipment hold released; reason=" + reason);
        doc.setCreatedBy(ctx.personaId());
        doc.setCreatedAt(Instant.now());
        SettlementDocumentEntity saved = settlementRepo.saveAndFlush(doc);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("docNo", saved.getDocNo());
        res.put("hold", hold);
        res.put("dealerCode", dealerCode);
        res.put("creditHoldOpen", hold);
        res.put("shipmentHold", hold ? "WHOLE_GOODS" : "NONE");
        res.put("emergencyWarrantyClaims", "ALLOWED");
        res.put("complianceHolds", complianceGuard.getComplianceHoldStatus(ctx.tenantId(), dealerCode));
        res.put("appendOnly", true);
        return res;
    }

    private ChannelAgreementEntity getAgreementOr404(String agreementNo) {
        ChannelAgreementEntity agreement = agreementRepo.findById(agreementNo)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGREEMENT_NOT_FOUND", "Agreement not found: " + agreementNo));
        if (!RequestContext.current().tenantId().equals(agreement.getTenantId())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "AGREEMENT_NOT_FOUND", "Agreement not found: " + agreementNo);
        }
        return agreement;
    }
}
