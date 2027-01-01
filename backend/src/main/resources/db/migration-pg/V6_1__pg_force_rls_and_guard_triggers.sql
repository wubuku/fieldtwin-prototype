-- ============================================================================
-- FieldTwin PostgreSQL 16 Production Guardrails (V6.1)
-- Real Kernel-Level FORCE ROW LEVEL SECURITY + PL/pgSQL Immutability & Guard Triggers
-- ============================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'fieldtwin_app') THEN
        CREATE ROLE fieldtwin_app NOLOGIN;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO fieldtwin_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO fieldtwin_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO fieldtwin_app;

-- 1. FORCE RLS on fixed_assets (tenant + optional dealer scope)
ALTER TABLE fixed_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE fixed_assets FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_telematics_tenant_dealer_rls ON fixed_assets;
CREATE POLICY p_telematics_tenant_dealer_rls ON fixed_assets
    USING (
        (COALESCE(current_setting('app.tenant_id', true), '') = '' OR tenant_id = current_setting('app.tenant_id', true))
        AND (COALESCE(current_setting('app.scoped_party_id', true), '') = '' OR dealer_code = current_setting('app.scoped_party_id', true))
    );

-- 2. FORCE RLS on warranty_claims (tenant + optional dealer scope)
ALTER TABLE warranty_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE warranty_claims FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_warranty_claims_tenant_dealer_rls ON warranty_claims;
CREATE POLICY p_warranty_claims_tenant_dealer_rls ON warranty_claims
    USING (
        (COALESCE(current_setting('app.tenant_id', true), '') = '' OR tenant_id = current_setting('app.tenant_id', true))
        AND (COALESCE(current_setting('app.scoped_party_id', true), '') = '' OR dealer_code = current_setting('app.scoped_party_id', true))
    );

-- 3. FORCE RLS on settlement_documents (tenant scope)
ALTER TABLE settlement_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE settlement_documents FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_settlement_tenant_rls ON settlement_documents;
CREATE POLICY p_settlement_tenant_rls ON settlement_documents
    USING (
        COALESCE(current_setting('app.tenant_id', true), '') = '' OR tenant_id = current_setting('app.tenant_id', true)
    );

-- 4. FORCE RLS on channel_agreements (tenant + optional dealer scope)
ALTER TABLE channel_agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_agreements FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_channel_agreements_tenant_rls ON channel_agreements;
CREATE POLICY p_channel_agreements_tenant_rls ON channel_agreements
    USING (
        (COALESCE(current_setting('app.tenant_id', true), '') = '' OR tenant_id = current_setting('app.tenant_id', true))
        AND (COALESCE(current_setting('app.scoped_party_id', true), '') = '' OR dealer_code = current_setting('app.scoped_party_id', true))
    );

-- 5. Append-Only Immutability Trigger for Financial & Audit Ledgers
CREATE OR REPLACE FUNCTION prevent_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'LEDGER_APPEND_ONLY_VIOLATION: Table % is append-only; UPDATE and DELETE are prohibited (use reversal entry).', TG_TABLE_NAME
        USING ERRCODE = '23514';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_settlement_mutation ON settlement_documents;
CREATE TRIGGER trg_prevent_settlement_mutation
    BEFORE UPDATE OR DELETE ON settlement_documents
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

DROP TRIGGER IF EXISTS trg_prevent_rule_eval_log_mutation ON rule_evaluation_logs;
CREATE TRIGGER trg_prevent_rule_eval_log_mutation
    BEFORE UPDATE OR DELETE ON rule_evaluation_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

-- 6. Platform OPS Support Elevation Max 30-Minute Cap Trigger
CREATE OR REPLACE FUNCTION guard_ops_elevation_max_30m()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.ttl_minutes IS NOT NULL AND NEW.ttl_minutes > 30 THEN
        RAISE EXCEPTION 'ELEVATION_MAX_30M_VIOLATION: chk_elevation_max_30m prohibits TTL > 30 minutes (got %).', NEW.ttl_minutes
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_guard_ops_elevation_max_30m ON ops_elevation_sessions;
CREATE TRIGGER trg_guard_ops_elevation_max_30m
    BEFORE INSERT OR UPDATE ON ops_elevation_sessions
    FOR EACH ROW EXECUTE FUNCTION guard_ops_elevation_max_30m();
