package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.Instant;

@Entity
@Table(name = "settlement_documents")
public class SettlementDocumentEntity {

    @Id
    @Column(name = "doc_no", length = 64)
    private String docNo;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "doc_type", nullable = false, length = 32)
    private String docType;

    @Column(name = "reference_no", nullable = false, length = 64)
    private String referenceNo;

    @Column(name = "dealer_code", nullable = false, length = 32)
    private String dealerCode;

    @Column(name = "currency", nullable = false, length = 8)
    private String currency;

    @Column(name = "amount_cad", nullable = false, precision = 14, scale = 2)
    private BigDecimal amountCad;

    @Column(name = "fx_rate_applied", nullable = false, precision = 8, scale = 4)
    private BigDecimal fxRateApplied;

    @Column(name = "status", nullable = false, length = 32)
    private String status;

    @Column(name = "reversed_doc_no", length = 64)
    private String reversedDocNo;

    @Column(name = "memo_note", length = 300)
    private String memoNote;

    @Column(name = "created_by", nullable = false, length = 64)
    private String createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    public String getDocNo() { return docNo; }
    public void setDocNo(String docNo) { this.docNo = docNo; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getDocType() { return docType; }
    public void setDocType(String docType) { this.docType = docType; }
    public String getReferenceNo() { return referenceNo; }
    public void setReferenceNo(String referenceNo) { this.referenceNo = referenceNo; }
    public String getDealerCode() { return dealerCode; }
    public void setDealerCode(String dealerCode) { this.dealerCode = dealerCode; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public BigDecimal getAmountCad() { return amountCad; }
    public void setAmountCad(BigDecimal amountCad) { this.amountCad = amountCad; }
    public BigDecimal getFxRateApplied() { return fxRateApplied; }
    public void setFxRateApplied(BigDecimal fxRateApplied) { this.fxRateApplied = fxRateApplied; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getReversedDocNo() { return reversedDocNo; }
    public void setReversedDocNo(String reversedDocNo) { this.reversedDocNo = reversedDocNo; }
    public String getMemoNote() { return memoNote; }
    public void setMemoNote(String memoNote) { this.memoNote = memoNote; }
    public String getCreatedBy() { return createdBy; }
    public void setCreatedBy(String createdBy) { this.createdBy = createdBy; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
