package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "products")
public class ProductEntity {

    @Id
    @Column(name = "product_code", length = 64)
    private String productCode;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "product_name", nullable = false)
    private String productName;

    @Column(name = "product_type", nullable = false, length = 32)
    private String productType = "GOOD";

    @Column(name = "maturity_level", nullable = false, length = 8)
    private String maturityLevel = "L3";

    @Column(name = "is_serialized", nullable = false)
    private boolean serialized;

    @Column(name = "category_tag", nullable = false, length = 64)
    private String categoryTag;

    @Column(name = "warranty_obligor_code", nullable = false, length = 64)
    private String warrantyObligorCode;

    @Column(name = "standard_unit_cost_cad", nullable = false, precision = 14, scale = 2)
    private BigDecimal standardUnitCostCad = BigDecimal.ZERO;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getProductCode() { return productCode; }
    public void setProductCode(String productCode) { this.productCode = productCode; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getProductName() { return productName; }
    public void setProductName(String productName) { this.productName = productName; }
    public String getProductType() { return productType; }
    public void setProductType(String productType) { this.productType = productType; }
    public String getMaturityLevel() { return maturityLevel; }
    public void setMaturityLevel(String maturityLevel) { this.maturityLevel = maturityLevel; }
    public boolean isSerialized() { return serialized; }
    public void setSerialized(boolean serialized) { this.serialized = serialized; }
    public String getCategoryTag() { return categoryTag; }
    public void setCategoryTag(String categoryTag) { this.categoryTag = categoryTag; }
    public String getWarrantyObligorCode() { return warrantyObligorCode; }
    public void setWarrantyObligorCode(String warrantyObligorCode) { this.warrantyObligorCode = warrantyObligorCode; }
    public BigDecimal getStandardUnitCostCad() { return standardUnitCostCad; }
    public void setStandardUnitCostCad(BigDecimal standardUnitCostCad) { this.standardUnitCostCad = standardUnitCostCad; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
