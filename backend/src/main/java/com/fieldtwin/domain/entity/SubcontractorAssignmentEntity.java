package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "subcontractor_assignments")
public class SubcontractorAssignmentEntity {

    @Id
    @Column(name = "assignment_id", length = 64, nullable = false)
    private String assignmentId;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "work_order_no", length = 64, nullable = false)
    private String workOrderNo;

    @Column(name = "serial_no", length = 64, nullable = false)
    private String serialNo;

    @Column(name = "subcontractor_name", length = 120, nullable = false)
    private String subcontractorName;

    @Column(name = "status", length = 40, nullable = false)
    private String status;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public SubcontractorAssignmentEntity() {
    }

    public String getAssignmentId() { return assignmentId; }
    public void setAssignmentId(String assignmentId) { this.assignmentId = assignmentId; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getWorkOrderNo() { return workOrderNo; }
    public void setWorkOrderNo(String workOrderNo) { this.workOrderNo = workOrderNo; }

    public String getSerialNo() { return serialNo; }
    public void setSerialNo(String serialNo) { this.serialNo = serialNo; }

    public String getSubcontractorName() { return subcontractorName; }
    public void setSubcontractorName(String subcontractorName) { this.subcontractorName = subcontractorName; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
