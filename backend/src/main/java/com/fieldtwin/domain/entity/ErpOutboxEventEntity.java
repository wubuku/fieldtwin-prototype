package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "erp_outbox_events")
public class ErpOutboxEventEntity {

    @Id
    @Column(name = "event_id", length = 64, nullable = false)
    private String eventId;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "event_type", length = 48, nullable = false)
    private String eventType;

    @Column(name = "aggregate_ref", length = 64, nullable = false)
    private String aggregateRef;

    @Column(name = "status", length = 32, nullable = false)
    private String status;

    @Column(name = "retry_count", nullable = false)
    private int retryCount;

    @Column(name = "amount_cad", precision = 14, scale = 2, nullable = false)
    private BigDecimal amountCad;

    @Column(name = "fx_rate_usd_cad", precision = 8, scale = 4, nullable = false)
    private BigDecimal fxRateUsdCad;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public ErpOutboxEventEntity() {
    }

    public String getEventId() { return eventId; }
    public void setEventId(String eventId) { this.eventId = eventId; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }

    public String getAggregateRef() { return aggregateRef; }
    public void setAggregateRef(String aggregateRef) { this.aggregateRef = aggregateRef; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public int getRetryCount() { return retryCount; }
    public void setRetryCount(int retryCount) { this.retryCount = retryCount; }

    public BigDecimal getAmountCad() { return amountCad; }
    public void setAmountCad(BigDecimal amountCad) { this.amountCad = amountCad; }

    public BigDecimal getFxRateUsdCad() { return fxRateUsdCad; }
    public void setFxRateUsdCad(BigDecimal fxRateUsdCad) { this.fxRateUsdCad = fxRateUsdCad; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
