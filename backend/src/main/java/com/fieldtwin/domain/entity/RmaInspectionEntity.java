package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "rma_inspections")
public class RmaInspectionEntity {

    @Id
    @Column(name = "rma_no", length = 64, nullable = false)
    private String rmaNo;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "claim_no", length = 64, nullable = false)
    private String claimNo;

    @Column(name = "serial_no", length = 64, nullable = false)
    private String serialNo;

    @Column(name = "dock_status", length = 40, nullable = false)
    private String dockStatus;

    @Column(name = "lab_verdict", length = 40, nullable = false)
    private String labVerdict;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public RmaInspectionEntity() {
    }

    public String getRmaNo() { return rmaNo; }
    public void setRmaNo(String rmaNo) { this.rmaNo = rmaNo; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getClaimNo() { return claimNo; }
    public void setClaimNo(String claimNo) { this.claimNo = claimNo; }

    public String getSerialNo() { return serialNo; }
    public void setSerialNo(String serialNo) { this.serialNo = serialNo; }

    public String getDockStatus() { return dockStatus; }
    public void setDockStatus(String dockStatus) { this.dockStatus = dockStatus; }

    public String getLabVerdict() { return labVerdict; }
    public void setLabVerdict(String labVerdict) { this.labVerdict = labVerdict; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
