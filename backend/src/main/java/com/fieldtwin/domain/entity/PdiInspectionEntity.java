package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "pdi_inspections")
public class PdiInspectionEntity {

    @Id
    @Column(name = "pdi_no", length = 64, nullable = false)
    private String pdiNo;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "serial_no", length = 64, nullable = false)
    private String serialNo;

    @Column(name = "dealer_code", length = 32, nullable = false)
    private String dealerCode;

    @Column(name = "checklist_completed", nullable = false)
    private boolean checklistCompleted;

    @Column(name = "status", length = 32, nullable = false)
    private String status;

    @Column(name = "activated_at")
    private Instant activatedAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public PdiInspectionEntity() {
    }

    public String getPdiNo() { return pdiNo; }
    public void setPdiNo(String pdiNo) { this.pdiNo = pdiNo; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getSerialNo() { return serialNo; }
    public void setSerialNo(String serialNo) { this.serialNo = serialNo; }

    public String getDealerCode() { return dealerCode; }
    public void setDealerCode(String dealerCode) { this.dealerCode = dealerCode; }

    public boolean isChecklistCompleted() { return checklistCompleted; }
    public void setChecklistCompleted(boolean checklistCompleted) { this.checklistCompleted = checklistCompleted; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getActivatedAt() { return activatedAt; }
    public void setActivatedAt(Instant activatedAt) { this.activatedAt = activatedAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
