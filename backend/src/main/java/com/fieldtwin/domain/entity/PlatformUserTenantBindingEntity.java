package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "platform_user_tenant_bindings")
public class PlatformUserTenantBindingEntity {

    @Id
    @Column(name = "binding_id", length = 64)
    private String bindingId;

    @Column(name = "external_sso_sub", nullable = false, length = 128)
    private String externalSsoSub;

    @Column(name = "platform_role_code", nullable = false, length = 32)
    private String platformRoleCode;

    @Column(name = "tenant_id", length = 64)
    private String tenantId;

    @Column(name = "user_login_id", length = 64)
    private String userLoginId;

    @Column(name = "status", nullable = false, length = 32)
    private String status = "ACTIVE";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public String getBindingId() { return bindingId; }
    public void setBindingId(String bindingId) { this.bindingId = bindingId; }
    public String getExternalSsoSub() { return externalSsoSub; }
    public void setExternalSsoSub(String externalSsoSub) { this.externalSsoSub = externalSsoSub; }
    public String getPlatformRoleCode() { return platformRoleCode; }
    public void setPlatformRoleCode(String platformRoleCode) { this.platformRoleCode = platformRoleCode; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getUserLoginId() { return userLoginId; }
    public void setUserLoginId(String userLoginId) { this.userLoginId = userLoginId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
