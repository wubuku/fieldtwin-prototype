package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Telematics alarm & geofence dispatch record aligned with DDL table `telematics_alarms`.
 */
@Entity
@Table(name = "telematics_alarms")
public class TelematicsAlarmEntity {

    @Id
    @Column(name = "alarm_id", length = 64, nullable = false)
    private String alarmId;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "serial_no", length = 64, nullable = false)
    private String serialNo;

    @Column(name = "alarm_type", length = 40, nullable = false)
    private String alarmType;

    @Column(name = "severity", length = 24, nullable = false)
    private String severity;

    @Column(name = "message", length = 300, nullable = false)
    private String message;

    @Column(name = "work_order_no", length = 64)
    private String workOrderNo;

    @Column(name = "status", length = 32, nullable = false)
    private String status;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public TelematicsAlarmEntity() {
    }

    public String getAlarmId() { return alarmId; }
    public void setAlarmId(String alarmId) { this.alarmId = alarmId; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getSerialNo() { return serialNo; }
    public void setSerialNo(String serialNo) { this.serialNo = serialNo; }

    public String getAlarmType() { return alarmType; }
    public void setAlarmType(String alarmType) { this.alarmType = alarmType; }

    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }

    public String getMessage() { return message; }
    public void setMessage(String message) { this.message = message; }

    public String getWorkOrderNo() { return workOrderNo; }
    public void setWorkOrderNo(String workOrderNo) { this.workOrderNo = workOrderNo; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
