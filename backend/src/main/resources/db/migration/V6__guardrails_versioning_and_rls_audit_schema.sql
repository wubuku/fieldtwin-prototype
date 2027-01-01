-- ============================================================================
-- FieldTwin Flyway Migration V6: Production Guardrails, Row Versioning,
-- Idempotency Keys & RLS Security Audit Logs
-- ============================================================================

ALTER TABLE warranty_claims ADD COLUMN IF NOT EXISTS row_version INT NOT NULL DEFAULT 1;
ALTER TABLE warranty_claims ADD COLUMN IF NOT EXISTS client_submission_id VARCHAR(128);
ALTER TABLE channel_agreements ADD COLUMN IF NOT EXISTS row_version INT NOT NULL DEFAULT 1;
ALTER TABLE fixed_assets ADD COLUMN IF NOT EXISTS row_version INT NOT NULL DEFAULT 1;

CREATE TABLE idempotency_keys (
    idempotency_key VARCHAR(128) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    http_method VARCHAR(16) NOT NULL,
    request_path VARCHAR(256) NOT NULL,
    response_status INT NOT NULL,
    response_body TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE rls_security_audit_logs (
    audit_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    persona_id VARCHAR(32) NOT NULL,
    probe_type VARCHAR(64) NOT NULL,
    target_resource VARCHAR(128) NOT NULL,
    rows_leaked INT NOT NULL DEFAULT 0,
    blocked_by VARCHAR(64) NOT NULL,
    verdict VARCHAR(32) NOT NULL,
    detail_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_rls_audit_tenant ON rls_security_audit_logs (tenant_id, created_at);
CREATE INDEX idx_idempotency_tenant ON idempotency_keys (tenant_id, created_at);
