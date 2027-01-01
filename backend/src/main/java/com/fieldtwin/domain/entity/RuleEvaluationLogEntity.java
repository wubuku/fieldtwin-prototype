package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "rule_evaluation_logs")
public class RuleEvaluationLogEntity {

    @Id
    @Column(name = "eval_id", length = 64)
    private String evalId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "domain_type", nullable = false, length = 32)
    private String domainType;

    @Column(name = "aggregate_ref", nullable = false, length = 64)
    private String aggregateRef;

    @Column(name = "agreement_no", nullable = false, length = 64)
    private String agreementNo;

    @Column(name = "schema_version", nullable = false, length = 24)
    private String schemaVersion;

    @Column(name = "verdict", nullable = false, length = 48)
    private String verdict;

    @Column(name = "approval_tier_required", length = 32)
    private String approvalTierRequired;

    @Column(name = "base_approved_cad", precision = 14, scale = 2)
    private BigDecimal baseApprovedCad;

    @Column(name = "override_delta_cad", precision = 14, scale = 2)
    private BigDecimal overrideDeltaCad;

    @Column(name = "total_approved_cad", precision = 14, scale = 2)
    private BigDecimal totalApprovedCad;

    @Column(name = "trace_json", nullable = false, columnDefinition = "TEXT")
    private String traceJson;

    @Column(name = "evaluated_by", nullable = false, length = 64)
    private String evaluatedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getEvalId() { return evalId; }
    public void setEvalId(String evalId) { this.evalId = evalId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getDomainType() { return domainType; }
    public void setDomainType(String domainType) { this.domainType = domainType; }
    public String getAggregateRef() { return aggregateRef; }
    public void setAggregateRef(String aggregateRef) { this.aggregateRef = aggregateRef; }
    public String getAgreementNo() { return agreementNo; }
    public void setAgreementNo(String agreementNo) { this.agreementNo = agreementNo; }
    public String getSchemaVersion() { return schemaVersion; }
    public void setSchemaVersion(String schemaVersion) { this.schemaVersion = schemaVersion; }
    public String getVerdict() { return verdict; }
    public void setVerdict(String verdict) { this.verdict = verdict; }
    public String getApprovalTierRequired() { return approvalTierRequired; }
    public void setApprovalTierRequired(String approvalTierRequired) { this.approvalTierRequired = approvalTierRequired; }
    public BigDecimal getBaseApprovedCad() { return baseApprovedCad; }
    public void setBaseApprovedCad(BigDecimal baseApprovedCad) { this.baseApprovedCad = baseApprovedCad; }
    public BigDecimal getOverrideDeltaCad() { return overrideDeltaCad; }
    public void setOverrideDeltaCad(BigDecimal overrideDeltaCad) { this.overrideDeltaCad = overrideDeltaCad; }
    public BigDecimal getTotalApprovedCad() { return totalApprovedCad; }
    public void setTotalApprovedCad(BigDecimal totalApprovedCad) { this.totalApprovedCad = totalApprovedCad; }
    public String getTraceJson() { return traceJson; }
    public void setTraceJson(String traceJson) { this.traceJson = traceJson; }
    public String getEvaluatedBy() { return evaluatedBy; }
    public void setEvaluatedBy(String evaluatedBy) { this.evaluatedBy = evaluatedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
