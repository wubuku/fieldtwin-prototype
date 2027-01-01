package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "claim_line_items")
public class ClaimLineItemEntity {

    @Id
    @Column(name = "line_item_id", length = 64)
    private String lineItemId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "claim_no", nullable = false, length = 64)
    private String claimNo;

    @Column(name = "line_code", nullable = false, length = 64)
    private String lineCode;

    @Column(name = "line_type", nullable = false, length = 24)
    private String lineType;

    @Column(name = "catalog_match_status", nullable = false, length = 32)
    private String catalogMatchStatus;

    @Column(name = "part_category", length = 40)
    private String partCategory;

    @Column(name = "component_group", length = 40)
    private String componentGroup;

    @Column(name = "claimed_qty", nullable = false, precision = 10, scale = 2)
    private BigDecimal claimedQty;

    @Column(name = "claimed_unit_rate", nullable = false, precision = 12, scale = 2)
    private BigDecimal claimedUnitRate;

    @Column(name = "srt_standard_hours", precision = 8, scale = 2)
    private BigDecimal srtStandardHours;

    @Column(name = "approved_qty", nullable = false, precision = 10, scale = 2)
    private BigDecimal approvedQty;

    @Column(name = "approved_amount_cad", nullable = false, precision = 12, scale = 2)
    private BigDecimal approvedAmountCad;

    @Column(name = "status", nullable = false, length = 32)
    private String status;

    @Column(name = "reason_code", nullable = false, length = 64)
    private String reasonCode;

    @Column(name = "pass_through_oem", length = 64)
    private String passThroughOem;

    @Column(name = "rma_required", nullable = false)
    private boolean rmaRequired;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getLineItemId() { return lineItemId; }
    public void setLineItemId(String lineItemId) { this.lineItemId = lineItemId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getClaimNo() { return claimNo; }
    public void setClaimNo(String claimNo) { this.claimNo = claimNo; }
    public String getLineCode() { return lineCode; }
    public void setLineCode(String lineCode) { this.lineCode = lineCode; }
    public String getLineType() { return lineType; }
    public void setLineType(String lineType) { this.lineType = lineType; }
    public String getCatalogMatchStatus() { return catalogMatchStatus; }
    public void setCatalogMatchStatus(String catalogMatchStatus) { this.catalogMatchStatus = catalogMatchStatus; }
    public String getPartCategory() { return partCategory; }
    public void setPartCategory(String partCategory) { this.partCategory = partCategory; }
    public String getComponentGroup() { return componentGroup; }
    public void setComponentGroup(String componentGroup) { this.componentGroup = componentGroup; }
    public BigDecimal getClaimedQty() { return claimedQty; }
    public void setClaimedQty(BigDecimal claimedQty) { this.claimedQty = claimedQty; }
    public BigDecimal getClaimedUnitRate() { return claimedUnitRate; }
    public void setClaimedUnitRate(BigDecimal claimedUnitRate) { this.claimedUnitRate = claimedUnitRate; }
    public BigDecimal getSrtStandardHours() { return srtStandardHours; }
    public void setSrtStandardHours(BigDecimal srtStandardHours) { this.srtStandardHours = srtStandardHours; }
    public BigDecimal getApprovedQty() { return approvedQty; }
    public void setApprovedQty(BigDecimal approvedQty) { this.approvedQty = approvedQty; }
    public BigDecimal getApprovedAmountCad() { return approvedAmountCad; }
    public void setApprovedAmountCad(BigDecimal approvedAmountCad) { this.approvedAmountCad = approvedAmountCad; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getReasonCode() { return reasonCode; }
    public void setReasonCode(String reasonCode) { this.reasonCode = reasonCode; }
    public String getPassThroughOem() { return passThroughOem; }
    public void setPassThroughOem(String passThroughOem) { this.passThroughOem = passThroughOem; }
    public boolean isRmaRequired() { return rmaRequired; }
    public void setRmaRequired(boolean rmaRequired) { this.rmaRequired = rmaRequired; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
