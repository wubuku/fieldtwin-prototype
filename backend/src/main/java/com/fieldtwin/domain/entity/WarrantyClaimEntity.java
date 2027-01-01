package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Warranty claim workbench entity aligned with DDL table `warranty_claims`
 * and `upstream_warranty_submissions`.
 */
@Entity
@Table(name = "warranty_claims")
public class WarrantyClaimEntity {

    @Id
    @Column(name = "claim_no", length = 64, nullable = false)
    private String claimNo;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "serial_no", length = 64, nullable = false)
    private String serialNo;

    @Column(name = "model_name", length = 120, nullable = false)
    private String modelName;

    @Column(name = "dealer_code", length = 32, nullable = false)
    private String dealerCode;

    @Column(name = "dealer_name", length = 160, nullable = false)
    private String dealerName;

    @Column(name = "status", length = 32, nullable = false)
    private String status;

    @Column(name = "failure_code", length = 40, nullable = false)
    private String failureCode;

    @Column(name = "summary_zh", length = 260, nullable = false)
    private String summaryZh;

    @Column(name = "summary_en", length = 260, nullable = false)
    private String summaryEn;

    @Column(name = "claimed_amount_cad", precision = 12, scale = 2, nullable = false)
    private BigDecimal claimedAmountCad;

    @Column(name = "approved_amount_cad", precision = 12, scale = 2)
    private BigDecimal approvedAmountCad;

    @Column(name = "parts_cost_cad", precision = 12, scale = 2, nullable = false)
    private BigDecimal partsCostCad;

    @Column(name = "labor_cost_cad", precision = 12, scale = 2, nullable = false)
    private BigDecimal laborCostCad;

    @Column(name = "risk_score", nullable = false)
    private int riskScore;

    @Column(name = "photo_redacted", nullable = false)
    private boolean photoRedacted;

    @Column(name = "upstream_proxy_claim_no", length = 64)
    private String upstreamProxyClaimNo;

    @Column(name = "override_reason", length = 300)
    private String overrideReason;

    @Column(name = "appeal_note", length = 300)
    private String appealNote;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "row_version", nullable = false)
    private int rowVersion = 1;

    @Column(name = "client_submission_id", length = 128)
    private String clientSubmissionId;

    public WarrantyClaimEntity() {
    }

    public String getClaimNo() { return claimNo; }
    public void setClaimNo(String claimNo) { this.claimNo = claimNo; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getSerialNo() { return serialNo; }
    public void setSerialNo(String serialNo) { this.serialNo = serialNo; }

    public String getModelName() { return modelName; }
    public void setModelName(String modelName) { this.modelName = modelName; }

    public String getDealerCode() { return dealerCode; }
    public void setDealerCode(String dealerCode) { this.dealerCode = dealerCode; }

    public String getDealerName() { return dealerName; }
    public void setDealerName(String dealerName) { this.dealerName = dealerName; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getFailureCode() { return failureCode; }
    public void setFailureCode(String failureCode) { this.failureCode = failureCode; }

    public String getSummaryZh() { return summaryZh; }
    public void setSummaryZh(String summaryZh) { this.summaryZh = summaryZh; }

    public String getSummaryEn() { return summaryEn; }
    public void setSummaryEn(String summaryEn) { this.summaryEn = summaryEn; }

    public BigDecimal getClaimedAmountCad() { return claimedAmountCad; }
    public void setClaimedAmountCad(BigDecimal claimedAmountCad) { this.claimedAmountCad = claimedAmountCad; }

    public BigDecimal getApprovedAmountCad() { return approvedAmountCad; }
    public void setApprovedAmountCad(BigDecimal approvedAmountCad) { this.approvedAmountCad = approvedAmountCad; }

    public BigDecimal getPartsCostCad() { return partsCostCad; }
    public void setPartsCostCad(BigDecimal partsCostCad) { this.partsCostCad = partsCostCad; }

    public BigDecimal getLaborCostCad() { return laborCostCad; }
    public void setLaborCostCad(BigDecimal laborCostCad) { this.laborCostCad = laborCostCad; }

    public int getRiskScore() { return riskScore; }
    public void setRiskScore(int riskScore) { this.riskScore = riskScore; }

    public boolean isPhotoRedacted() { return photoRedacted; }
    public void setPhotoRedacted(boolean photoRedacted) { this.photoRedacted = photoRedacted; }

    public String getUpstreamProxyClaimNo() { return upstreamProxyClaimNo; }
    public void setUpstreamProxyClaimNo(String upstreamProxyClaimNo) { this.upstreamProxyClaimNo = upstreamProxyClaimNo; }

    public String getOverrideReason() { return overrideReason; }
    public void setOverrideReason(String overrideReason) { this.overrideReason = overrideReason; }

    public String getAppealNote() { return appealNote; }
    public void setAppealNote(String appealNote) { this.appealNote = appealNote; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public int getRowVersion() { return rowVersion; }
    public void setRowVersion(int rowVersion) { this.rowVersion = rowVersion; }

    public String getClientSubmissionId() { return clientSubmissionId; }
    public void setClientSubmissionId(String clientSubmissionId) { this.clientSubmissionId = clientSubmissionId; }
}
