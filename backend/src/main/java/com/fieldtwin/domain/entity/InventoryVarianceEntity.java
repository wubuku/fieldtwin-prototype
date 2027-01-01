package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "inventory_variances")
public class InventoryVarianceEntity {

    @Id
    @Column(name = "variance_id", length = 64, nullable = false)
    private String varianceId;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "count_plan_no", length = 64, nullable = false)
    private String countPlanNo;

    @Column(name = "inv_item_id", length = 64)
    private String invItemId;

    @Column(name = "product_code", length = 64)
    private String productCode;

    @Column(name = "facility_code", length = 64)
    private String facilityCode;

    @Column(name = "system_qty", precision = 12, scale = 2, nullable = false)
    private BigDecimal systemQty = BigDecimal.ZERO;

    @Column(name = "counted_qty", precision = 12, scale = 2, nullable = false)
    private BigDecimal countedQty = BigDecimal.ZERO;

    @Column(name = "variance_qty", precision = 12, scale = 2, nullable = false)
    private BigDecimal varianceQty = BigDecimal.ZERO;

    @Column(name = "reason_code", length = 32, nullable = false)
    private String reasonCode = "SHRINKAGE";

    @Column(name = "status", length = 32, nullable = false)
    private String status = "POSTED_APPEND_ONLY";

    @Column(name = "noted_by", length = 64, nullable = false)
    private String notedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getVarianceId() { return varianceId; }
    public void setVarianceId(String varianceId) { this.varianceId = varianceId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getCountPlanNo() { return countPlanNo; }
    public void setCountPlanNo(String countPlanNo) { this.countPlanNo = countPlanNo; }
    public String getInvItemId() { return invItemId; }
    public void setInvItemId(String invItemId) { this.invItemId = invItemId; }
    public String getProductCode() { return productCode; }
    public void setProductCode(String productCode) { this.productCode = productCode; }
    public String getFacilityCode() { return facilityCode; }
    public void setFacilityCode(String facilityCode) { this.facilityCode = facilityCode; }
    public BigDecimal getSystemQty() { return systemQty; }
    public void setSystemQty(BigDecimal systemQty) { this.systemQty = systemQty; }
    public BigDecimal getCountedQty() { return countedQty; }
    public void setCountedQty(BigDecimal countedQty) { this.countedQty = countedQty; }
    public BigDecimal getVarianceQty() { return varianceQty; }
    public void setVarianceQty(BigDecimal varianceQty) { this.varianceQty = varianceQty; }
    public String getReasonCode() { return reasonCode; }
    public void setReasonCode(String reasonCode) { this.reasonCode = reasonCode; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getNotedBy() { return notedBy; }
    public void setNotedBy(String notedBy) { this.notedBy = notedBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
