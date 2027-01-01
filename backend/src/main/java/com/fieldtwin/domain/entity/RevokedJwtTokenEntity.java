package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "revoked_jwt_tokens")
public class RevokedJwtTokenEntity {

    @Id
    @Column(name = "jti", length = 64)
    private String jti;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "user_login_id", length = 64)
    private String userLoginId;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "revoked_at", nullable = false)
    private Instant revokedAt = Instant.now();

    public RevokedJwtTokenEntity() {
    }

    public RevokedJwtTokenEntity(String jti, String tenantId, String userLoginId, Instant expiresAt, Instant revokedAt) {
        this.jti = jti;
        this.tenantId = tenantId;
        this.userLoginId = userLoginId;
        this.expiresAt = expiresAt;
        this.revokedAt = revokedAt;
    }

    public String getJti() { return jti; }
    public void setJti(String jti) { this.jti = jti; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getUserLoginId() { return userLoginId; }
    public void setUserLoginId(String userLoginId) { this.userLoginId = userLoginId; }
    public Instant getExpiresAt() { return expiresAt; }
    public void setExpiresAt(Instant expiresAt) { this.expiresAt = expiresAt; }
    public Instant getRevokedAt() { return revokedAt; }
    public void setRevokedAt(Instant revokedAt) { this.revokedAt = revokedAt; }
}
