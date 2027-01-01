package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "product_assocs")
public class ProductAssocEntity {

    @Id
    @Column(name = "assoc_id", length = 64)
    private String assocId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "parent_product_code", nullable = false, length = 64)
    private String parentProductCode;

    @Column(name = "child_product_code", nullable = false, length = 64)
    private String childProductCode;

    @Column(name = "assoc_type", nullable = false, length = 32)
    private String assocType = "PRODUCT_COMPONENT";

    @Column(name = "callout_code", length = 16)
    private String calloutCode;

    @Column(name = "mesh_node_id", length = 128)
    private String meshNodeId;

    @Column(name = "quantity", nullable = false, precision = 10, scale = 2)
    private BigDecimal quantity = BigDecimal.ONE;

    @Column(name = "ecn_code", length = 64)
    private String ecnCode;

    @Column(name = "from_date", nullable = false, length = 32)
    private String fromDate;

    @Column(name = "thru_date", length = 32)
    private String thruDate;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getAssocId() { return assocId; }
    public void setAssocId(String assocId) { this.assocId = assocId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getParentProductCode() { return parentProductCode; }
    public void setParentProductCode(String parentProductCode) { this.parentProductCode = parentProductCode; }
    public String getChildProductCode() { return childProductCode; }
    public void setChildProductCode(String childProductCode) { this.childProductCode = childProductCode; }
    public String getAssocType() { return assocType; }
    public void setAssocType(String assocType) { this.assocType = assocType; }
    public String getCalloutCode() { return calloutCode; }
    public void setCalloutCode(String calloutCode) { this.calloutCode = calloutCode; }
    public String getMeshNodeId() { return meshNodeId; }
    public void setMeshNodeId(String meshNodeId) { this.meshNodeId = meshNodeId; }
    public BigDecimal getQuantity() { return quantity; }
    public void setQuantity(BigDecimal quantity) { this.quantity = quantity; }
    public String getEcnCode() { return ecnCode; }
    public void setEcnCode(String ecnCode) { this.ecnCode = ecnCode; }
    public String getFromDate() { return fromDate; }
    public void setFromDate(String fromDate) { this.fromDate = fromDate; }
    public String getThruDate() { return thruDate; }
    public void setThruDate(String thruDate) { this.thruDate = thruDate; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
