package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "parts_core_backorders")
public class PartsCoreBackorderEntity {

    @Id
    @Column(name = "order_no", length = 64, nullable = false)
    private String orderNo;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "part_no", length = 64, nullable = false)
    private String partNo;

    @Column(name = "dealer_code", length = 32, nullable = false)
    private String dealerCode;

    @Column(name = "aog_status", length = 40, nullable = false)
    private String aogStatus;

    @Column(name = "core_refund_status", length = 40, nullable = false)
    private String coreRefundStatus;

    @Column(name = "debit_memo_no", length = 64, nullable = false)
    private String debitMemoNo;

    @Column(name = "dispute_status", length = 32, nullable = false)
    private String disputeStatus;

    @Column(name = "dispute_note", length = 300)
    private String disputeNote;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public PartsCoreBackorderEntity() {
    }

    public String getOrderNo() { return orderNo; }
    public void setOrderNo(String orderNo) { this.orderNo = orderNo; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getPartNo() { return partNo; }
    public void setPartNo(String partNo) { this.partNo = partNo; }

    public String getDealerCode() { return dealerCode; }
    public void setDealerCode(String dealerCode) { this.dealerCode = dealerCode; }

    public String getAogStatus() { return aogStatus; }
    public void setAogStatus(String aogStatus) { this.aogStatus = aogStatus; }

    public String getCoreRefundStatus() { return coreRefundStatus; }
    public void setCoreRefundStatus(String coreRefundStatus) { this.coreRefundStatus = coreRefundStatus; }

    public String getDebitMemoNo() { return debitMemoNo; }
    public void setDebitMemoNo(String debitMemoNo) { this.debitMemoNo = debitMemoNo; }

    public String getDisputeStatus() { return disputeStatus; }
    public void setDisputeStatus(String disputeStatus) { this.disputeStatus = disputeStatus; }

    public String getDisputeNote() { return disputeNote; }
    public void setDisputeNote(String disputeNote) { this.disputeNote = disputeNote; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
