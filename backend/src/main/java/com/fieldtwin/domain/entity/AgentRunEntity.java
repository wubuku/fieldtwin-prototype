package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "agent_runs")
public class AgentRunEntity {

    @Id
    @Column(name = "run_id", length = 64)
    private String runId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "persona_id", nullable = false, length = 32)
    private String personaId;

    @Column(name = "action_code", nullable = false, length = 64)
    private String actionCode;

    @Column(name = "target_resource", nullable = false, length = 128)
    private String targetResource;

    @Column(name = "decision", nullable = false, length = 32)
    private String decision;

    @Column(name = "error_code", length = 64)
    private String errorCode;

    @Column(name = "detail_text", columnDefinition = "TEXT")
    private String detailText;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public String getRunId() { return runId; }
    public void setRunId(String runId) { this.runId = runId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getPersonaId() { return personaId; }
    public void setPersonaId(String personaId) { this.personaId = personaId; }
    public String getActionCode() { return actionCode; }
    public void setActionCode(String actionCode) { this.actionCode = actionCode; }
    public String getTargetResource() { return targetResource; }
    public void setTargetResource(String targetResource) { this.targetResource = targetResource; }
    public String getDecision() { return decision; }
    public void setDecision(String decision) { this.decision = decision; }
    public String getErrorCode() { return errorCode; }
    public void setErrorCode(String errorCode) { this.errorCode = errorCode; }
    public String getDetailText() { return detailText; }
    public void setDetailText(String detailText) { this.detailText = detailText; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
