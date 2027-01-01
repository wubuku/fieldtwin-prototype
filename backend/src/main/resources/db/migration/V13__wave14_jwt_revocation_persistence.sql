-- Wave 14: Persist revoked JWT jti entries in DB so logout revocation survives restarts (H2 + PG16 compatible)
CREATE TABLE revoked_jwt_tokens (
    jti VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    user_login_id VARCHAR(64),
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_revoked_jwt_expires_at ON revoked_jwt_tokens(expires_at);
