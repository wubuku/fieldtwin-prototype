package com.fieldtwin.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.service.JwtTokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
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
    private final JwtTokenService jwtTokenService;
    private final ObjectMapper objectMapper;
    private final boolean allowDemoHeaders;

    public RequestContextFilter(
            TenantRepository tenantRepository,
            JwtTokenService jwtTokenService,
            ObjectMapper objectMapper,
            @Value("${fieldtwin.auth.allow-demo-headers:true}") boolean allowDemoHeaders
    ) {
        this.tenantRepository = tenantRepository;
        this.jwtTokenService = jwtTokenService;
        this.objectMapper = objectMapper;
        this.allowDemoHeaders = allowDemoHeaders;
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
            RequestContext.setAuthenticated(
                    claims.tenantId(),
                    claims.personaId(),
                    claims.userLoginId(),
                    claims.username()
            );
        } else {
            boolean isPublicAuthOrHealth = path.equals("/api/v1/health")
                    || path.equals("/api/v1/auth/login")
                    || path.equals("/api/v1/auth/demo-accounts")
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
            filterChain.doFilter(request, response);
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
