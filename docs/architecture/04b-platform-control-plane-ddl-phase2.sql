-- ============================================================================
-- FieldTwin Platform Control-Plane DDL (Phase-2 Extension — Non-Tenant Plane)
-- ============================================================================
-- Purpose:
--   Closes UX->DDL Traceability Item #35 (OPS Platform Operations 30-minute
--   time-boxed read-only support elevation, e.g. TICKET-2026-0412) and
--   provides pre-tenant-resolution SSO login routing + cross-tenant PLATFORM_OPS
--   identity binding (`platform_user_tenant_bindings`).
--
-- Security Boundary:
--   Strictly isolated in the SaaS Platform Control Plane alongside `tenants`.
--   MUST NOT be mixed into the 83 tenant-scoped FORCE RLS tables in
--   `04-postgresql-ddl-draft.sql`, preserving the core invariant:
--     84 tenant-core tables = 1 `tenants` + 83 FORCE RLS tables (332 policies),
--     plus 2 control-plane tables in this file (`platform_support_elevations`,
--     `platform_user_tenant_bindings`).
-- ============================================================================

CREATE TABLE IF NOT EXISTS platform_support_elevations (
    elevation_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ops_user_login_id          TEXT NOT NULL,
    target_tenant_id           UUID NOT NULL REFERENCES tenants(tenant_id),
    support_ticket_code        TEXT NOT NULL,
    approved_by_tenant_admin_id TEXT NOT NULL,
    access_mode                TEXT NOT NULL DEFAULT 'READ_ONLY_AUDIT'
                               CHECK (access_mode IN ('READ_ONLY_AUDIT')),
    reason_summary             TEXT NOT NULL,
    granted_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at                 TIMESTAMPTZ NOT NULL,
    revoked_at                 TIMESTAMPTZ NULL,
    revoked_by_user_login_id   TEXT NULL,
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_elevation_max_30m
        CHECK (expires_at > granted_at AND expires_at <= granted_at + INTERVAL '30 minutes'),
    CONSTRAINT chk_elevation_revoke_after_grant
        CHECK (revoked_at IS NULL OR revoked_at >= granted_at)
);

CREATE INDEX IF NOT EXISTS idx_platform_support_elevations_active
    ON platform_support_elevations (target_tenant_id, ops_user_login_id, expires_at DESC)
    WHERE revoked_at IS NULL;

-- Append-only guard: forbid DELETE or mutation of granted audit fields;
-- allow ONLY one-time transition from revoked_at IS NULL -> NOT NULL.
CREATE OR REPLACE FUNCTION guard_platform_support_elevation_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'platform_support_elevations is append-only; DELETE is forbidden';
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF OLD.revoked_at IS NOT NULL THEN
            RAISE EXCEPTION 'Elevation % is already revoked and immutable', OLD.elevation_id;
        END IF;

        IF NEW.elevation_id <> OLD.elevation_id
           OR NEW.ops_user_login_id <> OLD.ops_user_login_id
           OR NEW.target_tenant_id <> OLD.target_tenant_id
           OR NEW.support_ticket_code <> OLD.support_ticket_code
           OR NEW.approved_by_tenant_admin_id <> OLD.approved_by_tenant_admin_id
           OR NEW.access_mode <> OLD.access_mode
           OR NEW.reason_summary <> OLD.reason_summary
           OR NEW.granted_at <> OLD.granted_at
           OR NEW.expires_at <> OLD.expires_at
           OR NEW.revoked_at IS NULL
        THEN
            RAISE EXCEPTION 'Only one-time revocation (revoked_at / revoked_by_user_login_id) is permitted on platform_support_elevations';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_platform_support_elevation_mutation ON platform_support_elevations;
CREATE TRIGGER trg_guard_platform_support_elevation_mutation
    BEFORE UPDATE OR DELETE ON platform_support_elevations
    FOR EACH ROW
    EXECUTE FUNCTION guard_platform_support_elevation_mutation();

-- ============================================================================
-- 2. Cross-Tenant SSO Login Routing & PLATFORM_OPS Control-Plane Binding
-- ============================================================================
-- Resolves an authenticated SSO subject (`external_auth_id`) to its tenant(s)
-- BEFORE `app.tenant_id` / `app.scoped_party_id` session GUCs are set, avoiding the
-- RLS chicken-and-egg problem during login. Also serves as the sole authoritative
-- home for cross-tenant `PLATFORM_OPS` accounts (removed from tenant-scoped
-- `user_login_security_groups` in `04-postgresql-ddl-draft.sql`).
CREATE TABLE IF NOT EXISTS platform_user_tenant_bindings (
    binding_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_auth_id   VARCHAR(255) NOT NULL, -- OIDC / SSO sub or service principal ID
    tenant_id          UUID NULL REFERENCES tenants(tenant_id), -- NULL allowed ONLY for PLATFORM_OPS
    user_login_id      UUID NULL, -- tenant-scoped user_logins.user_login_id (NULL for PLATFORM_OPS or pending INVITED)
    platform_role_code VARCHAR(48) NOT NULL DEFAULT 'TENANT_USER'
                       CHECK (platform_role_code IN ('TENANT_USER', 'PLATFORM_OPS')),
    default_role_hint  VARCHAR(48), -- UI landing hint only; authoritative RBAC lives in user_login_security_groups
    status_id          VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
                       CHECK (status_id IN ('ACTIVE', 'INVITED', 'SUSPENDED', 'REVOKED')),
    is_default_tenant  BOOLEAN NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_binding_platform_ops_scope CHECK (
        (platform_role_code = 'PLATFORM_OPS' AND tenant_id IS NULL AND user_login_id IS NULL)
        OR (platform_role_code = 'TENANT_USER' AND tenant_id IS NOT NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_platform_bindings_tenant_user
    ON platform_user_tenant_bindings (external_auth_id, tenant_id)
    WHERE tenant_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_platform_bindings_platform_ops
    ON platform_user_tenant_bindings (external_auth_id)
    WHERE platform_role_code = 'PLATFORM_OPS';

CREATE INDEX IF NOT EXISTS idx_platform_bindings_auth_active
    ON platform_user_tenant_bindings (external_auth_id, status_id);
