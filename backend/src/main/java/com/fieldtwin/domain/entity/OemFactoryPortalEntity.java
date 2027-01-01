package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Upstream OEM Factory Portal state aligned with DDL tables
 * `upstream_warranty_submissions` and Phase D `trade_orders` / QC workflow.
 */
@Entity
@Table(name = "oem_factory_portal_state")
public class OemFactoryPortalEntity {

    @Id
    @Column(name = "portal_key", length = 64, nullable = false)
    private String portalKey;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "proxy_claim_no", length = 64, nullable = false)
    private String proxyClaimNo;

    @Column(name = "proxy_claim_status", length = 40, nullable = false)
    private String proxyClaimStatus;

    @Column(name = "proxy_claim_note", length = 300)
    private String proxyClaimNote;

    @Column(name = "purchase_order_no", length = 64, nullable = false)
    private String purchaseOrderNo;

    @Column(name = "po_stage", length = 40, nullable = false)
    private String poStage;

    @Column(name = "qc_certificate_no", length = 64)
    private String qcCertificateNo;

    @Column(name = "shipping_mark_code", length = 64)
    private String shippingMarkCode;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public OemFactoryPortalEntity() {
    }

    public String getPortalKey() { return portalKey; }
    public void setPortalKey(String portalKey) { this.portalKey = portalKey; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getProxyClaimNo() { return proxyClaimNo; }
    public void setProxyClaimNo(String proxyClaimNo) { this.proxyClaimNo = proxyClaimNo; }

    public String getProxyClaimStatus() { return proxyClaimStatus; }
    public void setProxyClaimStatus(String proxyClaimStatus) { this.proxyClaimStatus = proxyClaimStatus; }

    public String getProxyClaimNote() { return proxyClaimNote; }
    public void setProxyClaimNote(String proxyClaimNote) { this.proxyClaimNote = proxyClaimNote; }

    public String getPurchaseOrderNo() { return purchaseOrderNo; }
    public void setPurchaseOrderNo(String purchaseOrderNo) { this.purchaseOrderNo = purchaseOrderNo; }

    public String getPoStage() { return poStage; }
    public void setPoStage(String poStage) { this.poStage = poStage; }

    public String getQcCertificateNo() { return qcCertificateNo; }
    public void setQcCertificateNo(String qcCertificateNo) { this.qcCertificateNo = qcCertificateNo; }

    public String getShippingMarkCode() { return shippingMarkCode; }
    public void setShippingMarkCode(String shippingMarkCode) { this.shippingMarkCode = shippingMarkCode; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
