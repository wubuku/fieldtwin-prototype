package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "party_identifications")
public class PartyIdentificationEntity {

    @Id
    @Column(name = "ident_id", length = 64)
    private String identId;

    @Column(name = "tenant_id", nullable = false, length = 64)
    private String tenantId;

    @Column(name = "party_id", nullable = false, length = 64)
    private String partyId;

    @Column(name = "party_id_type_code", nullable = false, length = 64)
    private String partyIdTypeCode;

    @Column(name = "id_value", nullable = false, length = 128)
    private String idValue;

    @Column(name = "effective_from", nullable = false, length = 32)
    private String effectiveFrom;

    @Column(name = "effective_thru", length = 32)
    private String effectiveThru;

    @Column(name = "status", nullable = false, length = 32)
    private String status = "VALID";

    public String getIdentId() { return identId; }
    public void setIdentId(String identId) { this.identId = identId; }
    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }
    public String getPartyId() { return partyId; }
    public void setPartyId(String partyId) { this.partyId = partyId; }
    public String getPartyIdTypeCode() { return partyIdTypeCode; }
    public void setPartyIdTypeCode(String partyIdTypeCode) { this.partyIdTypeCode = partyIdTypeCode; }
    public String getIdValue() { return idValue; }
    public void setIdValue(String idValue) { this.idValue = idValue; }
    public String getEffectiveFrom() { return effectiveFrom; }
    public void setEffectiveFrom(String effectiveFrom) { this.effectiveFrom = effectiveFrom; }
    public String getEffectiveThru() { return effectiveThru; }
    public void setEffectiveThru(String effectiveThru) { this.effectiveThru = effectiveThru; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
