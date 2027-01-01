package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "subrogation_cases")
public class SubrogationCaseEntity {

    @Id
    @Column(name = "case_no", length = 64, nullable = false)
    private String caseNo;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "claim_no", length = 64, nullable = false)
    private String claimNo;

    @Column(name = "upstream_oem_code", length = 40, nullable = false)
    private String upstreamOemCode;

    @Column(name = "status", length = 40, nullable = false)
    private String status;

    @Column(name = "claimed_recovery_cad", precision = 12, scale = 2, nullable = false)
    private BigDecimal claimedRecoveryCad;

    @Column(name = "counter_offer_cad", precision = 12, scale = 2)
    private BigDecimal counterOfferCad;

    @Column(name = "pricing_redacted_for_oem", nullable = false)
    private boolean pricingRedactedForOem;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public SubrogationCaseEntity() {
    }

    public String getCaseNo() { return caseNo; }
    public void setCaseNo(String caseNo) { this.caseNo = caseNo; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getClaimNo() { return claimNo; }
    public void setClaimNo(String claimNo) { this.claimNo = claimNo; }

    public String getUpstreamOemCode() { return upstreamOemCode; }
    public void setUpstreamOemCode(String upstreamOemCode) { this.upstreamOemCode = upstreamOemCode; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public BigDecimal getClaimedRecoveryCad() { return claimedRecoveryCad; }
    public void setClaimedRecoveryCad(BigDecimal claimedRecoveryCad) { this.claimedRecoveryCad = claimedRecoveryCad; }

    public BigDecimal getCounterOfferCad() { return counterOfferCad; }
    public void setCounterOfferCad(BigDecimal counterOfferCad) { this.counterOfferCad = counterOfferCad; }

    public boolean isPricingRedactedForOem() { return pricingRedactedForOem; }
    public void setPricingRedactedForOem(boolean pricingRedactedForOem) { this.pricingRedactedForOem = pricingRedactedForOem; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
