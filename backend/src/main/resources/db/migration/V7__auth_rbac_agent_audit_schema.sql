-- ============================================================================
-- FieldTwin Flyway Migration V7: Decoupled RBAC Identity (5-State + MERGED),
-- Temporal Party Identifications, Control-Plane SSO Bindings & Agent Audit Runs
-- ============================================================================

CREATE TABLE user_logins (
    user_login_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64) NOT NULL,
    username VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL,
    superseded_by_user_login_id VARCHAR(64),
    persona_code VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE user_login_security_groups (
    binding_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    user_login_id VARCHAR(64) NOT NULL,
    security_group_code VARCHAR(64) NOT NULL,
    scoped_party_id VARCHAR(64),
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE party_identifications (
    ident_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64) NOT NULL,
    party_id_type_code VARCHAR(64) NOT NULL,
    id_value VARCHAR(128) NOT NULL,
    effective_from VARCHAR(32) NOT NULL,
    effective_thru VARCHAR(32),
    status VARCHAR(32) NOT NULL DEFAULT 'VALID'
);

CREATE TABLE platform_user_tenant_bindings (
    binding_id VARCHAR(64) PRIMARY KEY,
    external_sso_sub VARCHAR(128) NOT NULL,
    platform_role_code VARCHAR(32) NOT NULL,
    tenant_id VARCHAR(64),
    user_login_id VARCHAR(64),
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE agent_runs (
    run_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    persona_id VARCHAR(32) NOT NULL,
    action_code VARCHAR(64) NOT NULL,
    target_resource VARCHAR(128) NOT NULL,
    decision VARCHAR(32) NOT NULL,
    error_code VARCHAR(64),
    detail_text TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_user_logins_tenant ON user_logins (tenant_id, status);
CREATE INDEX idx_ulsg_tenant ON user_login_security_groups (tenant_id, user_login_id);
CREATE INDEX idx_party_ids_tenant ON party_identifications (tenant_id, party_id);
CREATE INDEX idx_agent_runs_tenant ON agent_runs (tenant_id, created_at);
