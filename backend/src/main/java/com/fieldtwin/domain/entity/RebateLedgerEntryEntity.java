package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Dual-track rebate & quota ledger entry aligned with DDL table `sales_transactions`
 * and `rebate_ledger_entries`.
 */
@Entity
@Table(name = "sales_transactions")
public class RebateLedgerEntryEntity {

    @Id
    @Column(name = "invoice_no", length = 64, nullable = false)
    private String invoiceNo;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "dealer_code", length = 32, nullable = false)
    private String dealerCode;

    @Column(name = "track", length = 32, nullable = false)
    private String track;

    @Column(name = "description_zh", length = 240, nullable = false)
    private String descriptionZh;

    @Column(name = "description_en", length = 240, nullable = false)
    private String descriptionEn;

    @Column(name = "amount_cad", precision = 14, scale = 2, nullable = false)
    private BigDecimal amountCad;

    @Column(name = "house_account_carveout", nullable = false)
    private boolean houseAccountCarveout;

    @Column(name = "posting_date", nullable = false)
    private LocalDate postingDate;

    public RebateLedgerEntryEntity() {
    }

    public String getInvoiceNo() { return invoiceNo; }
    public void setInvoiceNo(String invoiceNo) { this.invoiceNo = invoiceNo; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getDealerCode() { return dealerCode; }
    public void setDealerCode(String dealerCode) { this.dealerCode = dealerCode; }

    public String getTrack() { return track; }
    public void setTrack(String track) { this.track = track; }

    public String getDescriptionZh() { return descriptionZh; }
    public void setDescriptionZh(String descriptionZh) { this.descriptionZh = descriptionZh; }

    public String getDescriptionEn() { return descriptionEn; }
    public void setDescriptionEn(String descriptionEn) { this.descriptionEn = descriptionEn; }

    public BigDecimal getAmountCad() { return amountCad; }
    public void setAmountCad(BigDecimal amountCad) { this.amountCad = amountCad; }

    public boolean isHouseAccountCarveout() { return houseAccountCarveout; }
    public void setHouseAccountCarveout(boolean houseAccountCarveout) { this.houseAccountCarveout = houseAccountCarveout; }

    public LocalDate getPostingDate() { return postingDate; }
    public void setPostingDate(LocalDate postingDate) { this.postingDate = postingDate; }
}
