package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "mobile_offline_queue")
public class MobileOfflineQueueEntity {

    @Id
    @Column(name = "queue_id", length = 64, nullable = false)
    private String queueId;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "serial_no", length = 64, nullable = false)
    private String serialNo;

    @Column(name = "part_no", length = 64, nullable = false)
    private String partNo;

    @Column(name = "sync_status", length = 32, nullable = false)
    private String syncStatus;

    @Column(name = "client_version", nullable = false)
    private int clientVersion;

    @Column(name = "server_version", nullable = false)
    private int serverVersion;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public MobileOfflineQueueEntity() {
    }

    public String getQueueId() { return queueId; }
    public void setQueueId(String queueId) { this.queueId = queueId; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getSerialNo() { return serialNo; }
    public void setSerialNo(String serialNo) { this.serialNo = serialNo; }

    public String getPartNo() { return partNo; }
    public void setPartNo(String partNo) { this.partNo = partNo; }

    public String getSyncStatus() { return syncStatus; }
    public void setSyncStatus(String syncStatus) { this.syncStatus = syncStatus; }

    public int getClientVersion() { return clientVersion; }
    public void setClientVersion(int clientVersion) { this.clientVersion = clientVersion; }

    public int getServerVersion() { return serverVersion; }
    public void setServerVersion(int serverVersion) { this.serverVersion = serverVersion; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
