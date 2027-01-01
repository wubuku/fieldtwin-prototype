package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "rls_security_audit_logs")
public class RlsSecurityAuditLogEntity {

    @Id
    @Column(name = "audit_id", length = 64)
    private String auditId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "persona_id", nullable = false, length = 32)
    private String personaId;

    @Column(name = "probe_type", nullable = false, length = 64)
    private String probeType;

    @Column(name = "target_resource", nullable = false, length = 128)
    private String targetResource;

    @Column(name = "rows_leaked", nullable = false)
    private Integer rowsLeaked = 0;

    @Column(name = "blocked_by", nullable = false, length = 64)
    private String blockedBy;

    @Column(name = "verdict", nullable = false, length = 32)
    private String verdict;

    @Column(name = "detail_text", columnDefinition = "TEXT")
    private String detailText;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public String getAuditId() {
        return auditId;
    }

    public void setAuditId(String auditId) {
        this.auditId = auditId;
    }

    public String getTenantId() {
        return tenantId;
    }

    public void setTenantId(String tenantId) {
        this.tenantId = tenantId;
    }

    public String getPersonaId() {
        return personaId;
    }

    public void setPersonaId(String personaId) {
        this.personaId = personaId;
    }

    public String getProbeType() {
        return probeType;
    }

    public void setProbeType(String probeType) {
        this.probeType = probeType;
    }

    public String getTargetResource() {
        return targetResource;
    }

    public void setTargetResource(String targetResource) {
        this.targetResource = targetResource;
    }

    public Integer getRowsLeaked() {
        return rowsLeaked;
    }

    public void setRowsLeaked(Integer rowsLeaked) {
        this.rowsLeaked = rowsLeaked;
    }

    public String getBlockedBy() {
        return blockedBy;
    }

    public void setBlockedBy(String blockedBy) {
        this.blockedBy = blockedBy;
    }

    public String getVerdict() {
        return verdict;
    }

    public void setVerdict(String verdict) {
        this.verdict = verdict;
    }

    public String getDetailText() {
        return detailText;
    }

    public void setDetailText(String detailText) {
        this.detailText = detailText;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }
}
