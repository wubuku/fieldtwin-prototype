-- ============================================================================
-- FieldTwin Platform Control-Plane DDL (Phase-2 Extension — Non-Tenant Plane)
-- ============================================================================
-- Purpose:
--   Closes UX->DDL Traceability Item #35 (OPS Platform Operations 30-minute
--   time-boxed read-only support elevation, e.g. TICKET-2026-0412).
--
-- Security Boundary:
--   Strictly isolated in the SaaS Platform Control Plane alongside `tenants`.
--   MUST NOT be mixed into the 81 tenant-scoped FORCE RLS tables in
--   `04-postgresql-ddl-draft.sql`, preserving the V5.4 R41 invariant:
--     82 tenant-core tables = 1 `tenants` + 81 FORCE RLS tables (324 policies).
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
