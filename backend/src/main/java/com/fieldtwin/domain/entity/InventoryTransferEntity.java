package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "inventory_transfers")
public class InventoryTransferEntity {

    @Id
    @Column(name = "transfer_id", length = 64)
    private String transferId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "inv_item_id", nullable = false, length = 64)
    private String invItemId;

    @Column(name = "from_facility_code", nullable = false, length = 64)
    private String fromFacilityCode;

    @Column(name = "to_facility_code", nullable = false, length = 64)
    private String toFacilityCode;

    @Column(name = "quantity", nullable = false, precision = 12, scale = 2)
    private BigDecimal quantity;

    @Column(name = "status", nullable = false, length = 32)
    private String status = "IXF_COMPLETE";

    @Column(name = "notes", length = 512)
    private String notes;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public String getTransferId() { return transferId; }
    public void setTransferId(String transferId) { this.transferId = transferId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getInvItemId() { return invItemId; }
    public void setInvItemId(String invItemId) { this.invItemId = invItemId; }
    public String getFromFacilityCode() { return fromFacilityCode; }
    public void setFromFacilityCode(String fromFacilityCode) { this.fromFacilityCode = fromFacilityCode; }
    public String getToFacilityCode() { return toFacilityCode; }
    public void setToFacilityCode(String toFacilityCode) { this.toFacilityCode = toFacilityCode; }
    public BigDecimal getQuantity() { return quantity; }
    public void setQuantity(BigDecimal quantity) { this.quantity = quantity; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
