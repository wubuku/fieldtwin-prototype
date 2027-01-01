package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "ops_elevation_sessions")
public class OpsElevationSessionEntity {

    @Id
    @Column(name = "session_id", length = 64, nullable = false)
    private String sessionId;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "operator_code", length = 64, nullable = false)
    private String operatorCode;

    @Column(name = "mode", length = 24, nullable = false)
    private String mode;

    @Column(name = "ttl_minutes", nullable = false)
    private int ttlMinutes;

    @Column(name = "status", length = 24, nullable = false)
    private String status;

    @Column(name = "revoked_once", nullable = false)
    private boolean revokedOnce;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public OpsElevationSessionEntity() {
    }

    public String getSessionId() { return sessionId; }
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getOperatorCode() { return operatorCode; }
    public void setOperatorCode(String operatorCode) { this.operatorCode = operatorCode; }

    public String getMode() { return mode; }
    public void setMode(String mode) { this.mode = mode; }

    public int getTtlMinutes() { return ttlMinutes; }
    public void setTtlMinutes(int ttlMinutes) { this.ttlMinutes = ttlMinutes; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public boolean isRevokedOnce() { return revokedOnce; }
    public void setRevokedOnce(boolean revokedOnce) { this.revokedOnce = revokedOnce; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
