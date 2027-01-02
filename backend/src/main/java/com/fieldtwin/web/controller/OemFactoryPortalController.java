package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.OemFactoryPortalEntity;
import com.fieldtwin.domain.entity.RlsSecurityAuditLogEntity;
import com.fieldtwin.repository.OemFactoryPortalRepository;
import com.fieldtwin.repository.RlsSecurityAuditLogRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/oem-factory")
public class OemFactoryPortalController {

    private final OemFactoryPortalRepository portalRepository;
    private final RlsSecurityAuditLogRepository auditLogRepository;
    private final JdbcTemplate jdbcTemplate;

    public OemFactoryPortalController(
            OemFactoryPortalRepository portalRepository,
            RlsSecurityAuditLogRepository auditLogRepository,
            JdbcTemplate jdbcTemplate
    ) {
        this.portalRepository = portalRepository;
        this.auditLogRepository = auditLogRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        RequestContext.requirePersona("p11", "oem_a", "p1", "p8", "p10", "ops");
        String tenantId = RequestContext.current().tenantId();
        OemFactoryPortalEntity portal = portalRepository.findFirstByTenantId(tenantId).orElse(null);
        if (portal == null) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("portalKey", null);
            empty.put("initialized", false);
            empty.put("tenantId", tenantId);
            empty.put("isolationPolicy", "DOUBLE_BLIND_NO_PRICING");
            return empty;
        }
        return toDto(portal);
    }

    public record ClaimDecisionRequest(String decision, String note) {}

    @PostMapping("/claims/{claimNo}/decision")
    @Transactional
    public Map<String, Object> decideProxyClaim(
            @PathVariable String claimNo,
            @RequestBody ClaimDecisionRequest req
    ) {
        RequestContext.requirePersona("p11", "oem_a", "p1", "ops");
        OemFactoryPortalEntity portal = getPortalOrDefault();
        if (!portal.getProxyClaimNo().equals(claimNo)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "PROXY_CLAIM_NOT_FOUND",
                    "Proxy claim not found for tenant portal: " + claimNo);
        }
        String decision = (req.decision() == null || req.decision().isBlank())
                ? "OEM_ACK_ACCEPTED" : req.decision().trim().toUpperCase();
        portal.setProxyClaimStatus(decision);
        if (req.note() != null && !req.note().isBlank()) {
            portal.setProxyClaimNote(req.note().trim());
        }
        portal.setUpdatedAt(Instant.now());
        OemFactoryPortalEntity saved = portalRepository.save(portal);
        jdbcTemplate.update(
                "UPDATE upstream_warranty_submissions SET upstream_status_id = ? WHERE tenant_id = ? AND upstream_claim_id = ?",
                decision, saved.getTenantId(), claimNo);
        return toDto(saved);
    }

    public record PoStageRequest(String stage, String qcCertificateNo, String shippingMarkCode) {}

    @PostMapping("/purchase-orders/{poNo}/stage")
    @Transactional
    public Map<String, Object> advancePoStage(
            @PathVariable String poNo,
            @RequestBody PoStageRequest req
    ) {
        RequestContext.requirePersona("p11", "oem_a", "p1", "ops");
        OemFactoryPortalEntity portal = getPortalOrDefault();
        if (!portal.getPurchaseOrderNo().equals(poNo)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "PURCHASE_ORDER_NOT_FOUND",
                    "Purchase order not found for tenant portal: " + poNo);
        }
        String nextStage = (req.stage() == null || req.stage().isBlank())
                ? "IN_PRODUCTION" : req.stage().trim().toUpperCase();
        portal.setPoStage(nextStage);
        if (req.qcCertificateNo() != null && !req.qcCertificateNo().isBlank()) {
            portal.setQcCertificateNo(req.qcCertificateNo().trim());
        } else if ("PRE_SHIP_QC_PASSED".equals(nextStage) || "READY_TO_SHIP".equals(nextStage)) {
            portal.setQcCertificateNo("QC-2026-OEM-0088");
        }
        if (req.shippingMarkCode() != null && !req.shippingMarkCode().isBlank()) {
            portal.setShippingMarkCode(req.shippingMarkCode().trim());
        } else if ("READY_TO_SHIP".equals(nextStage)) {
            portal.setShippingMarkCode("BF-CA-YVR-0088");
        }
        portal.setUpdatedAt(Instant.now());
        return toDto(portalRepository.save(portal));
    }

    @GetMapping("/probe/raw-exif")
    @Transactional(noRollbackFor = ApiException.class)
    public Map<String, Object> probeRawExif() {
        recordBlockedProbe("OEM_RAW_EXIF_PROBE", "DR-PHOTO-0891/EXIF", "AGENCY_ISOLATION_DENIED",
                "Blocked upstream OEM attempt to read raw EXIF GPS and downstream dealer contacts.");
        throw new ApiException(
                HttpStatus.FORBIDDEN,
                "AGENCY_ISOLATION_DENIED",
                "HTTP 403 AGENCY_ISOLATION_DENIED: Upstream OEM Factory Portal cannot access raw EXIF GPS or downstream dealer identity."
        );
    }

    @GetMapping("/probe/downstream-so")
    @Transactional(noRollbackFor = ApiException.class)
    public Map<String, Object> probeDownstreamSo() {
        recordBlockedProbe("OEM_DOWNSTREAM_SO_PROBE", "trade_order_links/SO", "TRADE_ISOLATION_DENIED",
                "Blocked upstream OEM attempt to read downstream dealer SO and distributor gross margin.");
        throw new ApiException(
                HttpStatus.FORBIDDEN,
                "TRADE_ISOLATION_DENIED",
                "HTTP 403 TRADE_ISOLATION_DENIED: Upstream OEM Factory Portal cannot read distributor downstream SO or resale margin."
        );
    }

    private void recordBlockedProbe(String probeType, String targetResource, String blockedBy, String detail) {
        RequestContext.ContextData ctx = RequestContext.current();
        RlsSecurityAuditLogEntity audit = new RlsSecurityAuditLogEntity();
        audit.setAuditId("OEM-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        audit.setTenantId(ctx.tenantId());
        audit.setPersonaId(ctx.personaId());
        audit.setProbeType(probeType);
        audit.setTargetResource(targetResource);
        audit.setRowsLeaked(0);
        audit.setBlockedBy(blockedBy);
        audit.setVerdict("BLOCKED_403");
        audit.setDetailText(detail);
        audit.setCreatedAt(Instant.now());
        auditLogRepository.save(audit);
    }

    private OemFactoryPortalEntity getPortalOrDefault() {
        String tenantId = RequestContext.current().tenantId();
        OemFactoryPortalEntity existing = portalRepository.findFirstByTenantId(tenantId).orElse(null);
        if (existing != null) {
            return existing;
        }
        OemFactoryPortalEntity created = new OemFactoryPortalEntity();
        String portalKey = "oem-portal-" + tenantId;
        created.setPortalKey(portalKey.length() > 64 ? portalKey.substring(0, 64) : portalKey);
        created.setTenantId(tenantId);
        created.setProxyClaimNo("UP-WC-2026-0891-" + tenantId);
        created.setProxyClaimStatus("PENDING_OEM_REVIEW");
        created.setProxyClaimNote("Sanitized engineering evidence attached (EXIF & dealer identity stripped).");
        created.setPurchaseOrderNo("PO-2026-BF-0088-" + tenantId);
        created.setPoStage("PO_RECEIVED");
        created.setUpdatedAt(Instant.now());
        return portalRepository.save(created);
    }

    private Map<String, Object> toDto(OemFactoryPortalEntity p) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("portalKey", p.getPortalKey());
        dto.put("proxyClaimNo", p.getProxyClaimNo());
        dto.put("proxyClaimStatus", p.getProxyClaimStatus());
        dto.put("proxyClaimNote", p.getProxyClaimNote());
        dto.put("purchaseOrderNo", p.getPurchaseOrderNo());
        dto.put("poStage", p.getPoStage());
        dto.put("qcCertificateNo", p.getQcCertificateNo());
        dto.put("shippingMarkCode", p.getShippingMarkCode());
        dto.put("isolationPolicy", "DOUBLE_BLIND_NO_PRICING");
        dto.put("updatedAt", p.getUpdatedAt().toString());
        return dto;
    }
}
