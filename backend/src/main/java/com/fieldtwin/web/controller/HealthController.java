package com.fieldtwin.web.controller;

import com.fieldtwin.config.RequestContext;
import com.fieldtwin.repository.TenantRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class HealthController {

    private final TenantRepository tenantRepository;
    private final String dbEngine;

    public HealthController(
            TenantRepository tenantRepository,
            @Value("${fieldtwin.db-engine:H2_POSTGRES_MODE}") String dbEngine
    ) {
        this.tenantRepository = tenantRepository;
        this.dbEngine = dbEngine;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        RequestContext.ContextData ctx = RequestContext.current();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("status", "UP");
        payload.put("service", "fieldtwin-backend");
        payload.put("framework", "Spring Boot 3.3 / JPA / Hibernate / WebMVC");
        payload.put("dbEngine", dbEngine);
        payload.put("tenantCount", tenantRepository.count());
        payload.put("activeTenantId", ctx.tenantId());
        payload.put("activePersonaId", ctx.personaId());
        payload.put("serverTime", Instant.now().toString());
        return payload;
    }
}
