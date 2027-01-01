package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Multi-tenant control-plane entity aligned with DDL table `tenants`
 * plus consolidated entitlement & partner-masking flags.
 */
@Entity
@Table(name = "tenants")
public class TenantEntity {

    @Id
    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "tenant_code", length = 64, nullable = false, unique = true)
    private String tenantCode;

    @Column(name = "brand_name_zh", length = 160, nullable = false)
    private String brandNameZh;

    @Column(name = "brand_name_en", length = 160, nullable = false)
    private String brandNameEn;

    @Column(name = "business_mode", length = 40, nullable = false)
    private String businessMode;

    @Column(name = "status", length = 24, nullable = false)
    private String status;

    @Column(name = "active_preset", length = 40, nullable = false)
    private String activePreset;

    @Column(name = "erp_connector_name", length = 120)
    private String erpConnectorName;

    @Column(name = "default_currency", length = 8, nullable = false)
    private String defaultCurrency;

    // 10 module entitlement flags
    @Column(name = "mod_gps_telemetry", nullable = false)
    private boolean gpsTelemetry;

    @Column(name = "mod_requires_gps_hours", nullable = false)
    private boolean requiresGpsHours;

    @Column(name = "mod_pdi_commissioning", nullable = false)
    private boolean pdiCommissioning;

    @Column(name = "mod_mobile_offline", nullable = false)
    private boolean mobileOffline;

    @Column(name = "mod_parts_3d_twin", nullable = false)
    private boolean parts3dTwin;

    @Column(name = "mod_rma_inspection", nullable = false)
    private boolean rmaInspection;

    @Column(name = "mod_rebate_quota", nullable = false)
    private boolean rebateQuota;

    @Column(name = "mod_oem_subrogation", nullable = false)
    private boolean oemSubrogation;

    @Column(name = "mod_erp_integration", nullable = false)
    private boolean erpIntegration;

    @Column(name = "mod_trade_upstream", nullable = false)
    private boolean tradeUpstream;

    // 5 partner masking & governance flags
    @Column(name = "mask_downstream_to_upstream", nullable = false)
    private boolean maskDownstreamToUpstream;

    @Column(name = "mask_upstream_to_downstream", nullable = false)
    private boolean maskUpstreamToDownstream;

    @Column(name = "mask_gps_location_to_upstream", nullable = false)
    private boolean maskGpsLocationToUpstream;

    @Column(name = "require_photo_redaction_for_upstream", nullable = false)
    private boolean requirePhotoRedactionForUpstream;

    @Column(name = "disable_house_account_carveout", nullable = false)
    private boolean disableHouseAccountCarveout;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public TenantEntity() {
    }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getTenantCode() { return tenantCode; }
    public void setTenantCode(String tenantCode) { this.tenantCode = tenantCode; }

    public String getBrandNameZh() { return brandNameZh; }
    public void setBrandNameZh(String brandNameZh) { this.brandNameZh = brandNameZh; }

    public String getBrandNameEn() { return brandNameEn; }
    public void setBrandNameEn(String brandNameEn) { this.brandNameEn = brandNameEn; }

    public String getBusinessMode() { return businessMode; }
    public void setBusinessMode(String businessMode) { this.businessMode = businessMode; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getActivePreset() { return activePreset; }
    public void setActivePreset(String activePreset) { this.activePreset = activePreset; }

    public String getErpConnectorName() { return erpConnectorName; }
    public void setErpConnectorName(String erpConnectorName) { this.erpConnectorName = erpConnectorName; }

    public String getDefaultCurrency() { return defaultCurrency; }
    public void setDefaultCurrency(String defaultCurrency) { this.defaultCurrency = defaultCurrency; }

    public boolean isGpsTelemetry() { return gpsTelemetry; }
    public void setGpsTelemetry(boolean gpsTelemetry) { this.gpsTelemetry = gpsTelemetry; }

    public boolean isRequiresGpsHours() { return requiresGpsHours; }
    public void setRequiresGpsHours(boolean requiresGpsHours) { this.requiresGpsHours = requiresGpsHours; }

    public boolean isPdiCommissioning() { return pdiCommissioning; }
    public void setPdiCommissioning(boolean pdiCommissioning) { this.pdiCommissioning = pdiCommissioning; }

    public boolean isMobileOffline() { return mobileOffline; }
    public void setMobileOffline(boolean mobileOffline) { this.mobileOffline = mobileOffline; }

    public boolean isParts3dTwin() { return parts3dTwin; }
    public void setParts3dTwin(boolean parts3dTwin) { this.parts3dTwin = parts3dTwin; }

    public boolean isRmaInspection() { return rmaInspection; }
    public void setRmaInspection(boolean rmaInspection) { this.rmaInspection = rmaInspection; }

    public boolean isRebateQuota() { return rebateQuota; }
    public void setRebateQuota(boolean rebateQuota) { this.rebateQuota = rebateQuota; }

    public boolean isOemSubrogation() { return oemSubrogation; }
    public void setOemSubrogation(boolean oemSubrogation) { this.oemSubrogation = oemSubrogation; }

    public boolean isErpIntegration() { return erpIntegration; }
    public void setErpIntegration(boolean erpIntegration) { this.erpIntegration = erpIntegration; }

    public boolean isTradeUpstream() { return tradeUpstream; }
    public void setTradeUpstream(boolean tradeUpstream) { this.tradeUpstream = tradeUpstream; }

    public boolean isMaskDownstreamToUpstream() { return maskDownstreamToUpstream; }
    public void setMaskDownstreamToUpstream(boolean maskDownstreamToUpstream) { this.maskDownstreamToUpstream = maskDownstreamToUpstream; }

    public boolean isMaskUpstreamToDownstream() { return maskUpstreamToDownstream; }
    public void setMaskUpstreamToDownstream(boolean maskUpstreamToDownstream) { this.maskUpstreamToDownstream = maskUpstreamToDownstream; }

    public boolean isMaskGpsLocationToUpstream() { return maskGpsLocationToUpstream; }
    public void setMaskGpsLocationToUpstream(boolean maskGpsLocationToUpstream) { this.maskGpsLocationToUpstream = maskGpsLocationToUpstream; }

    public boolean isRequirePhotoRedactionForUpstream() { return requirePhotoRedactionForUpstream; }
    public void setRequirePhotoRedactionForUpstream(boolean requirePhotoRedactionForUpstream) { this.requirePhotoRedactionForUpstream = requirePhotoRedactionForUpstream; }

    public boolean isDisableHouseAccountCarveout() { return disableHouseAccountCarveout; }
    public void setDisableHouseAccountCarveout(boolean disableHouseAccountCarveout) { this.disableHouseAccountCarveout = disableHouseAccountCarveout; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
