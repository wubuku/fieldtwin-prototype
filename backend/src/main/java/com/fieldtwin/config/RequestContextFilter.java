package com.fieldtwin.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.domain.entity.UserLoginEntity;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.repository.UserLoginRepository;
import com.fieldtwin.service.JwtTokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.UnexpectedRollbackException;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

/**
 * Resolves per-request tenant & persona context from either:
 * 1) Verified `Authorization: Bearer <HS256-JWT>` (authoritative; ignores client-spoofed X-* headers)
 * 2) `X-Tenant-Id` / `X-Persona-Id` demo headers (when `fieldtwin.auth.allow-demo-headers=true`)
 *
 * Also enforces tenant-level SUSPENDED write locks (HTTP 423 LOCKED) on mutating API calls.
 */
@Component("fieldTwinRequestContextFilter")
public class RequestContextFilter extends OncePerRequestFilter {

    private static final Set<String> WRITE_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");

    private final TenantRepository tenantRepository;
    private final UserLoginRepository userLoginRepository;
    private final JwtTokenService jwtTokenService;
    private final ObjectMapper objectMapper;
    private final boolean allowDemoHeaders;
    private final JdbcTemplate jdbcTemplate;
    private final TransactionTemplate transactionTemplate;
    private final String dbEngine;
    private final boolean rlsRuntimeRoleEnabled;

    public RequestContextFilter(
            TenantRepository tenantRepository,
            UserLoginRepository userLoginRepository,
            JwtTokenService jwtTokenService,
            ObjectMapper objectMapper,
            @Value("${fieldtwin.auth.allow-demo-headers:true}") boolean allowDemoHeaders,
            JdbcTemplate jdbcTemplate,
            PlatformTransactionManager transactionManager,
            @Value("${fieldtwin.db-engine:H2_POSTGRES_MODE}") String dbEngine,
            @Value("${fieldtwin.rls.runtime-role-enabled:true}") boolean rlsRuntimeRoleEnabled
    ) {
        this.tenantRepository = tenantRepository;
        this.userLoginRepository = userLoginRepository;
        this.jwtTokenService = jwtTokenService;
        this.objectMapper = objectMapper;
        this.allowDemoHeaders = allowDemoHeaders;
        this.jdbcTemplate = jdbcTemplate;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.dbEngine = dbEngine;
        this.rlsRuntimeRoleEnabled = rlsRuntimeRoleEnabled;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String path = request.getRequestURI();
        String method = request.getMethod().toUpperCase();
        String authHeader = request.getHeader("Authorization");

        if (authHeader != null && !authHeader.isBlank()) {
            if (!authHeader.startsWith("Bearer ")) {
                writeJsonError(response, HttpStatus.UNAUTHORIZED, "INVALID_AUTH_HEADER",
                        "Authorization header must use Bearer <token> scheme.");
                return;
            }
            String token = authHeader.substring("Bearer ".length()).trim();
            Optional<JwtTokenService.VerifiedClaims> verified = jwtTokenService.verifyToken(token);
            if (verified.isEmpty()) {
                writeJsonError(response, HttpStatus.UNAUTHORIZED, "INVALID_OR_EXPIRED_TOKEN",
                        "Bearer JWT is invalid, expired, or has been revoked.");
                return;
            }
            JwtTokenService.VerifiedClaims claims = verified.get();
            if (claims.userLoginId() != null && !claims.userLoginId().isBlank()) {
                Optional<UserLoginEntity> loginOpt = userLoginRepository.findById(claims.userLoginId());
                if (loginOpt.isPresent() && !"ACTIVE".equalsIgnoreCase(loginOpt.get().getStatus())) {
                    writeJsonError(response, HttpStatus.UNAUTHORIZED, "ACCOUNT_REVOKED_OR_SUSPENDED",
                            "User login " + claims.userLoginId() + " is " + loginOpt.get().getStatus()
                                    + "; active session token has been rejected.");
                    return;
                }
            }
            RequestContext.setAuthenticated(
                    claims.tenantId(),
                    claims.personaId(),
                    claims.userLoginId(),
                    claims.username()
            );
        } else {
            boolean isPublicAuthOrHealth = path.equals("/api/v1/health")
                    || path.equals("/api/v1/auth/login")
                    || "OPTIONS".equals(method);

            if (path.startsWith("/api/v1/") && !allowDemoHeaders && !isPublicAuthOrHealth) {
                writeJsonError(response, HttpStatus.UNAUTHORIZED, "AUTH_REQUIRED",
                        "Strict JWT mode is enabled; provide Authorization: Bearer <token>.");
                return;
            }
            String tenantId = request.getHeader("X-Tenant-Id");
            String personaId = request.getHeader("X-Persona-Id");
            RequestContext.set(tenantId, personaId);
        }

        try {
            boolean isTenantControlPlane = path.startsWith("/api/v1/tenants");
            boolean isAuthPath = path.startsWith("/api/v1/auth/");
            if (path.startsWith("/api/v1/") && WRITE_METHODS.contains(method) && !isTenantControlPlane && !isAuthPath) {
                String activeTenantId = RequestContext.current().tenantId();
                Optional<TenantEntity> tenantOpt = tenantRepository.findById(activeTenantId)
                        .or(() -> tenantRepository.findByTenantCodeIgnoreCase(activeTenantId));
                if (tenantOpt.isPresent() && "SUSPENDED".equalsIgnoreCase(tenantOpt.get().getStatus())) {
                    writeJsonError(response, HttpStatus.LOCKED, "TENANT_SUSPENDED_LOCKED",
                            "Tenant " + tenantOpt.get().getTenantCode()
                                    + " is SUSPENDED; all write mutations are blocked (HTTP 423 LOCKED).");
                    return;
                }
            }
            boolean applyRuntimeRls = rlsRuntimeRoleEnabled
                    && "POSTGRESQL_16".equalsIgnoreCase(dbEngine)
                    && path.startsWith("/api/v1/")
                    && !path.startsWith("/api/v1/auth/")
                    && !path.equals("/api/v1/health")
                    && !"OPTIONS".equals(method);
            if (applyRuntimeRls) {
                final IOException[] ioErr = new IOException[1];
                final ServletException[] servletErr = new ServletException[1];
                try {
                    transactionTemplate.executeWithoutResult(status -> {
                        try {
                            jdbcTemplate.execute("SET LOCAL ROLE fieldtwin_app");
                            String tenant = RequestContext.current().tenantId();
                            jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant', ?, true)", String.class, tenant);
                            jdbcTemplate.queryForObject("SELECT set_config('app.current_tenant_id', ?, true)", String.class, tenant);
                            jdbcTemplate.queryForObject("SELECT set_config('app.tenant_id', ?, true)", String.class, tenant);
                            boolean isOpsControlPlane = path.startsWith("/api/v1/tenants")
                                    || path.startsWith("/api/v1/canonical/audit")
                                    || path.startsWith("/api/v1/identity/")
                                    || path.startsWith("/api/v1/ops/")
                                    || path.startsWith("/api/v1/workspace-state");
                            boolean hasActiveElevation = false;
                            if (RequestContext.current().isPlatformOps() && !isOpsControlPlane) {
                                try {
                                    Integer activeElev = jdbcTemplate.queryForObject(
                                            "SELECT COUNT(*) FROM platform_support_elevations WHERE target_tenant_id = ? AND revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP",
                                            Integer.class, tenant);
                                    hasActiveElevation = activeElev != null && activeElev > 0;
                                } catch (Exception ignored) {
                                    hasActiveElevation = false;
                                }
                            }
                            String role = (RequestContext.current().isPlatformOps() && (isOpsControlPlane || hasActiveElevation))
                                    ? "platform_ops" : "tenant_user";
                            jdbcTemplate.queryForObject("SELECT set_config('app.current_role', ?, true)", String.class, role);
                            String scoped = RequestContext.current().isDealerScoped() ? "DLR-001" : "";
                            jdbcTemplate.queryForObject("SELECT set_config('app.scoped_party_id', ?, true)", String.class, scoped);
                            filterChain.doFilter(request, response);
                        } catch (IOException e) {
                            ioErr[0] = e;
                        } catch (ServletException e) {
                            servletErr[0] = e;
                        }
                    });
                } catch (UnexpectedRollbackException rollbackOnly) {
                    if (response.getStatus() < 400 && !response.isCommitted()) {
                        throw rollbackOnly;
                    }
                }
                if (ioErr[0] != null) throw ioErr[0];
                if (servletErr[0] != null) throw servletErr[0];
            } else {
                filterChain.doFilter(request, response);
            }
        } finally {
            RequestContext.clear();
        }
    }

    private void writeJsonError(
            HttpServletResponse response,
            HttpStatus status,
            String errorCode,
            String message
    ) throws IOException {
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        objectMapper.writeValue(response.getWriter(), Map.of(
                "errorCode", errorCode,
                "status", status.value(),
                "message", message,
                "timestamp", Instant.now().toString()
        ));
    }
}
