package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "bom_inbox_candidates")
public class BomInboxCandidateEntity {

    @Id
    @Column(name = "candidate_id", length = 64, nullable = false)
    private String candidateId;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "product_code", length = 64, nullable = false)
    private String productCode;

    @Column(name = "source_type", length = 32, nullable = false)
    private String sourceType;

    @Column(name = "file_name", length = 255, nullable = false)
    private String fileName;

    @Column(name = "submitted_by", length = 64, nullable = false)
    private String submittedBy;

    @Column(name = "confidence_pct", precision = 5, scale = 2, nullable = false)
    private BigDecimal confidencePct = BigDecimal.ZERO;

    @Column(name = "status", length = 32, nullable = false)
    private String status = "PENDING_REVIEW";

    @Column(name = "decision_note", length = 300)
    private String decisionNote;

    @Column(name = "decided_by", length = 64)
    private String decidedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public String getCandidateId() { return candidateId; }
    public void setCandidateId(String candidateId) { this.candidateId = candidateId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getProductCode() { return productCode; }
    public void setProductCode(String productCode) { this.productCode = productCode; }
    public String getSourceType() { return sourceType; }
    public void setSourceType(String sourceType) { this.sourceType = sourceType; }
    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }
    public String getSubmittedBy() { return submittedBy; }
    public void setSubmittedBy(String submittedBy) { this.submittedBy = submittedBy; }
    public BigDecimal getConfidencePct() { return confidencePct; }
    public void setConfidencePct(BigDecimal confidencePct) { this.confidencePct = confidencePct; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getDecisionNote() { return decisionNote; }
    public void setDecisionNote(String decisionNote) { this.decisionNote = decisionNote; }
    public String getDecidedBy() { return decidedBy; }
    public void setDecidedBy(String decidedBy) { this.decidedBy = decidedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
