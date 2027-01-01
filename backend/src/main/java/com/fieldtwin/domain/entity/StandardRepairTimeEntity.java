package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "standard_repair_times")
public class StandardRepairTimeEntity {

    @Id
    @Column(name = "srt_id", length = 64)
    private String srtId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "product_code", nullable = false, length = 64)
    private String productCode;

    @Column(name = "srt_code", nullable = false, length = 64)
    private String srtCode;

    @Column(name = "operation_name", nullable = false)
    private String operationName;

    @Column(name = "standard_hours", nullable = false, precision = 6, scale = 2)
    private BigDecimal standardHours;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getSrtId() { return srtId; }
    public void setSrtId(String srtId) { this.srtId = srtId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getProductCode() { return productCode; }
    public void setProductCode(String productCode) { this.productCode = productCode; }
    public String getSrtCode() { return srtCode; }
    public void setSrtCode(String srtCode) { this.srtCode = srtCode; }
    public String getOperationName() { return operationName; }
    public void setOperationName(String operationName) { this.operationName = operationName; }
    public BigDecimal getStandardHours() { return standardHours; }
    public void setStandardHours(BigDecimal standardHours) { this.standardHours = standardHours; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
