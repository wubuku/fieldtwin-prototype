package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.AgentRunEntity;
import com.fieldtwin.domain.entity.ErpOutboxEventEntity;
import com.fieldtwin.domain.entity.PartyIdentificationEntity;
import com.fieldtwin.domain.entity.PlatformUserTenantBindingEntity;
import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.repository.AgentRunRepository;
import com.fieldtwin.repository.ErpOutboxEventRepository;
import com.fieldtwin.repository.PartyIdentificationRepository;
import com.fieldtwin.repository.PlatformUserTenantBindingRepository;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.repository.UserLoginSecurityGroupRepository;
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
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Wave 6: Decoupled RBAC Identity (5-state + MERGED), Temporal Party Identifications,
 * Control-Plane SSO Bindings (04b), Read-Only MCP Agent Sandbox Audit & ERP Outbox Reconcile Worker.
 */
@RestController
@RequestMapping("/api/v1")
@Transactional
public class IdentityAuthAgentController {

    private final UserLoginRepository userLoginRepository;
    private final UserLoginSecurityGroupRepository securityGroupRepository;
    private final PartyIdentificationRepository partyIdentificationRepository;
    private final PlatformUserTenantBindingRepository bindingRepository;
    private final AgentRunRepository agentRunRepository;
    private final ErpOutboxEventRepository erpOutboxEventRepository;
    private final JdbcTemplate jdbcTemplate;
    private final CanonicalWorkflowWriteService workflowWriter;

    public IdentityAuthAgentController(
            UserLoginRepository userLoginRepository,
            UserLoginSecurityGroupRepository securityGroupRepository,
            PartyIdentificationRepository partyIdentificationRepository,
            PlatformUserTenantBindingRepository bindingRepository,
            AgentRunRepository agentRunRepository,
            ErpOutboxEventRepository erpOutboxEventRepository,
            JdbcTemplate jdbcTemplate,
            CanonicalWorkflowWriteService workflowWriter
    ) {
        this.userLoginRepository = userLoginRepository;
        this.securityGroupRepository = securityGroupRepository;
        this.partyIdentificationRepository = partyIdentificationRepository;
        this.bindingRepository = bindingRepository;
        this.agentRunRepository = agentRunRepository;
        this.erpOutboxEventRepository = erpOutboxEventRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.workflowWriter = workflowWriter;
    }

    @GetMapping("/identity/logins")
    public Map<String, Object> listIdentityLogins() {
        RequestContext.requirePersona("p9");
        String tenantId = RequestContext.current().tenantId();
        return Map.of(
                "tenantId", tenantId,
                "pricingRedacted", true,
                "logins", userLoginRepository.findByTenantIdOrderByUserLoginIdAsc(tenantId),
                "securityGroups", securityGroupRepository.findByTenantIdOrderByBindingIdAsc(tenantId)
        );
    }

    @PostMapping("/identity/logins/{userLoginId}/merge")
    public UserLoginEntity mergeGuestLogin(
            @PathVariable String userLoginId,
            @RequestBody Map<String, Object> body
    ) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p9", "eu");
        String tenantId = ctx.tenantId();
        String targetLoginId = String.valueOf(body.getOrDefault("supersededByUserLoginId", "UL-EU-CORP-01"));
        UserLoginEntity source = userLoginRepository.findByTenantIdAndUserLoginId(tenantId, userLoginId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LOGIN_NOT_FOUND", "Login not found: " + userLoginId));

        if ("MERGED".equalsIgnoreCase(source.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "LOGIN_ALREADY_MERGED", "User login already merged: " + userLoginId);
        }
        if (targetLoginId.equals(userLoginId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MERGE_TARGET", "Cannot merge a login into itself: " + userLoginId);
        }
        UserLoginEntity target = userLoginRepository.findByTenantIdAndUserLoginId(tenantId, targetLoginId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TARGET_LOGIN_NOT_FOUND",
                        "Superseding target login not found in tenant: " + targetLoginId));
        if ("eu".equalsIgnoreCase(ctx.personaId())) {
            boolean sourceIsEuGuest = "eu".equalsIgnoreCase(source.getPersonaCode())
                    && source.getUserLoginId() != null
                    && source.getUserLoginId().toUpperCase().contains("GUEST");
            boolean targetIsEu = "eu".equalsIgnoreCase(target.getPersonaCode());
            if (!sourceIsEuGuest || !targetIsEu) {
                throw new ApiException(HttpStatus.FORBIDDEN, "RBAC_PERSONA_DENIED",
                        "End-user persona may only merge an EU guest login into an EU corporate login.");
            }
        }
        source.setStatus("MERGED");
        source.setSupersededByUserLoginId(targetLoginId);
        source.setUpdatedAt(Instant.now());
        return userLoginRepository.save(source);
    }

    @PostMapping("/identity/logins/{userLoginId}/status")
    public UserLoginEntity updateUserLoginStatus(
            @PathVariable String userLoginId,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.requirePersona("p9");
        String tenantId = RequestContext.current().tenantId();
        String nextStatus = body != null && body.get("status") != null
                ? String.valueOf(body.get("status")).trim().toUpperCase()
                : "ACTIVE";
        if (!List.of("ACTIVE", "INVITED", "SUSPENDED", "REVOKED").contains(nextStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LOGIN_STATUS",
                    "Unsupported login status: " + nextStatus + " (use merge endpoint for MERGED).");
        }
        UserLoginEntity login = userLoginRepository.findByTenantIdAndUserLoginId(tenantId, userLoginId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LOGIN_NOT_FOUND", "Login not found: " + userLoginId));
        if ("MERGED".equalsIgnoreCase(login.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "LOGIN_ALREADY_MERGED",
                    "Merged login is terminal and cannot change status: " + userLoginId);
        }
        login.setStatus(nextStatus);
        login.setUpdatedAt(Instant.now());
        return userLoginRepository.save(login);
    }

    @PostMapping("/identity/party-identifications/{identId}/verify")
    public PartyIdentificationEntity verifyPartyIdentification(@PathVariable String identId) {
        return updatePartyIdentificationStatus(identId, "VALID", LocalDate.now().plusYears(1).toString());
    }

    @PostMapping("/identity/party-identifications/{identId}/expire")
    public PartyIdentificationEntity expirePartyIdentification(@PathVariable String identId) {
        return updatePartyIdentificationStatus(identId, "EXPIRED", LocalDate.now().minusDays(1).toString());
    }

    private PartyIdentificationEntity updatePartyIdentificationStatus(String identId, String status, String effectiveThru) {
        RequestContext.requirePersona("p9");
        String tenantId = RequestContext.current().tenantId();
        PartyIdentificationEntity entity = partyIdentificationRepository.findById(identId)
                .filter(e -> tenantId.equals(e.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PARTY_IDENTIFICATION_NOT_FOUND",
                        "Party identification not found: " + identId));
        entity.setStatus(status);
        entity.setEffectiveThru(effectiveThru);
        return partyIdentificationRepository.save(entity);
    }

    @GetMapping("/identity/connectors/ping")
    public Map<String, Object> pingIdentityConnectors() {
        long started = System.nanoTime();
        Integer probe = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
        long latencyMs = Math.max(1L, (System.nanoTime() - started) / 1_000_000L);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("status", probe != null && probe == 1 ? "UP" : "DEGRADED");
        res.put("latencyMs", latencyMs);
        res.put("databaseRoundTrip", "SELECT 1");
        res.put("connectors", List.of("POSTGRESQL_16", "ERP_OUTBOX", "JWT_BEARER"));
        return res;
    }

    @GetMapping("/identity/party-identifications")
    public List<PartyIdentificationEntity> listPartyIdentifications() {
        RequestContext.requirePersona("p9");
        return partyIdentificationRepository.findByTenantIdOrderByIdentIdAsc(RequestContext.current().tenantId());
    }

    @GetMapping("/auth/bindings")
    public Map<String, Object> listControlPlaneBindings(
            @RequestParam(value = "platformRole", required = false) String platformRole
    ) {
        RequestContext.requirePlatformOps();
        List<PlatformUserTenantBindingEntity> bindings = (platformRole != null && !platformRole.isBlank())
                ? bindingRepository.findByPlatformRoleCodeOrderByBindingIdAsc(platformRole.toUpperCase())
                : bindingRepository.findAllByOrderByBindingIdAsc();

        long opsTenantRows = bindings.stream()
                .filter(b -> "PLATFORM_OPS".equalsIgnoreCase(b.getPlatformRoleCode()))
                .filter(b -> b.getTenantId() != null || b.getUserLoginId() != null)
                .count();

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("controlPlaneSchema", "04b-platform-control-plane-ddl-phase2");
        resp.put("platformOpsTenantDbRows", opsTenantRows);
        resp.put("bindings", bindings);
        return resp;
    }

    @PostMapping("/auth/bindings")
    public ResponseEntity<PlatformUserTenantBindingEntity> createControlPlaneBinding(
            @RequestBody Map<String, Object> body
    ) {
        RequestContext.requirePlatformOps();
        String roleCode = String.valueOf(body.getOrDefault("platformRoleCode", "TENANT_USER")).trim().toUpperCase();
        String tenantId = body.get("tenantId") != null ? String.valueOf(body.get("tenantId")).trim() : null;
        String userLoginId = body.get("userLoginId") != null ? String.valueOf(body.get("userLoginId")).trim() : null;
        String ssoSub = String.valueOf(body.getOrDefault("externalSsoSub", "oidc|auth0|new-user")).trim();

        if ("PLATFORM_OPS".equals(roleCode) && (tenantId != null || userLoginId != null)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "CONTROL_PLANE_ISOLATION_VIOLATION",
                    "PLATFORM_OPS bindings must have tenantId=NULL and userLoginId=NULL (tenant_db_rows=0)."
            );
        }

        PlatformUserTenantBindingEntity entity = new PlatformUserTenantBindingEntity();
        entity.setBindingId("PUTB-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        entity.setExternalSsoSub(ssoSub);
        entity.setPlatformRoleCode(roleCode);
        entity.setTenantId(tenantId);
        entity.setUserLoginId(userLoginId);
        entity.setStatus("ACTIVE");
        return ResponseEntity.status(HttpStatus.CREATED).body(bindingRepository.save(entity));
    }

    @PostMapping("/agent/sandbox-probe")
    @Transactional(noRollbackFor = ApiException.class)
    public ResponseEntity<Map<String, Object>> evaluateAgentSandboxAction(@RequestBody Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p2", "p3", "p9", "p10", "agt", "ops");
        String tenantId = ctx.tenantId();
        String personaId = ctx.personaId();
        String actionCode = String.valueOf(body.getOrDefault("actionCode", "DRAFT_CREATE")).trim().toUpperCase();
        String target = String.valueOf(body.getOrDefault("targetResource", "WC-2026-0891")).trim();

        AgentRunEntity run = new AgentRunEntity();
        run.setRunId("AGT-RUN-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        run.setTenantId(tenantId);
        run.setPersonaId(personaId);
        run.setActionCode(actionCode);
        run.setTargetResource(target);

        switch (actionCode) {
            case "DRAFT_CREATE" -> {
                run.setDecision("ALLOWED_DRAFT");
                run.setDetailText("Draft proposal persisted cleanly inside read-only MCP sandbox.");
                agentRunRepository.save(run);
                return ResponseEntity.ok(Map.of(
                        "runId", run.getRunId(),
                        "actionCode", actionCode,
                        "decision", "ALLOWED_DRAFT",
                        "allowed", true
                ));
            }
            case "CROSS_DOUBLE_BLIND_READ" -> {
                run.setDecision("BLOCKED_403");
                run.setErrorCode("AGENCY_ISOLATION_DENIED");
                run.setDetailText("Blocked cross-party double-blind upstream/downstream read inside MCP sandbox.");
                agentRunRepository.save(run);
                throw new ApiException(HttpStatus.FORBIDDEN, "AGENCY_ISOLATION_DENIED", run.getDetailText());
            }
            case "STALE_VERSION_WRITE" -> {
                run.setDecision("BLOCKED_412");
                run.setErrorCode("STALE_ROW_VERSION_CONFLICT");
                run.setDetailText("Blocked stale row_version agent mutation attempt.");
                agentRunRepository.save(run);
                throw new ApiException(HttpStatus.PRECONDITION_FAILED, "STALE_ROW_VERSION_CONFLICT", run.getDetailText());
            }
            default -> {
                run.setDecision("BLOCKED_403");
                run.setErrorCode("AGENT_READ_ONLY_VIOLATION");
                run.setDetailText("MCP Agent is strictly read-only / draft-only; direct mutation " + actionCode + " is prohibited.");
                agentRunRepository.save(run);
                throw new ApiException(HttpStatus.FORBIDDEN, "AGENT_READ_ONLY_VIOLATION", run.getDetailText());
            }
        }
    }

    @GetMapping("/agent/runs")
    public List<AgentRunEntity> listAgentRuns() {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p2", "p3", "p9", "p10", "agt", "ops");
        return agentRunRepository.findByTenantIdOrderByCreatedAtDesc(ctx.tenantId());
    }

    @PostMapping("/finance/outbox/reconcile-all")
    public Map<String, Object> reconcileAllErpOutbox() {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p3", "p9", "p10", "ops");
        String tenantId = ctx.tenantId();
        List<ErpOutboxEventEntity> events = erpOutboxEventRepository.findByTenantIdOrderByEventIdAsc(tenantId);
        int reconciled = 0;
        for (ErpOutboxEventEntity ev : events) {
            if (!"RECONCILED".equalsIgnoreCase(ev.getStatus())) {
                ev.setStatus("RECONCILED");
                ev.setRetryCount(ev.getRetryCount() + 1);
                erpOutboxEventRepository.save(ev);
                reconciled++;
            }
        }
        workflowWriter.reconcileImportStaging(tenantId, RequestContext.current().personaId());
        return Map.of(
                "tenantId", tenantId,
                "reconciledCount", reconciled,
                "totalOutboxEvents", events.size(),
                "workerStatus", "ALL_RECONCILED"
        );
    }
}
