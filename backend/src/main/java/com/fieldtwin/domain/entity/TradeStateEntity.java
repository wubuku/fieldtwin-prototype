package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Cross-border trade, RFQ/PO/SO linkage, and ocean shipment intake state
 * aligned with DDL tables `trade_orders`, `trade_order_links`, and `ocean_shipments`.
 */
@Entity
@Table(name = "trade_orders")
public class TradeStateEntity {

    @Id
    @Column(name = "trade_key", length = 64, nullable = false)
    private String tradeKey;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "downstream_rfq_no", length = 64, nullable = false)
    private String downstreamRfqNo;

    @Column(name = "upstream_rfq_no", length = 64, nullable = false)
    private String upstreamRfqNo;

    @Column(name = "rfq_converted", nullable = false)
    private boolean rfqConverted;

    @Column(name = "upstream_po_no", length = 64, nullable = false)
    private String upstreamPoNo;

    @Column(name = "downstream_so_no", length = 64, nullable = false)
    private String downstreamSoNo;

    @Column(name = "payment_milestone_step", nullable = false)
    private int paymentMilestoneStep;

    @Column(name = "fx_cad_per_usd", precision = 8, scale = 4, nullable = false)
    private BigDecimal fxCadPerUsd;

    @Column(name = "ocean_bl_no", length = 64, nullable = false)
    private String oceanBlNo;

    @Column(name = "container_no", length = 64, nullable = false)
    private String containerNo;

    @Column(name = "customs_status", length = 32, nullable = false)
    private String customsStatus;

    @Column(name = "intake_completed", nullable = false)
    private boolean intakeCompleted;

    @Column(name = "minted_sn_range", length = 80)
    private String mintedSnRange;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public TradeStateEntity() {
    }

    public String getTradeKey() { return tradeKey; }
    public void setTradeKey(String tradeKey) { this.tradeKey = tradeKey; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getDownstreamRfqNo() { return downstreamRfqNo; }
    public void setDownstreamRfqNo(String downstreamRfqNo) { this.downstreamRfqNo = downstreamRfqNo; }

    public String getUpstreamRfqNo() { return upstreamRfqNo; }
    public void setUpstreamRfqNo(String upstreamRfqNo) { this.upstreamRfqNo = upstreamRfqNo; }

    public boolean isRfqConverted() { return rfqConverted; }
    public void setRfqConverted(boolean rfqConverted) { this.rfqConverted = rfqConverted; }

    public String getUpstreamPoNo() { return upstreamPoNo; }
    public void setUpstreamPoNo(String upstreamPoNo) { this.upstreamPoNo = upstreamPoNo; }

    public String getDownstreamSoNo() { return downstreamSoNo; }
    public void setDownstreamSoNo(String downstreamSoNo) { this.downstreamSoNo = downstreamSoNo; }

    public int getPaymentMilestoneStep() { return paymentMilestoneStep; }
    public void setPaymentMilestoneStep(int paymentMilestoneStep) { this.paymentMilestoneStep = paymentMilestoneStep; }

    public BigDecimal getFxCadPerUsd() { return fxCadPerUsd; }
    public void setFxCadPerUsd(BigDecimal fxCadPerUsd) { this.fxCadPerUsd = fxCadPerUsd; }

    public String getOceanBlNo() { return oceanBlNo; }
    public void setOceanBlNo(String oceanBlNo) { this.oceanBlNo = oceanBlNo; }

    public String getContainerNo() { return containerNo; }
    public void setContainerNo(String containerNo) { this.containerNo = containerNo; }

    public String getCustomsStatus() { return customsStatus; }
    public void setCustomsStatus(String customsStatus) { this.customsStatus = customsStatus; }

    public boolean isIntakeCompleted() { return intakeCompleted; }
    public void setIntakeCompleted(boolean intakeCompleted) { this.intakeCompleted = intakeCompleted; }

    public String getMintedSnRange() { return mintedSnRange; }
    public void setMintedSnRange(String mintedSnRange) { this.mintedSnRange = mintedSnRange; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
