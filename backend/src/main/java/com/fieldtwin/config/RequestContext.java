package com.fieldtwin.config;

import java.util.Set;

/**
 * Per-request multi-tenant and RBAC persona context populated from either a verified
 * HS256 JWT Bearer token (Wave 13 production mode) or X-Tenant-Id / X-Persona-Id headers
 * (demo switcher mode). Used by services and controllers to enforce:
 * - Tenant isolation and SUSPENDED write lock (HTTP 423)
 * - Server-side NO PRICING DTO stripping for restricted personas
 * - Dealer Row-Level Security (RLS) filtering
 * - Upstream OEM GPS/EXIF sanitization
 */
public final class RequestContext {

    private static final Set<String> NO_PRICING_PERSONAS = Set.of(
            "p4", "p6", "p8", "p9", "p11", "eu", "ops", "oem_a"
    );

    private static final Set<String> DEALER_SCOPED_PERSONAS = Set.of(
            "p3", "p4", "p5", "p6", "p7", "p12"
    );

    private static final ThreadLocal<ContextData> HOLDER = new ThreadLocal<>();

    public record ContextData(
            String tenantId,
            String personaId,
            String userLoginId,
            String username,
            String authMode,
            String scopedPartyId
    ) {
        public ContextData(String tenantId, String personaId) {
            this(tenantId, personaId, null, null, "DEMO_HEADER", null);
        }

        public ContextData(
                String tenantId,
                String personaId,
                String userLoginId,
                String username,
                String authMode
        ) {
            this(tenantId, personaId, userLoginId, username, authMode, null);
        }

        public boolean isJwtAuthenticated() {
            return "JWT_BEARER".equals(authMode);
        }

        public boolean isNoPricingPersona() {
            return NO_PRICING_PERSONAS.contains(personaId.toLowerCase());
        }

        public boolean isDealerScoped() {
            return DEALER_SCOPED_PERSONAS.contains(personaId.toLowerCase());
        }

        public boolean isDealerPersona() {
            return isDealerScoped();
        }

        public boolean isOemFactory() {
            return "p11".equalsIgnoreCase(personaId)
                    || "oem_a".equalsIgnoreCase(personaId)
                    || "p8".equalsIgnoreCase(personaId);
        }

        public boolean isPlatformOps() {
            return "ops".equalsIgnoreCase(personaId);
        }

        public String effectiveScopedPartyId() {
            if (scopedPartyId != null && !scopedPartyId.isBlank()) {
                return scopedPartyId.trim();
            }
            return isDealerScoped() ? "DLR-001" : "";
        }
    }

    private RequestContext() {
    }

    public static void set(String tenantId, String personaId) {
        set(tenantId, personaId, null);
    }

    public static void set(String tenantId, String personaId, String scopedPartyId) {
        String normalizedTenant = (tenantId == null || tenantId.isBlank()) ? "blueforce" : tenantId.trim();
        String normalizedPersona = (personaId == null || personaId.isBlank()) ? "p1" : personaId.trim().toLowerCase();
        String normalizedScopedPartyId = scopedPartyId == null || scopedPartyId.isBlank()
                ? null : scopedPartyId.trim();
        HOLDER.set(new ContextData(
                normalizedTenant,
                normalizedPersona,
                null,
                null,
                "DEMO_HEADER",
                normalizedScopedPartyId
        ));
    }

    public static void setAuthenticated(
            String tenantId,
            String personaId,
            String userLoginId,
            String username
    ) {
        setAuthenticated(tenantId, personaId, userLoginId, username, null);
    }

    public static void setAuthenticated(
            String tenantId,
            String personaId,
            String userLoginId,
            String username,
            String scopedPartyId
    ) {
        String normalizedTenant = (tenantId == null || tenantId.isBlank()) ? "blueforce" : tenantId.trim();
        String normalizedPersona = (personaId == null || personaId.isBlank()) ? "p1" : personaId.trim().toLowerCase();
        String normalizedScopedPartyId = scopedPartyId == null || scopedPartyId.isBlank()
                ? null : scopedPartyId.trim();
        HOLDER.set(new ContextData(
                normalizedTenant,
                normalizedPersona,
                userLoginId,
                username,
                "JWT_BEARER",
                normalizedScopedPartyId
        ));
    }

    public static ContextData current() {
        ContextData data = HOLDER.get();
        return data != null ? data : new ContextData("blueforce", "p1");
    }

    public static ContextData requirePersona(String... allowedPersonas) {
        ContextData ctx = current();
        for (String allowed : allowedPersonas) {
            if (allowed != null && allowed.equalsIgnoreCase(ctx.personaId())) {
                return ctx;
            }
        }
        throw new ApiException(
                org.springframework.http.HttpStatus.FORBIDDEN,
                "RBAC_PERSONA_DENIED",
                "Persona " + ctx.personaId() + " is not permitted to perform this operation."
        );
    }

    public static ContextData requirePlatformOps() {
        return requirePersona("ops");
    }

    public static void clear() {
        HOLDER.remove();
    }
}
