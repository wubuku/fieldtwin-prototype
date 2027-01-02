package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.MediaRedactionRecordEntity;
import com.fieldtwin.domain.entity.RlsSecurityAuditLogEntity;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import com.fieldtwin.repository.MediaRedactionRecordRepository;
import com.fieldtwin.repository.RlsSecurityAuditLogRepository;
import com.fieldtwin.repository.TelematicsAssetRepository;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.repository.WarrantyClaimRepository;
import com.fieldtwin.service.CanonicalDualWriteService;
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
import java.math.RoundingMode;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/warranty/claims")
public class WarrantyController {

    private static final BigDecimal FOUR_EYES_THRESHOLD_CAD = new BigDecimal("250.00");

    private final WarrantyClaimRepository claimRepository;
    private final TenantRepository tenantRepository;
    private final RlsSecurityAuditLogRepository auditLogRepository;
    private final MediaRedactionRecordRepository redactionRecordRepository;
    private final TelematicsAssetRepository assetRepository;
    private final CanonicalDualWriteService dualWriteService;
    private final CanonicalWorkflowWriteService workflowWriter;
    private final JdbcTemplate jdbcTemplate;

    public WarrantyController(
            WarrantyClaimRepository claimRepository,
            TenantRepository tenantRepository,
            RlsSecurityAuditLogRepository auditLogRepository,
            MediaRedactionRecordRepository redactionRecordRepository,
            TelematicsAssetRepository assetRepository,
            CanonicalDualWriteService dualWriteService,
            CanonicalWorkflowWriteService workflowWriter,
            JdbcTemplate jdbcTemplate
    ) {
        this.claimRepository = claimRepository;
        this.tenantRepository = tenantRepository;
        this.auditLogRepository = auditLogRepository;
        this.redactionRecordRepository = redactionRecordRepository;
        this.assetRepository = assetRepository;
        this.dualWriteService = dualWriteService;
        this.workflowWriter = workflowWriter;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping
    public Map<String, Object> listClaims() {
        RequestContext.ContextData ctx = RequestContext.current();
        String effectiveTenant = ctx.tenantId();

        List<WarrantyClaimEntity> claims = ctx.isDealerScoped()
                ? claimRepository.findByTenantIdAndDealerCodeOrderByClaimNoAsc(
                        effectiveTenant, ctx.effectiveScopedPartyId())
                : claimRepository.findByTenantIdOrderByClaimNoAsc(effectiveTenant);

        boolean stripPricing = ctx.isNoPricingPersona();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("tenantId", ctx.tenantId());
        result.put("personaId", ctx.personaId());
        result.put("pricingRedacted", stripPricing);
        result.put("claims", claims.stream().map(c -> toClaimDto(c, stripPricing)).toList());
        return result;
    }

    public record SettleRequest(BigDecimal approvedAmountCad) {}

    @PostMapping("/{claimNo}/settle")
    @Transactional
    public Map<String, Object> settleClaim(
            @PathVariable String claimNo,
            @RequestBody(required = false) SettleRequest req
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p3", "p10", "ops");
        WarrantyClaimEntity claim = findClaimOrThrow(claimNo);
        BigDecimal base = claim.getClaimedAmountCad() != null ? claim.getClaimedAmountCad() : BigDecimal.ZERO;
        BigDecimal approved = (req != null && req.approvedAmountCad() != null) ? req.approvedAmountCad() : base;
        BigDecimal delta = approved.compareTo(base) > 0 ? approved.subtract(base) : BigDecimal.ZERO;
        boolean isDirectorOrOps = "p10".equalsIgnoreCase(ctx.personaId()) || "ops".equalsIgnoreCase(ctx.personaId());
        if (delta.compareTo(FOUR_EYES_THRESHOLD_CAD) > 0 && !isDirectorOrOps) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "FOUR_EYES_REQUIRED",
                    "Settlement exceeding claimed amount by > $250 CAD requires P10 Director four-eyes approval."
            );
        }
        claim.setApprovedAmountCad(approved);
        claim.setStatus("SETTLED");
        claim.setUpdatedAt(Instant.now());
        WarrantyClaimEntity savedClaim = claimRepository.save(claim);
        workflowWriter.recordClaimStatus(claim.getTenantId(), claimNo, "SETTLED", ctx.personaId(), "SETTLE", "Claim settled");
        return toClaimDto(savedClaim, ctx.isNoPricingPersona());
    }

    public record OverrideRequest(String reason, BigDecimal approvedAmountCad, BigDecimal overrideDeltaCad) {}

    @PostMapping("/{claimNo}/override")
    @Transactional
    public Map<String, Object> overrideClaim(
            @PathVariable String claimNo,
            @RequestBody OverrideRequest req
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p10", "ops");
        WarrantyClaimEntity claim = findClaimOrThrow(claimNo);
        String reason = req.reason() == null ? "Supervisor manual override" : req.reason().trim();
        BigDecimal base = claim.getClaimedAmountCad() != null ? claim.getClaimedAmountCad() : BigDecimal.ZERO;
        BigDecimal approved = req.approvedAmountCad() != null ? req.approvedAmountCad() : base;
        BigDecimal effectiveDelta;
        if (req.overrideDeltaCad() != null) {
            effectiveDelta = req.overrideDeltaCad().abs();
        } else if (approved.compareTo(base) > 0) {
            effectiveDelta = approved.subtract(base);
        } else {
            effectiveDelta = BigDecimal.ZERO;
        }
        boolean emergencyFourEyes = reason.toUpperCase().contains("EX_EMERGENCY_NO_PREAUTH");
        boolean requiresFourEyes = effectiveDelta.compareTo(FOUR_EYES_THRESHOLD_CAD) > 0 || emergencyFourEyes;
        boolean isDirectorOrOps = "p10".equalsIgnoreCase(ctx.personaId()) || "ops".equalsIgnoreCase(ctx.personaId());
        if (requiresFourEyes && !isDirectorOrOps) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "FOUR_EYES_REQUIRED",
                    "Override exceeding $250 CAD threshold or emergency no-preauth exception requires P10 Director four-eyes co-sign."
            );
        }
        claim.setStatus("OVERRIDDEN_APPROVED");
        claim.setOverrideReason(reason);
        claim.setApprovedAmountCad(approved);
        claim.setUpdatedAt(Instant.now());
        WarrantyClaimEntity saved = claimRepository.save(claim);
        String actorLoginId = (ctx.userLoginId() != null && !ctx.userLoginId().isBlank())
                ? ctx.userLoginId()
                : "UL-" + ctx.personaId().toUpperCase();
        String primaryApprover;
        String secondApprover;
        if (isDirectorOrOps) {
            List<String> priorReviewers = jdbcTemplate.queryForList(
                    "SELECT change_by_user_login_id FROM cust_request_statuses WHERE tenant_id = ? AND claim_id = ? AND change_by_user_login_id IS NOT NULL ORDER BY status_date DESC LIMIT 5",
                    String.class, saved.getTenantId(), claimNo);
            primaryApprover = priorReviewers.stream()
                    .filter(u -> u != null && !u.isBlank() && !u.equalsIgnoreCase(actorLoginId) && !u.equalsIgnoreCase(ctx.personaId()))
                    .findFirst()
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.CONFLICT,
                            "FOUR_EYES_PRIOR_APPROVAL_REQUIRED",
                            "Four-eyes override requires a prior distinct reviewer recorded in cust_request_statuses for claim " + claimNo + "."
                    ));
            secondApprover = actorLoginId;
            if (primaryApprover.equalsIgnoreCase(secondApprover)) {
                throw new ApiException(HttpStatus.FORBIDDEN, "FOUR_EYES_SELF_APPROVAL_DENIED",
                        "Approver cannot self-approve four-eyes override: " + actorLoginId);
            }
        } else {
            primaryApprover = actorLoginId;
            secondApprover = null;
        }
        dualWriteService.syncClaimOverride(
                saved,
                saved.getOverrideReason(),
                saved.getApprovedAmountCad(),
                primaryApprover,
                secondApprover,
                requiresFourEyes || isDirectorOrOps
        );
        workflowWriter.recordClaimStatus(saved.getTenantId(), claimNo, "OVERRIDDEN_APPROVED", actorLoginId, "MANUAL_OVERRIDE", saved.getOverrideReason());
        Map<String, Object> dto = new LinkedHashMap<>(toClaimDto(saved, ctx.isNoPricingPersona()));
        dto.put("requiresFourEyes", requiresFourEyes || isDirectorOrOps);
        dto.put("approvedByUserLoginId", primaryApprover);
        dto.put("secondApprovedByUserLoginId", secondApprover);
        return dto;
    }

    public record ReviewDecisionRequest(String decision, String reason) {}

    @PostMapping("/{claimNo}/review-decision")
    @Transactional
    public Map<String, Object> reviewDecision(
            @PathVariable String claimNo,
            @RequestBody ReviewDecisionRequest req
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p10", "p1", "ops");
        WarrantyClaimEntity claim = findClaimOrThrow(claimNo);
        String decision = req.decision() == null ? "" : req.decision().trim().toUpperCase();
        String nextStatus = switch (decision) {
            case "APPROVED" -> "APPROVED";
            case "REJECTED_NEEDS_EVIDENCE" -> "REJECTED_NEEDS_EVIDENCE";
            case "UPHELD_REJECTED" -> "REJECTED";
            case "OVERTURNED_APPROVED" -> "OVERRIDDEN_APPROVED";
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_REVIEW_DECISION",
                    "Unsupported review decision: " + decision);
        };
        boolean isDirectorOrOps = "p10".equalsIgnoreCase(ctx.personaId()) || "ops".equalsIgnoreCase(ctx.personaId());
        String effectiveReason = (req.reason() != null && !req.reason().isBlank()) ? req.reason().trim() : (claim.getOverrideReason() == null ? "" : claim.getOverrideReason());
        BigDecimal base = claim.getClaimedAmountCad() != null ? claim.getClaimedAmountCad() : BigDecimal.ZERO;
        BigDecimal approved = claim.getApprovedAmountCad() != null ? claim.getApprovedAmountCad() : base;
        boolean needsFourEyes = "OVERTURNED_APPROVED".equals(decision)
                && (effectiveReason.toUpperCase().contains("EX_EMERGENCY_NO_PREAUTH")
                || approved.subtract(base).compareTo(FOUR_EYES_THRESHOLD_CAD) > 0);
        if (needsFourEyes && !isDirectorOrOps) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FOUR_EYES_REQUIRED",
                    "Overturning a > $250 CAD or emergency exception claim requires P10 Director four-eyes approval.");
        }
        claim.setStatus(nextStatus);
        if (req.reason() != null && !req.reason().isBlank()) {
            claim.setOverrideReason(req.reason().trim());
        }
        claim.setUpdatedAt(Instant.now());
        WarrantyClaimEntity saved = claimRepository.save(claim);
        workflowWriter.recordClaimStatus(saved.getTenantId(), claimNo, nextStatus,
                ctx.personaId(), decision,
                req.reason() == null || req.reason().isBlank() ? decision : req.reason().trim());
        return toClaimDto(saved, ctx.isNoPricingPersona());
    }

    public record AppealRequest(String note) {}

    @PostMapping("/{claimNo}/appeal")
    @Transactional
    public Map<String, Object> appealClaim(
            @PathVariable String claimNo,
            @RequestBody AppealRequest req
    ) {
        RequestContext.requirePersona("p1", "p5", "p7", "p10", "ops");
        WarrantyClaimEntity claim = findClaimOrThrow(claimNo);
        claim.setStatus("APPEAL_SUBMITTED");
        claim.setAppealNote(req.note() == null ? "Dealer submitted supplemental teardown evidence" : req.note().trim());
        claim.setUpdatedAt(Instant.now());
        WarrantyClaimEntity savedAppeal = claimRepository.save(claim);
        workflowWriter.recordClaimStatus(savedAppeal.getTenantId(), claimNo, "APPEAL_SUBMITTED", RequestContext.current().personaId(), "APPEAL", savedAppeal.getAppealNote());
        return toClaimDto(savedAppeal, RequestContext.current().isNoPricingPersona());
    }

    @PostMapping("/submit-idempotent")
    @Transactional
    public ResponseEntity<Map<String, Object>> submitClaimIdempotent(
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p5", "p6", "p7", "p10", "ops");
        Map<String, Object> b = body != null ? body : Map.of();
        String clientSubmissionId = b.get("clientSubmissionId") == null
                ? null : String.valueOf(b.get("clientSubmissionId")).trim();
        if (clientSubmissionId == null || clientSubmissionId.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MISSING_CLIENT_SUBMISSION_ID",
                    "clientSubmissionId is required for idempotent claim submission.");
        }
        var duplicate = claimRepository.findByTenantIdAndClientSubmissionId(ctx.tenantId(), clientSubmissionId);
        if (duplicate.isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "IDEMPOTENT_DUPLICATE_BLOCKED",
                    "Duplicate clientSubmissionId " + clientSubmissionId + "; reused existing claim "
                            + duplicate.get().getClaimNo() + " (0 duplicate claims created).");
        }

        String requestedClaimNo = b.get("claimNo") != null ? String.valueOf(b.get("claimNo")).trim() : "";
        String tenantSlug = "blueforce".equalsIgnoreCase(ctx.tenantId())
                ? "" : ctx.tenantId().replaceAll("[^A-Za-z0-9]", "").toUpperCase() + "-";
        if (tenantSlug.length() > 10) tenantSlug = tenantSlug.substring(0, 10) + "-";
        String claimNo = !requestedClaimNo.isBlank()
                ? requestedClaimNo
                : "WC-2026-" + tenantSlug + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        Instant now = Instant.now();
        var existingClaim = claimRepository.findById(claimNo);
        if (existingClaim.isPresent() && !ctx.tenantId().equals(existingClaim.get().getTenantId())) {
            throw new ApiException(HttpStatus.CONFLICT, "CLAIM_NO_TENANT_CONFLICT",
                    "Claim number already belongs to another tenant: " + claimNo);
        }

        BigDecimal parsedParts = parseOptionalNonNegativeAmount(b.get("partsCostCad"), "partsCostCad");
        BigDecimal parsedLabor = parseOptionalNonNegativeAmount(b.get("laborCostCad"), "laborCostCad");
        BigDecimal parsedClaimed = parseOptionalNonNegativeAmount(b.get("claimedAmountCad"), "claimedAmountCad");

        WarrantyClaimEntity claim = existingClaim.orElseGet(() -> {
            String serialNo;
            if (b.get("serialNo") != null && !String.valueOf(b.get("serialNo")).isBlank()) {
                serialNo = String.valueOf(b.get("serialNo")).trim();
            } else {
                serialNo = assetRepository.findByTenantIdOrderBySerialNoAsc(ctx.tenantId()).stream()
                        .map(TelematicsAssetEntity::getSerialNo)
                        .findFirst()
                        .orElse("BF-G100-2024-88412");
            }
            TelematicsAssetEntity asset = assetRepository.findById(serialNo)
                    .filter(a -> ctx.tenantId().equals(a.getTenantId()))
                    .orElse(null);
            String resolvedModel = b.get("modelName") != null && !String.valueOf(b.get("modelName")).isBlank()
                    ? String.valueOf(b.get("modelName")).trim()
                    : (asset != null && asset.getModelName() != null && !asset.getModelName().isBlank()
                            ? asset.getModelName() : "Industrial Equipment Asset");
            String resolvedDealerCode = b.get("dealerCode") != null && !String.valueOf(b.get("dealerCode")).isBlank()
                    ? String.valueOf(b.get("dealerCode")).trim()
                    : (asset != null && asset.getDealerCode() != null && !asset.getDealerCode().isBlank()
                            ? asset.getDealerCode()
                            : (ctx.isDealerScoped() ? ctx.effectiveScopedPartyId() : "DLR-001"));

            BigDecimal partsCad = parsedParts != null ? parsedParts : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            BigDecimal laborCad = parsedLabor != null ? parsedLabor : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            BigDecimal claimedCad;
            if (parsedClaimed != null) {
                claimedCad = parsedClaimed;
            } else if (parsedParts != null || parsedLabor != null) {
                claimedCad = partsCad.add(laborCad).setScale(2, RoundingMode.HALF_UP);
            } else {
                partsCad = new BigDecimal("1820.00");
                laborCad = new BigDecimal("660.00");
                claimedCad = new BigDecimal("2480.00");
            }

            WarrantyClaimEntity created = new WarrantyClaimEntity();
            created.setClaimNo(claimNo);
            created.setTenantId(ctx.tenantId());
            created.setSerialNo(serialNo);
            created.setModelName(resolvedModel);
            created.setDealerCode(resolvedDealerCode);
            created.setDealerName(b.get("dealerName") != null && !String.valueOf(b.get("dealerName")).isBlank()
                    ? String.valueOf(b.get("dealerName")).trim() : "NorthWest Rentals Ltd.");
            created.setStatus("PENDING_REVIEW");
            created.setFailureCode(b.get("failureCode") != null && !String.valueOf(b.get("failureCode")).isBlank()
                    ? String.valueOf(b.get("failureCode")).trim() : "ALT-AVR-04");
            created.setSummaryZh(b.get("summaryZh") != null && !String.valueOf(b.get("summaryZh")).isBlank()
                    ? String.valueOf(b.get("summaryZh")).trim() : "客户提交的质保理赔（幂等提交）");
            created.setSummaryEn(b.get("summaryEn") != null && !String.valueOf(b.get("summaryEn")).isBlank()
                    ? String.valueOf(b.get("summaryEn")).trim() : "Customer submitted warranty claim (idempotent submission)");
            created.setClaimedAmountCad(claimedCad);
            created.setPartsCostCad(partsCad);
            created.setLaborCostCad(laborCad);
            created.setRiskScore(24);
            created.setPhotoRedacted(false);
            return created;
        });
        claim.setClientSubmissionId(clientSubmissionId);
        claim.setUpdatedAt(now);
        WarrantyClaimEntity saved = claimRepository.save(claim);
        workflowWriter.recordClaimStatus(saved.getTenantId(), claimNo, saved.getStatus(), ctx.personaId(), "IDEMPOTENT_SUBMIT", "clientSubmissionId=" + clientSubmissionId);

        Map<String, Object> res = new LinkedHashMap<>(toClaimDto(saved, ctx.isNoPricingPersona()));
        res.put("clientSubmissionId", clientSubmissionId);
        res.put("idempotentReplay", false);
        return ResponseEntity.status(HttpStatus.CREATED).body(res);
    }

    private BigDecimal parseOptionalNonNegativeAmount(Object raw, String fieldName) {
        if (raw == null) {
            return null;
        }
        String str = String.valueOf(raw).trim();
        if (str.isBlank()) {
            return null;
        }
        try {
            BigDecimal val = new BigDecimal(str).setScale(2, RoundingMode.HALF_UP);
            if (val.compareTo(BigDecimal.ZERO) < 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CLAIM_AMOUNT",
                        fieldName + " must be >= 0.00 CAD.");
            }
            return val;
        } catch (NumberFormatException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CLAIM_AMOUNT",
                    fieldName + " must be a valid decimal amount.");
        }
    }

    @PostMapping("/compliance-hold")
    @Transactional
    public Map<String, Object> updateComplianceHold(
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.requirePersona("p10");
        RequestContext.ContextData ctx = RequestContext.current();
        Map<String, Object> b = body != null ? body : Map.of();
        String auditCaseNo = b.get("auditCaseNo") != null
                ? String.valueOf(b.get("auditCaseNo")) : "AUDIT-2026-0419";
        Object holdRaw = b.get("hold");
        boolean hold = Boolean.TRUE.equals(holdRaw) || "true".equalsIgnoreCase(String.valueOf(holdRaw));

        WarrantyClaimEntity claim = null;
        if (b.get("claimNo") != null) {
            claim = claimRepository.findById(String.valueOf(b.get("claimNo")))
                    .filter(c -> ctx.tenantId().equals(c.getTenantId()))
                    .orElse(null);
        }
        if (claim == null) {
            claim = claimRepository.findById("WC-2026-0891")
                    .filter(c -> ctx.tenantId().equals(c.getTenantId()))
                    .orElse(null);
        }
        if (claim == null) {
            List<WarrantyClaimEntity> rows = claimRepository.findByTenantIdOrderByClaimNoAsc(ctx.tenantId());
            if (!rows.isEmpty()) claim = rows.get(0);
        }
        if (claim == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "CLAIM_NOT_FOUND", "No claim available for compliance hold.");
        }

        String nextStatus = hold ? "COMPLIANCE_HOLD" : "CLEARED";
        claim.setStatus(nextStatus);
        claim.setOverrideReason("COMPLIANCE_AUDIT:" + auditCaseNo);
        claim.setUpdatedAt(Instant.now());
        WarrantyClaimEntity saved = claimRepository.save(claim);
        workflowWriter.recordClaimStatus(saved.getTenantId(), saved.getClaimNo(), nextStatus, ctx.personaId(), auditCaseNo, "Compliance audit " + nextStatus);

        RlsSecurityAuditLogEntity audit = new RlsSecurityAuditLogEntity();
        audit.setAuditId("COMP-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        audit.setTenantId(ctx.tenantId());
        audit.setPersonaId(ctx.personaId());
        audit.setProbeType("COMPLIANCE_HOLD_AUDIT");
        audit.setTargetResource(auditCaseNo);
        audit.setRowsLeaked(0);
        audit.setBlockedBy("P10_FOUR_EYES_COMPLIANCE_GOVERNANCE");
        audit.setVerdict(nextStatus);
        audit.setDetailText("Compliance hold " + (hold ? "placed" : "cleared") + " on claim " + saved.getClaimNo()
                + " under audit case " + auditCaseNo);
        audit.setCreatedAt(Instant.now());
        auditLogRepository.save(audit);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("auditCaseNo", auditCaseNo);
        res.put("hold", hold);
        res.put("status", nextStatus);
        res.put("complianceStatus", nextStatus);
        res.put("claimNo", saved.getClaimNo());
        res.put("updatedAt", saved.getUpdatedAt().toString());
        return res;
    }

    @PostMapping("/batch-auto-approve")
    @Transactional
    public Map<String, Object> batchAutoApprove() {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p10", "ops");
        String effectiveTenant = ctx.tenantId();
        List<WarrantyClaimEntity> claims = claimRepository.findByTenantIdOrderByClaimNoAsc(effectiveTenant);
        int approvedCount = 0;
        for (WarrantyClaimEntity claim : claims) {
            if ("AUTO_ELIGIBLE".equalsIgnoreCase(claim.getStatus())) {
                claim.setStatus("SETTLED");
                claim.setApprovedAmountCad(claim.getClaimedAmountCad());
                claim.setUpdatedAt(Instant.now());
                WarrantyClaimEntity saved = claimRepository.save(claim);
                workflowWriter.recordClaimStatus(saved.getTenantId(), saved.getClaimNo(), "SETTLED",
                        ctx.personaId(), "BATCH_AUTO_APPROVE", "Batch auto-approved AUTO_ELIGIBLE claim");
                approvedCount++;
            }
        }
        return Map.of(
                "approvedCount", approvedCount,
                "status", "COMPLETED",
                "timestamp", Instant.now().toString()
        );
    }

    public record ProxySubmitRequest(Boolean photoRedacted, String sourceResourceId) {}

    @PostMapping("/{claimNo}/proxy-submit")
    @Transactional
    public Map<String, Object> submitUpstreamProxy(
            @PathVariable String claimNo,
            @RequestBody(required = false) ProxySubmitRequest req
    ) {
        RequestContext.requirePersona("p1", "p7", "p10", "ops");
        WarrantyClaimEntity claim = findClaimOrThrow(claimNo);
        boolean requireRedaction = tenantRepository.findById(claim.getTenantId())
                .map(t -> "MASTER_DISTRIBUTOR".equalsIgnoreCase(t.getBusinessMode()) || t.isRequirePhotoRedactionForUpstream())
                .orElse(true);

        boolean isRedacted = (req != null && req.photoRedacted() != null)
                ? req.photoRedacted() : claim.isPhotoRedacted();

        if (requireRedaction && !isRedacted) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "REDACTION_REQUIRED",
                    "Upstream OEM proxy submission blocked (HTTP 422): photo EXIF & dealer logo redaction is mandatory."
            );
        }

        String requestedResourceId = (req != null && req.sourceResourceId() != null && !req.sourceResourceId().isBlank())
                ? req.sourceResourceId().trim() : null;
        MediaRedactionRecordEntity verifiedRedaction = null;
        if (requireRedaction) {
            List<MediaRedactionRecordEntity> strippedRecords = redactionRecordRepository.findByTenantIdOrderByCreatedAtDesc(claim.getTenantId()).stream()
                    .filter(r -> r.isExifStripped() && "EXIF_STRIPPED".equalsIgnoreCase(r.getStatus()))
                    .toList();
            if (requestedResourceId != null) {
                verifiedRedaction = strippedRecords.stream()
                        .filter(r -> requestedResourceId.equalsIgnoreCase(r.getSourceResourceId()))
                        .findFirst()
                        .orElse(null);
            } else {
                List<String> claimLinkedResources = jdbcTemplate.queryForList(
                        "SELECT data_resource_id FROM claim_contents WHERE tenant_id = ? AND claim_id = ?",
                        String.class, claim.getTenantId(), claim.getClaimNo());
                String claimSuffix = claim.getClaimNo() != null && claim.getClaimNo().contains("-")
                        ? claim.getClaimNo().substring(claim.getClaimNo().lastIndexOf('-') + 1) : "";
                verifiedRedaction = strippedRecords.stream()
                        .filter(r -> claimLinkedResources.contains(r.getSourceResourceId())
                                || claimLinkedResources.contains(r.getRedactedResourceId())
                                || (!claimSuffix.isBlank() && r.getSourceResourceId() != null && r.getSourceResourceId().endsWith(claimSuffix)))
                        .findFirst()
                        .orElse(null);
            }
            if (verifiedRedaction == null) {
                throw new ApiException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "REDACTION_RECORD_REQUIRED",
                        "Upstream OEM proxy submission blocked (HTTP 422): no persisted EXIF_STRIPPED record bound to claim "
                                + claim.getClaimNo() + (requestedResourceId != null ? " / resource " + requestedResourceId : "") + "."
                );
            }
        }

        TelematicsAssetEntity asset = claim.getSerialNo() == null ? null
                : assetRepository.findById(claim.getSerialNo())
                .filter(a -> claim.getTenantId().equals(a.getTenantId()))
                .orElse(null);
        String resolvedSiteCode = (asset != null && asset.getSiteCode() != null && !asset.getSiteCode().isBlank())
                ? asset.getSiteCode() : "SITE-MASKED";
        BigDecimal resolvedHours = (asset != null && asset.getEngineHours() >= 0)
                ? BigDecimal.valueOf(asset.getEngineHours()).setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        String resolvedMeterSource = asset != null ? "GPS_TELEMETRY" : "CLAIM_DECLARED";
        String resolvedOemParty = "PARTY-OEM-A";
        List<String> oemRows = jdbcTemplate.queryForList(
                "SELECT warranty_obligor_code FROM products WHERE tenant_id = ? AND warranty_obligor_code IS NOT NULL ORDER BY product_code ASC LIMIT 1",
                String.class, claim.getTenantId());
        if (!oemRows.isEmpty() && oemRows.get(0) != null && !oemRows.get(0).isBlank()) {
            resolvedOemParty = oemRows.get(0);
        }

        claim.setPhotoRedacted(true);
        claim.setUpstreamProxyClaimNo("UP-" + claim.getClaimNo());
        claim.setStatus("UPSTREAM_SUBMITTED");
        claim.setUpdatedAt(Instant.now());
        WarrantyClaimEntity saved = claimRepository.save(claim);
        dualWriteService.syncUpstreamWarrantySubmission(
                saved,
                "ORG-" + saved.getTenantId().toUpperCase(),
                resolvedOemParty,
                resolvedSiteCode,
                resolvedMeterSource,
                resolvedHours
        );
        String persona = RequestContext.current().personaId();
        workflowWriter.recordClaimStatus(saved.getTenantId(), claimNo, "UPSTREAM_SUBMITTED", persona, "PROXY_SUBMIT", "Upstream proxy claim " + saved.getUpstreamProxyClaimNo());
        workflowWriter.recordClaimContent(saved.getTenantId(), claimNo, verifiedRedaction != null ? verifiedRedaction.getRedactedResourceId() : "DR-PHOTO-0891", "PHOTO_EVIDENCE", persona, null);
        workflowWriter.recordClaimAssoc(saved.getTenantId(), claimNo, saved.getUpstreamProxyClaimNo(), "UPSTREAM_PROXY", persona);
        Map<String, Object> dto = new LinkedHashMap<>(toClaimDto(saved, RequestContext.current().isNoPricingPersona()));
        if (verifiedRedaction != null) {
            dto.put("verifiedRedactionId", verifiedRedaction.getRedactionId());
            dto.put("redactedResourceId", verifiedRedaction.getRedactedResourceId());
        }
        return dto;
    }

    private WarrantyClaimEntity findClaimOrThrow(String claimNo) {
        String tenantId = RequestContext.current().tenantId();
        return claimRepository.findById(claimNo)
                .filter(c -> tenantId.equals(c.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLAIM_NOT_FOUND", "Claim not found: " + claimNo));
    }

    private Map<String, Object> toClaimDto(WarrantyClaimEntity c, boolean stripPricing) {
        boolean maskOem = RequestContext.current().isOemFactory();
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("claimNo", c.getClaimNo());
        dto.put("serialNo", c.getSerialNo());
        dto.put("modelName", c.getModelName());
        dto.put("dealerCode", maskOem ? "DLR-MASKED" : c.getDealerCode());
        dto.put("dealerName", maskOem ? "MASKED_BY_DISTRIBUTOR" : c.getDealerName());
        dto.put("status", c.getStatus());
        dto.put("failureCode", c.getFailureCode());
        dto.put("summaryZh", c.getSummaryZh());
        dto.put("summaryEn", c.getSummaryEn());
        dto.put("riskScore", c.getRiskScore());
        dto.put("photoRedacted", c.isPhotoRedacted());
        dto.put("upstreamProxyClaimNo", c.getUpstreamProxyClaimNo());
        dto.put("overrideReason", c.getOverrideReason());
        dto.put("appealNote", c.getAppealNote());
        dto.put("updatedAt", c.getUpdatedAt().toString());

        // Server-side NO PRICING DTO enforcement: monetary fields omitted completely for restricted personas
        if (!stripPricing) {
            dto.put("claimedAmountCad", c.getClaimedAmountCad());
            dto.put("approvedAmountCad", c.getApprovedAmountCad());
            dto.put("partsCostCad", c.getPartsCostCad());
            dto.put("laborCostCad", c.getLaborCostCad());
        }
        return dto;
    }
}
