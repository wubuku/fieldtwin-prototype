package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.OpsElevationSessionEntity;
import com.fieldtwin.repository.OpsElevationSessionRepository;
import com.fieldtwin.service.CanonicalDualWriteService;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Wave 2 Platform Ops (OPS) elevation governance endpoints enforcing:
 * - chk_elevation_max_30m (HTTP 400 ELEVATION_MAX_30M_VIOLATION)
 * - Read-only audit session write block (HTTP 403 READ_ONLY_SESSION_WRITE_DENIED)
 * - One-time revocation guard (HTTP 409 REVOCATION_ALREADY_USED)
 */
@RestController
@RequestMapping("/api/v1/ops/elevations")
public class OpsGovernanceController {

    private static final Set<String> ALLOWED_ACCESS_MODES = Set.of("READ_ONLY", "READ_WRITE", "TEMP_WRITE");
    private static final Set<String> WRITE_ACCESS_MODES = Set.of("READ_WRITE", "TEMP_WRITE");

    private final OpsElevationSessionRepository opsRepo;
    private final CanonicalDualWriteService dualWriteService;

    public OpsGovernanceController(OpsElevationSessionRepository opsRepo, CanonicalDualWriteService dualWriteService) {
        this.opsRepo = opsRepo;
        this.dualWriteService = dualWriteService;
    }

    @GetMapping
    public List<OpsElevationSessionEntity> listSessions() {
        RequestContext.requirePlatformOps();
        return opsRepo.findByTenantIdOrderBySessionIdAsc(RequestContext.current().tenantId());
    }

    @PostMapping("/request")
    @Transactional
    public OpsElevationSessionEntity requestElevation(@RequestBody Map<String, Object> body) {
        RequestContext.requirePlatformOps();
        int ttlMinutes = body.get("ttlMinutes") instanceof Number n ? n.intValue() : 30;
        if (ttlMinutes <= 0 || ttlMinutes > 30) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "ELEVATION_MAX_30M_VIOLATION",
                    "Constraint chk_elevation_max_30m violated: elevation TTL must be between 1 and 30 minutes."
            );
        }
        String sessionId = String.valueOf(body.getOrDefault("sessionId", "TICKET-2026-0412"));
        Object rawMode = body.containsKey("accessMode")
                ? body.get("accessMode")
                : body.getOrDefault("mode", "READ_ONLY");
        String accessMode = String.valueOf(rawMode).trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_ACCESS_MODES.contains(accessMode)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "INVALID_ACCESS_MODE",
                    "Unsupported access mode: " + rawMode + ". Allowed: " + ALLOWED_ACCESS_MODES
            );
        }
        String activeTenantId = RequestContext.current().tenantId();
        OpsElevationSessionEntity rawExisting = opsRepo.findById(sessionId).orElse(null);
        if (rawExisting != null && !activeTenantId.equals(rawExisting.getTenantId())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "SESSION_ID_TENANT_CONFLICT",
                    "Support elevation session ID already belongs to another tenant: " + sessionId
            );
        }
        OpsElevationSessionEntity existing = rawExisting;
        if (existing != null && ("REVOKED".equalsIgnoreCase(existing.getStatus()) || existing.isRevokedOnce())) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "REVOCATION_IRREVERSIBLE",
                    "Revoked support elevation cannot be re-requested or reactivated (one-time revocation is irreversible)."
            );
        }
        OpsElevationSessionEntity session = existing != null ? existing : new OpsElevationSessionEntity();
        session.setSessionId(sessionId);
        session.setTenantId(activeTenantId);
        session.setOperatorCode(String.valueOf(body.getOrDefault("operatorCode", "ops_sre_01")));
        session.setMode(accessMode);
        session.setTtlMinutes(ttlMinutes);
        session.setStatus("ACTIVE");
        session.setRevokedOnce(false);
        session.setUpdatedAt(Instant.now());
        OpsElevationSessionEntity saved = opsRepo.save(session);
        dualWriteService.syncSupportElevation(saved, saved.getTenantId(), "UL-P9-ADMIN");
        return saved;
    }

    @PostMapping("/{sessionId}/write-probe")
    @Transactional(noRollbackFor = ApiException.class)
    public Map<String, Object> probeWrite(@PathVariable String sessionId) {
        RequestContext.requirePlatformOps();
        String tenantId = RequestContext.current().tenantId();
        OpsElevationSessionEntity session = opsRepo.findById(sessionId)
                .filter(s -> tenantId.equals(s.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SESSION_NOT_FOUND", "Elevation session not found: " + sessionId));
        if ("REVOKED".equalsIgnoreCase(session.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ELEVATION_SESSION_REVOKED",
                    "Support elevation session has been revoked.");
        }
        if ("EXPIRED".equalsIgnoreCase(session.getStatus()) || isExpired(session)) {
            if (!"EXPIRED".equalsIgnoreCase(session.getStatus())) {
                session.setStatus("EXPIRED");
                session.setUpdatedAt(Instant.now());
                opsRepo.save(session);
                dualWriteService.syncSupportElevation(session, tenantId, "OPS_TTL_EXPIRED");
            }
            throw new ApiException(HttpStatus.FORBIDDEN, "ELEVATION_SESSION_EXPIRED",
                    "Support elevation session expired (max 30 minutes TTL).");
        }
        String accessMode = session.getMode() == null
                ? "" : session.getMode().trim().toUpperCase(Locale.ROOT);
        if (!WRITE_ACCESS_MODES.contains(accessMode)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "READ_ONLY_SESSION_WRITE_DENIED",
                    "TRIGGER BLOCKED 403: Read-only audit session cannot mutate tenant data."
            );
        }
        return Map.of("sessionId", sessionId, "writeAllowed", true);
    }

    @PostMapping("/{sessionId}/expire")
    @Transactional
    public OpsElevationSessionEntity expireSession(@PathVariable String sessionId) {
        RequestContext.requirePlatformOps();
        String tenantId = RequestContext.current().tenantId();
        OpsElevationSessionEntity session = opsRepo.findById(sessionId)
                .filter(s -> tenantId.equals(s.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SESSION_NOT_FOUND", "Elevation session not found: " + sessionId));
        if ("REVOKED".equalsIgnoreCase(session.getStatus()) || session.isRevokedOnce()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "REVOCATION_IRREVERSIBLE",
                    "Revoked support elevation cannot transition to EXPIRED (one-time revocation is irreversible)."
            );
        }
        if ("EXPIRED".equalsIgnoreCase(session.getStatus())) {
            return session;
        }
        session.setStatus("EXPIRED");
        session.setUpdatedAt(Instant.now());
        OpsElevationSessionEntity saved = opsRepo.save(session);
        dualWriteService.syncSupportElevation(saved, tenantId, "OPS_TTL_EXPIRED");
        return saved;
    }

    @PostMapping("/{sessionId}/reactivate")
    @Transactional
    public OpsElevationSessionEntity reactivateSession(@PathVariable String sessionId) {
        RequestContext.requirePlatformOps();
        String tenantId = RequestContext.current().tenantId();
        OpsElevationSessionEntity session = opsRepo.findById(sessionId)
                .filter(s -> tenantId.equals(s.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SESSION_NOT_FOUND", "Elevation session not found: " + sessionId));
        if ("REVOKED".equalsIgnoreCase(session.getStatus()) || session.isRevokedOnce()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "REVOCATION_IRREVERSIBLE",
                    "Revoked support elevation cannot be reactivated (one-time revocation is irreversible)."
            );
        }
        session.setStatus("ACTIVE");
        session.setUpdatedAt(Instant.now());
        OpsElevationSessionEntity saved = opsRepo.save(session);
        dualWriteService.syncSupportElevation(saved, tenantId, "OPS_TTL_REACTIVATED");
        return saved;
    }

    @PostMapping("/{sessionId}/revoke")
    @Transactional
    public OpsElevationSessionEntity revokeSession(@PathVariable String sessionId) {
        RequestContext.requirePlatformOps();
        String tenantId = RequestContext.current().tenantId();
        OpsElevationSessionEntity session = opsRepo.findById(sessionId)
                .filter(s -> tenantId.equals(s.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SESSION_NOT_FOUND", "Elevation session not found: " + sessionId));
        if (session.isRevokedOnce()) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "REVOCATION_ALREADY_USED",
                    "Only one-time revocation allowed for platform support elevation sessions."
            );
        }
        session.setStatus("REVOKED");
        session.setRevokedOnce(true);
        session.setUpdatedAt(Instant.now());
        OpsElevationSessionEntity saved = opsRepo.save(session);
        dualWriteService.revokeSupportElevation(sessionId, tenantId, RequestContext.current().personaId());
        return saved;
    }

    private boolean isExpired(OpsElevationSessionEntity session) {
        if (session.getUpdatedAt() == null) return false;
        long ttl = session.getTtlMinutes() > 0 ? session.getTtlMinutes() : 30;
        return session.getUpdatedAt().plusSeconds(ttl * 60L).isBefore(Instant.now());
    }
}
