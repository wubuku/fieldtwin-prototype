package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "inventory_items")
public class InventoryItemEntity {

    @Id
    @Column(name = "inv_item_id", length = 64)
    private String invItemId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "product_code", nullable = false, length = 64)
    private String productCode;

    @Column(name = "facility_code", nullable = false, length = 64)
    private String facilityCode;

    @Column(name = "owner_party_code", nullable = false, length = 64)
    private String ownerPartyCode;

    @Column(name = "lot_code", length = 64)
    private String lotCode;

    @Column(name = "qoh", nullable = false, precision = 12, scale = 2)
    private BigDecimal qoh = BigDecimal.ZERO;

    @Column(name = "atp", nullable = false, precision = 12, scale = 2)
    private BigDecimal atp = BigDecimal.ZERO;

    @Column(name = "unit_cost_cad", nullable = false, precision = 14, scale = 2)
    private BigDecimal unitCostCad = BigDecimal.ZERO;

    @Column(name = "min_stock_threshold", nullable = false, precision = 12, scale = 2)
    private BigDecimal minStockThreshold = BigDecimal.ZERO;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getInvItemId() { return invItemId; }
    public void setInvItemId(String invItemId) { this.invItemId = invItemId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getProductCode() { return productCode; }
    public void setProductCode(String productCode) { this.productCode = productCode; }
    public String getFacilityCode() { return facilityCode; }
    public void setFacilityCode(String facilityCode) { this.facilityCode = facilityCode; }
    public String getOwnerPartyCode() { return ownerPartyCode; }
    public void setOwnerPartyCode(String ownerPartyCode) { this.ownerPartyCode = ownerPartyCode; }
    public String getLotCode() { return lotCode; }
    public void setLotCode(String lotCode) { this.lotCode = lotCode; }
    public BigDecimal getQoh() { return qoh; }
    public void setQoh(BigDecimal qoh) { this.qoh = qoh; }
    public BigDecimal getAtp() { return atp; }
    public void setAtp(BigDecimal atp) { this.atp = atp; }
    public BigDecimal getUnitCostCad() { return unitCostCad; }
    public void setUnitCostCad(BigDecimal unitCostCad) { this.unitCostCad = unitCostCad; }
    public BigDecimal getMinStockThreshold() { return minStockThreshold; }
    public void setMinStockThreshold(BigDecimal minStockThreshold) { this.minStockThreshold = minStockThreshold; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
