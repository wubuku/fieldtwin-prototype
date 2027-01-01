package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "channel_agreements")
public class ChannelAgreementEntity {

    @Id
    @Column(name = "agreement_no", length = 64, nullable = false)
    private String agreementNo;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "dealer_code", length = 32, nullable = false)
    private String dealerCode;

    @Column(name = "version_tag", length = 24, nullable = false)
    private String versionTag;

    @Column(name = "status", length = 32, nullable = false)
    private String status;

    @Column(name = "provenance_verified", nullable = false)
    private boolean provenanceVerified;

    @Column(name = "wcb_hold", nullable = false)
    private boolean wcbHold;

    @Column(name = "force_majeure_code", length = 64)
    private String forceMajeureCode;

    @Column(name = "force_majeure_active", nullable = false)
    private boolean forceMajeureActive;

    @Column(name = "terminated_dealer_code", length = 32)
    private String terminatedDealerCode;

    @Column(name = "successor_dealer_code", length = 32)
    private String successorDealerCode;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public ChannelAgreementEntity() {
    }

    public String getAgreementNo() { return agreementNo; }
    public void setAgreementNo(String agreementNo) { this.agreementNo = agreementNo; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getDealerCode() { return dealerCode; }
    public void setDealerCode(String dealerCode) { this.dealerCode = dealerCode; }

    public String getVersionTag() { return versionTag; }
    public void setVersionTag(String versionTag) { this.versionTag = versionTag; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public boolean isProvenanceVerified() { return provenanceVerified; }
    public void setProvenanceVerified(boolean provenanceVerified) { this.provenanceVerified = provenanceVerified; }

    public boolean isWcbHold() { return wcbHold; }
    public void setWcbHold(boolean wcbHold) { this.wcbHold = wcbHold; }

    public String getForceMajeureCode() { return forceMajeureCode; }
    public void setForceMajeureCode(String forceMajeureCode) { this.forceMajeureCode = forceMajeureCode; }

    public boolean isForceMajeureActive() { return forceMajeureActive; }
    public void setForceMajeureActive(boolean forceMajeureActive) { this.forceMajeureActive = forceMajeureActive; }

    public String getTerminatedDealerCode() { return terminatedDealerCode; }
    public void setTerminatedDealerCode(String terminatedDealerCode) { this.terminatedDealerCode = terminatedDealerCode; }

    public String getSuccessorDealerCode() { return successorDealerCode; }
    public void setSuccessorDealerCode(String successorDealerCode) { this.successorDealerCode = successorDealerCode; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
