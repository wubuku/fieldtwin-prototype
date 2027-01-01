package com.fieldtwin.config;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.repository.TenantRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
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
 * Extracts X-Tenant-Id and X-Persona-Id headers into RequestContext and enforces
 * tenant-level SUSPENDED write locks (HTTP 423 LOCKED) on mutating API calls,
 * while permitting Platform OPS status reactivation endpoints.
 */
@Component("fieldTwinRequestContextFilter")
public class RequestContextFilter extends OncePerRequestFilter {

    private static final Set<String> WRITE_METHODS = Set.of("POST", "PUT", "PATCH", "DELETE");

    private final TenantRepository tenantRepository;
    private final ObjectMapper objectMapper;

    public RequestContextFilter(TenantRepository tenantRepository, ObjectMapper objectMapper) {
        this.tenantRepository = tenantRepository;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String tenantId = request.getHeader("X-Tenant-Id");
        String personaId = request.getHeader("X-Persona-Id");
        RequestContext.set(tenantId, personaId);
        try {
            String path = request.getRequestURI();
            String method = request.getMethod().toUpperCase();
            boolean isTenantControlPlane = path.startsWith("/api/v1/tenants");
            if (path.startsWith("/api/v1/") && WRITE_METHODS.contains(method) && !isTenantControlPlane) {
                String activeTenantId = RequestContext.current().tenantId();
                Optional<TenantEntity> tenantOpt = tenantRepository.findById(activeTenantId)
                        .or(() -> tenantRepository.findByTenantCodeIgnoreCase(activeTenantId));
                if (tenantOpt.isPresent() && "SUSPENDED".equalsIgnoreCase(tenantOpt.get().getStatus())) {
                    response.setStatus(HttpStatus.LOCKED.value());
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    objectMapper.writeValue(response.getWriter(), Map.of(
                            "errorCode", "TENANT_SUSPENDED_LOCKED",
                            "status", 423,
                            "message", "Tenant " + tenantOpt.get().getTenantCode()
                                    + " is SUSPENDED; all write mutations are blocked (HTTP 423 LOCKED).",
                            "timestamp", Instant.now().toString()
                    ));
                    return;
                }
            }
            filterChain.doFilter(request, response);
        } finally {
            RequestContext.clear();
        }
    }
}
