package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "end_user_tickets")
public class EndUserTicketEntity {

    @Id
    @Column(name = "ticket_no", length = 64, nullable = false)
    private String ticketNo;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "serial_no", length = 64, nullable = false)
    private String serialNo;

    @Column(name = "scenario_type", length = 32, nullable = false)
    private String scenarioType;

    @Column(name = "status", length = 32, nullable = false)
    private String status;

    @Column(name = "custody_status", length = 32, nullable = false)
    private String custodyStatus;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public EndUserTicketEntity() {
    }

    public String getTicketNo() { return ticketNo; }
    public void setTicketNo(String ticketNo) { this.ticketNo = ticketNo; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getSerialNo() { return serialNo; }
    public void setSerialNo(String serialNo) { this.serialNo = serialNo; }

    public String getScenarioType() { return scenarioType; }
    public void setScenarioType(String scenarioType) { this.scenarioType = scenarioType; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getCustodyStatus() { return custodyStatus; }
    public void setCustodyStatus(String custodyStatus) { this.custodyStatus = custodyStatus; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
