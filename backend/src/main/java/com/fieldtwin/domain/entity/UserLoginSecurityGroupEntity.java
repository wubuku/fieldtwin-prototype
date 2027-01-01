package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "user_login_security_groups")
public class UserLoginSecurityGroupEntity {

    @Id
    @Column(name = "binding_id", length = 64)
    private String bindingId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "user_login_id", nullable = false, length = 64)
    private String userLoginId;

    @Column(name = "security_group_code", nullable = false, length = 64)
    private String securityGroupCode;

    @Column(name = "scoped_party_id", length = 64)
    private String scopedPartyId;

    @Column(name = "status", nullable = false, length = 32)
    private String status = "ACTIVE";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public String getBindingId() { return bindingId; }
    public void setBindingId(String bindingId) { this.bindingId = bindingId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getUserLoginId() { return userLoginId; }
    public void setUserLoginId(String userLoginId) { this.userLoginId = userLoginId; }
    public String getSecurityGroupCode() { return securityGroupCode; }
    public void setSecurityGroupCode(String securityGroupCode) { this.securityGroupCode = securityGroupCode; }
    public String getScopedPartyId() { return scopedPartyId; }
    public void setScopedPartyId(String scopedPartyId) { this.scopedPartyId = scopedPartyId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
