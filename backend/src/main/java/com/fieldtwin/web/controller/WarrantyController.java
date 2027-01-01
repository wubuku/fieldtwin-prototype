package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.repository.WarrantyClaimRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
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

@RestController
@RequestMapping("/api/v1/warranty/claims")
public class WarrantyController {

    private final WarrantyClaimRepository claimRepository;
    private final TenantRepository tenantRepository;

    public WarrantyController(
            WarrantyClaimRepository claimRepository,
            TenantRepository tenantRepository
    ) {
        this.claimRepository = claimRepository;
        this.tenantRepository = tenantRepository;
    }

    @GetMapping
    public Map<String, Object> listClaims() {
        RequestContext.ContextData ctx = RequestContext.current();
        String effectiveTenant = claimRepository.findByTenantIdOrderByClaimNoAsc(ctx.tenantId()).isEmpty()
                ? "blueforce" : ctx.tenantId();

        List<WarrantyClaimEntity> claims = ctx.isDealerScoped()
                ? claimRepository.findByTenantIdAndDealerCodeOrderByClaimNoAsc(effectiveTenant, "DLR-001")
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
        WarrantyClaimEntity claim = findClaimOrThrow(claimNo);
        BigDecimal approved = (req != null && req.approvedAmountCad() != null)
                ? req.approvedAmountCad() : claim.getClaimedAmountCad();
        claim.setApprovedAmountCad(approved);
        claim.setStatus("SETTLED");
        claim.setUpdatedAt(Instant.now());
        return toClaimDto(claimRepository.save(claim), RequestContext.current().isNoPricingPersona());
    }

    public record OverrideRequest(String reason, BigDecimal approvedAmountCad) {}

    @PostMapping("/{claimNo}/override")
    @Transactional
    public Map<String, Object> overrideClaim(
            @PathVariable String claimNo,
            @RequestBody OverrideRequest req
    ) {
        WarrantyClaimEntity claim = findClaimOrThrow(claimNo);
        claim.setStatus("OVERRIDDEN_APPROVED");
        claim.setOverrideReason(req.reason() == null ? "Supervisor manual override" : req.reason().trim());
        claim.setApprovedAmountCad(req.approvedAmountCad() != null ? req.approvedAmountCad() : claim.getClaimedAmountCad());
        claim.setUpdatedAt(Instant.now());
        return toClaimDto(claimRepository.save(claim), RequestContext.current().isNoPricingPersona());
    }

    public record AppealRequest(String note) {}

    @PostMapping("/{claimNo}/appeal")
    @Transactional
    public Map<String, Object> appealClaim(
            @PathVariable String claimNo,
            @RequestBody AppealRequest req
    ) {
        WarrantyClaimEntity claim = findClaimOrThrow(claimNo);
        claim.setStatus("APPEAL_SUBMITTED");
        claim.setAppealNote(req.note() == null ? "Dealer submitted supplemental teardown evidence" : req.note().trim());
        claim.setUpdatedAt(Instant.now());
        return toClaimDto(claimRepository.save(claim), RequestContext.current().isNoPricingPersona());
    }

    @PostMapping("/batch-auto-approve")
    @Transactional
    public Map<String, Object> batchAutoApprove() {
        RequestContext.ContextData ctx = RequestContext.current();
        String effectiveTenant = claimRepository.findByTenantIdOrderByClaimNoAsc(ctx.tenantId()).isEmpty()
                ? "blueforce" : ctx.tenantId();
        List<WarrantyClaimEntity> claims = claimRepository.findByTenantIdOrderByClaimNoAsc(effectiveTenant);
        int approvedCount = 0;
        for (WarrantyClaimEntity claim : claims) {
            if ("AUTO_ELIGIBLE".equalsIgnoreCase(claim.getStatus())) {
                claim.setStatus("SETTLED");
                claim.setApprovedAmountCad(claim.getClaimedAmountCad());
                claim.setUpdatedAt(Instant.now());
                claimRepository.save(claim);
                approvedCount++;
            }
        }
        return Map.of(
                "approvedCount", approvedCount,
                "status", "COMPLETED",
                "timestamp", Instant.now().toString()
        );
    }

    public record ProxySubmitRequest(Boolean photoRedacted) {}

    @PostMapping("/{claimNo}/proxy-submit")
    @Transactional
    public Map<String, Object> submitUpstreamProxy(
            @PathVariable String claimNo,
            @RequestBody(required = false) ProxySubmitRequest req
    ) {
        WarrantyClaimEntity claim = findClaimOrThrow(claimNo);
        boolean requireRedaction = tenantRepository.findById(claim.getTenantId())
                .map(TenantEntity::isRequirePhotoRedactionForUpstream)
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

        claim.setPhotoRedacted(true);
        claim.setUpstreamProxyClaimNo("UP-" + claim.getClaimNo());
        claim.setStatus("UPSTREAM_SUBMITTED");
        claim.setUpdatedAt(Instant.now());
        return toClaimDto(claimRepository.save(claim), RequestContext.current().isNoPricingPersona());
    }

    private WarrantyClaimEntity findClaimOrThrow(String claimNo) {
        return claimRepository.findById(claimNo)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CLAIM_NOT_FOUND", "Claim not found: " + claimNo));
    }

    private Map<String, Object> toClaimDto(WarrantyClaimEntity c, boolean stripPricing) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("claimNo", c.getClaimNo());
        dto.put("serialNo", c.getSerialNo());
        dto.put("modelName", c.getModelName());
        dto.put("dealerCode", c.getDealerCode());
        dto.put("dealerName", c.getDealerName());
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
