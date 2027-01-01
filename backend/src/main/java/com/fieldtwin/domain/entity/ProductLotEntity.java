package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "product_lots")
public class ProductLotEntity {

    @Id
    @Column(name = "lot_code", length = 64)
    private String lotCode;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "product_code", nullable = false, length = 64)
    private String productCode;

    @Column(name = "supplier_code", nullable = false, length = 64)
    private String supplierCode;

    @Column(name = "recall_status", nullable = false, length = 32)
    private String recallStatus = "CLEAR";

    @Column(name = "fsb_campaign_code", length = 64)
    private String fsbCampaignCode;

    @Column(name = "affected_units", nullable = false)
    private int affectedUnits;

    @Column(name = "ack_status", nullable = false, length = 32)
    private String ackStatus = "PENDING_ACK";

    @Column(name = "acknowledged_by", length = 64)
    private String acknowledgedBy;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getLotCode() { return lotCode; }
    public void setLotCode(String lotCode) { this.lotCode = lotCode; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getProductCode() { return productCode; }
    public void setProductCode(String productCode) { this.productCode = productCode; }
    public String getSupplierCode() { return supplierCode; }
    public void setSupplierCode(String supplierCode) { this.supplierCode = supplierCode; }
    public String getRecallStatus() { return recallStatus; }
    public void setRecallStatus(String recallStatus) { this.recallStatus = recallStatus; }
    public String getFsbCampaignCode() { return fsbCampaignCode; }
    public void setFsbCampaignCode(String fsbCampaignCode) { this.fsbCampaignCode = fsbCampaignCode; }
    public int getAffectedUnits() { return affectedUnits; }
    public void setAffectedUnits(int affectedUnits) { this.affectedUnits = affectedUnits; }
    public String getAckStatus() { return ackStatus; }
    public void setAckStatus(String ackStatus) { this.ackStatus = ackStatus; }
    public String getAcknowledgedBy() { return acknowledgedBy; }
    public void setAcknowledgedBy(String acknowledgedBy) { this.acknowledgedBy = acknowledgedBy; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
