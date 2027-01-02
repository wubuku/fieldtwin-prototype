package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.service.CanonicalDualWriteService;
import com.fieldtwin.service.CanonicalWorkflowWriteService;
import com.fieldtwin.service.JwtTokenService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/tenants")
public class TenantController {

    private final TenantRepository tenantRepository;
    private final UserLoginRepository userLoginRepository;
    private final CanonicalDualWriteService dualWriteService;
    private final CanonicalWorkflowWriteService workflowWriter;
    private final JwtTokenService jwtTokenService;
    private final boolean allowDemoHeaders;
    private final SecureRandom secureRandom = new SecureRandom();

    public TenantController(
            TenantRepository tenantRepository,
            UserLoginRepository userLoginRepository,
            CanonicalDualWriteService dualWriteService,
            CanonicalWorkflowWriteService workflowWriter,
            JwtTokenService jwtTokenService,
            @org.springframework.beans.factory.annotation.Value("${fieldtwin.auth.allow-demo-headers:false}") boolean allowDemoHeaders
    ) {
        this.tenantRepository = tenantRepository;
        this.userLoginRepository = userLoginRepository;
        this.dualWriteService = dualWriteService;
        this.workflowWriter = workflowWriter;
        this.jwtTokenService = jwtTokenService;
        this.allowDemoHeaders = allowDemoHeaders;
    }

    private void requireTenantScope(String tenantId, String... allowedPersonasInStrictMode) {
        RequestContext.ContextData ctx = RequestContext.current();
        if (!ctx.isPlatformOps() && !tenantId.equalsIgnoreCase(ctx.tenantId())) {
            TenantEntity current = tenantRepository.findById(ctx.tenantId())
                    .or(() -> tenantRepository.findByTenantCodeIgnoreCase(ctx.tenantId()))
                    .orElse(null);
            if (current == null || !tenantId.equalsIgnoreCase(current.getTenantId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "TENANT_SCOPE_VIOLATION",
                        "Tenant-scoped persona cannot modify tenant: " + tenantId);
            }
        }
        if (!allowDemoHeaders && !ctx.isPlatformOps()) {
            boolean allowed = false;
            for (String persona : allowedPersonasInStrictMode) {
                if (persona.equalsIgnoreCase(ctx.personaId())) {
                    allowed = true;
                    break;
                }
            }
            if (!allowed) {
                throw new ApiException(HttpStatus.FORBIDDEN, "RBAC_PERSONA_DENIED",
                        "Persona " + ctx.personaId() + " cannot modify tenant configuration in strict mode.");
            }
        }
    }

    @GetMapping
    public List<Map<String, Object>> listTenants() {
        RequestContext.ContextData ctx = RequestContext.current();
        List<TenantEntity> rows;
        if (ctx.isPlatformOps()) {
            rows = tenantRepository.findAll();
        } else {
            rows = tenantRepository.findById(ctx.tenantId())
                    .or(() -> tenantRepository.findByTenantCodeIgnoreCase(ctx.tenantId()))
                    .map(List::of)
                    .orElse(List.of());
        }
        return rows.stream()
                .sorted(java.util.Comparator.comparing(TenantEntity::getTenantId))
                .map(this::toDto)
                .toList();
    }

    public record CreateTenantRequest(
            @NotBlank String tenantCode,
            @NotBlank String brandNameZh,
            String brandNameEn,
            String businessMode,
            String preset,
            String initialAdminPassword
    ) {}

    @PostMapping
    @Transactional
    public ResponseEntity<Map<String, Object>> createTenant(@Valid @RequestBody CreateTenantRequest req) {
        RequestContext.requirePlatformOps();
        String code = req.tenantCode().trim().toLowerCase();
        if (tenantRepository.existsByTenantCodeIgnoreCase(code) || tenantRepository.existsById(code)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "TENANT_CODE_CONFLICT",
                    "Tenant code '" + code + "' already exists (UNIQUE constraint tenants.tenant_code)."
            );
        }

        String businessMode = (req.businessMode() == null || req.businessMode().isBlank())
                ? "DEALER_OPERATOR" : req.businessMode().trim().toUpperCase();
        String preset = (req.preset() == null || req.preset().isBlank())
                ? "utv_dealer" : req.preset().trim().toLowerCase();
        boolean isMasterDist = "MASTER_DISTRIBUTOR".equals(businessMode);
        boolean isDirectOem = "DIRECT_OEM".equals(businessMode);

        TenantEntity entity = new TenantEntity();
        entity.setTenantId(code);
        entity.setTenantCode(code);
        entity.setBrandNameZh(req.brandNameZh().trim());
        entity.setBrandNameEn((req.brandNameEn() == null || req.brandNameEn().isBlank())
                ? req.brandNameZh().trim() : req.brandNameEn().trim());
        entity.setBusinessMode(businessMode);
        entity.setStatus("ACTIVE");
        entity.setActivePreset(preset);
        entity.setErpConnectorName(isMasterDist ? "NorthStar ERP Bridge" : "Standalone Mode");
        entity.setDefaultCurrency("CAD");
        entity.setGpsTelemetry(!"tire_minimal".equals(preset));
        entity.setRequiresGpsHours("full_enterprise".equals(preset));
        entity.setPdiCommissioning(true);
        entity.setMobileOffline(true);
        entity.setParts3dTwin(!"tire_minimal".equals(preset) && !"utv_dealer".equals(preset));
        entity.setRmaInspection("full_enterprise".equals(preset));
        entity.setRebateQuota(isMasterDist || isDirectOem);
        entity.setOemSubrogation(isMasterDist);
        entity.setErpIntegration("full_enterprise".equals(preset));
        entity.setTradeUpstream(isMasterDist);
        entity.setMaskDownstreamToUpstream(!isDirectOem);
        entity.setMaskUpstreamToDownstream(!isDirectOem);
        entity.setMaskGpsLocationToUpstream(!isDirectOem);
        entity.setRequirePhotoRedactionForUpstream(!isDirectOem);
        entity.setDisableHouseAccountCarveout(isMasterDist || "DEALER_OPERATOR".equals(businessMode));
        entity.setUpdatedAt(Instant.now());

        TenantEntity saved = tenantRepository.save(entity);
        String actor = RequestContext.current().personaId();
        dualWriteService.syncTenantEntitlements(saved, actor);
        dualWriteService.syncIdentityMaskingPolicy(saved);
        workflowWriter.recordTenantOnboarded(saved, actor);
        workflowWriter.ensureUomAndModuleProfile(saved.getTenantId(), saved.getTenantCode(), actor);

        String adminLoginId = "UL-" + code.toUpperCase() + "-P9-ADMIN";
        if (adminLoginId.length() > 64) {
            adminLoginId = adminLoginId.substring(0, 64);
        }
        String adminPartyId = "ORG-" + code.toUpperCase();
        if (adminPartyId.length() > 64) {
            adminPartyId = adminPartyId.substring(0, 64);
        }
        String rawInitialPassword;
        if (req.initialAdminPassword() != null && !req.initialAdminPassword().isBlank()) {
            rawInitialPassword = req.initialAdminPassword().trim();
            if (rawInitialPassword.length() < 8) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INITIAL_PASSWORD",
                        "Initial admin password must be at least 8 characters.");
            }
        } else if (allowDemoHeaders) {
            rawInitialPassword = "FieldTwin#2026";
        } else {
            byte[] rnd = new byte[12];
            secureRandom.nextBytes(rnd);
            rawInitialPassword = Base64.getUrlEncoder().withoutPadding().encodeToString(rnd);
        }

        String adminUsername = "admin@" + code + ".example";
        if (userLoginRepository.findById(adminLoginId).isEmpty()) {
            UserLoginEntity adminLogin = new UserLoginEntity();
            adminLogin.setUserLoginId(adminLoginId);
            adminLogin.setTenantId(saved.getTenantId());
            adminLogin.setPartyId(adminPartyId);
            adminLogin.setUsername(adminUsername);
            adminLogin.setPasswordHash(jwtTokenService.hashPassword(rawInitialPassword));
            adminLogin.setStatus("ACTIVE");
            adminLogin.setPersonaCode("p9");
            adminLogin.setCreatedAt(Instant.now());
            adminLogin.setUpdatedAt(Instant.now());
            userLoginRepository.save(adminLogin);
        }

        Map<String, Object> body = new LinkedHashMap<>(toDto(saved));
        body.put("initialAdminLoginId", adminLoginId);
        body.put("initialAdminUsername", adminUsername);
        body.put("initialAdminPasswordProvisioned", true);
        return ResponseEntity.status(HttpStatus.CREATED).body(body);
    }

    @PatchMapping("/{tenantId}/modules")
    @Transactional
    public Map<String, Object> updateModules(
            @PathVariable String tenantId,
            @RequestBody Map<String, Boolean> modules
    ) {
        requireTenantScope(tenantId, "p9");
        TenantEntity entity = findTenantOrThrow(tenantId);
        if (modules.containsKey("gpsTelemetry")) entity.setGpsTelemetry(Boolean.TRUE.equals(modules.get("gpsTelemetry")));
        if (modules.containsKey("requiresGpsHours")) entity.setRequiresGpsHours(Boolean.TRUE.equals(modules.get("requiresGpsHours")));
        if (modules.containsKey("pdiCommissioning")) entity.setPdiCommissioning(Boolean.TRUE.equals(modules.get("pdiCommissioning")));
        if (modules.containsKey("mobileOffline")) entity.setMobileOffline(Boolean.TRUE.equals(modules.get("mobileOffline")));
        if (modules.containsKey("parts3dTwin")) entity.setParts3dTwin(Boolean.TRUE.equals(modules.get("parts3dTwin")));
        if (modules.containsKey("rmaInspection")) entity.setRmaInspection(Boolean.TRUE.equals(modules.get("rmaInspection")));
        if (modules.containsKey("rebateQuota")) entity.setRebateQuota(Boolean.TRUE.equals(modules.get("rebateQuota")));
        if (modules.containsKey("oemSubrogation")) entity.setOemSubrogation(Boolean.TRUE.equals(modules.get("oemSubrogation")));
        if (modules.containsKey("erpIntegration")) entity.setErpIntegration(Boolean.TRUE.equals(modules.get("erpIntegration")));
        if (modules.containsKey("tradeUpstream")) entity.setTradeUpstream(Boolean.TRUE.equals(modules.get("tradeUpstream")));
        entity.setUpdatedAt(Instant.now());
        TenantEntity saved = tenantRepository.save(entity);
        dualWriteService.syncTenantEntitlements(saved, RequestContext.current().personaId());
        return toDto(saved);
    }

    @PatchMapping("/{tenantId}/masking")
    @Transactional
    public Map<String, Object> updateMasking(
            @PathVariable String tenantId,
            @RequestBody Map<String, Boolean> masking
    ) {
        RequestContext.requirePersona("p9", "ops");
        requireTenantScope(tenantId, "p9");
        TenantEntity entity = findTenantOrThrow(tenantId);
        if ("MASTER_DISTRIBUTOR".equalsIgnoreCase(entity.getBusinessMode())) {
            boolean disablingDownstreamMask = masking.containsKey("maskDownstreamToUpstream")
                    && !Boolean.TRUE.equals(masking.get("maskDownstreamToUpstream"));
            boolean disablingGpsMask = masking.containsKey("maskGpsLocationToUpstream")
                    && !Boolean.TRUE.equals(masking.get("maskGpsLocationToUpstream"));
            boolean disablingPhotoRedaction = masking.containsKey("requirePhotoRedactionForUpstream")
                    && !Boolean.TRUE.equals(masking.get("requirePhotoRedactionForUpstream"));
            if (disablingDownstreamMask || disablingGpsMask || disablingPhotoRedaction) {
                throw new ApiException(
                        HttpStatus.UNPROCESSABLE_ENTITY,
                        "DOUBLE_BLIND_REDLINE_IMMUTABLE",
                        "MASTER_DISTRIBUTOR tenants cannot disable OEM double-blind redlines (maskDownstreamToUpstream, maskGpsLocationToUpstream, requirePhotoRedactionForUpstream)."
                );
            }
        }
        if (masking.containsKey("maskDownstreamToUpstream")) {
            entity.setMaskDownstreamToUpstream(Boolean.TRUE.equals(masking.get("maskDownstreamToUpstream")));
        }
        if (masking.containsKey("maskUpstreamToDownstream")) {
            entity.setMaskUpstreamToDownstream(Boolean.TRUE.equals(masking.get("maskUpstreamToDownstream")));
        }
        if (masking.containsKey("maskGpsLocationToUpstream")) {
            entity.setMaskGpsLocationToUpstream(Boolean.TRUE.equals(masking.get("maskGpsLocationToUpstream")));
        }
        if (masking.containsKey("requirePhotoRedactionForUpstream")) {
            entity.setRequirePhotoRedactionForUpstream(Boolean.TRUE.equals(masking.get("requirePhotoRedactionForUpstream")));
        }
        if (masking.containsKey("disableHouseAccountCarveout")) {
            entity.setDisableHouseAccountCarveout(Boolean.TRUE.equals(masking.get("disableHouseAccountCarveout")));
        }
        entity.setUpdatedAt(Instant.now());
        TenantEntity saved = tenantRepository.save(entity);
        dualWriteService.syncIdentityMaskingPolicy(saved);
        return toDto(saved);
    }

    public record StatusRequest(@NotBlank String status) {}

    @PatchMapping("/{tenantId}/status")
    @Transactional
    public Map<String, Object> updateStatus(
            @PathVariable String tenantId,
            @Valid @RequestBody StatusRequest req
    ) {
        RequestContext.requirePlatformOps();
        TenantEntity entity = findTenantOrThrow(tenantId);
        String nextStatus = req.status().trim().toUpperCase();
        if (!"ACTIVE".equals(nextStatus) && !"SUSPENDED".equals(nextStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TENANT_STATUS", "Status must be ACTIVE or SUSPENDED");
        }
        entity.setStatus(nextStatus);
        entity.setUpdatedAt(Instant.now());
        return toDto(tenantRepository.save(entity));
    }

    private TenantEntity findTenantOrThrow(String tenantId) {
        return tenantRepository.findById(tenantId)
                .or(() -> tenantRepository.findByTenantCodeIgnoreCase(tenantId))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TENANT_NOT_FOUND", "Tenant not found: " + tenantId));
    }

    private Map<String, Object> toDto(TenantEntity t) {
        Map<String, Object> modules = new LinkedHashMap<>();
        modules.put("gpsTelemetry", t.isGpsTelemetry());
        modules.put("requiresGpsHours", t.isRequiresGpsHours());
        modules.put("pdiCommissioning", t.isPdiCommissioning());
        modules.put("mobileOffline", t.isMobileOffline());
        modules.put("parts3dTwin", t.isParts3dTwin());
        modules.put("rmaInspection", t.isRmaInspection());
        modules.put("rebateQuota", t.isRebateQuota());
        modules.put("oemSubrogation", t.isOemSubrogation());
        modules.put("erpIntegration", t.isErpIntegration());
        modules.put("tradeUpstream", t.isTradeUpstream());

        Map<String, Object> masking = new LinkedHashMap<>();
        masking.put("maskDownstreamToUpstream", t.isMaskDownstreamToUpstream());
        masking.put("maskUpstreamToDownstream", t.isMaskUpstreamToDownstream());
        masking.put("maskGpsLocationToUpstream", t.isMaskGpsLocationToUpstream());
        masking.put("requirePhotoRedactionForUpstream", t.isRequirePhotoRedactionForUpstream());
        masking.put("disableHouseAccountCarveout", t.isDisableHouseAccountCarveout());

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", t.getTenantId());
        dto.put("code", t.getTenantCode());
        dto.put("nameZh", t.getBrandNameZh());
        dto.put("nameEn", t.getBrandNameEn());
        dto.put("businessMode", t.getBusinessMode());
        dto.put("status", t.getStatus());
        dto.put("preset", t.getActivePreset());
        dto.put("erpConnectorName", t.getErpConnectorName());
        dto.put("defaultCurrency", t.getDefaultCurrency());
        dto.put("modules", modules);
        dto.put("masking", masking);
        dto.put("updatedAt", t.getUpdatedAt().toString());
        return dto;
    }
}
