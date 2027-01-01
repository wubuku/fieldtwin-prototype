package com.fieldtwin.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * Equipment fixed asset with live telematics snapshot, aligned with DDL table `fixed_assets`
 * and sanitized view `v_oem_telemetry_sanitized`.
 */
@Entity
@Table(name = "fixed_assets")
public class TelematicsAssetEntity {

    @Id
    @Column(name = "serial_no", length = 64, nullable = false)
    private String serialNo;

    @Column(name = "tenant_id", length = 64, nullable = false)
    private String tenantId;

    @Column(name = "model_name", length = 120, nullable = false)
    private String modelName;

    @Column(name = "category", length = 40, nullable = false)
    private String category;

    @Column(name = "dealer_code", length = 32, nullable = false)
    private String dealerCode;

    @Column(name = "site_code", length = 32, nullable = false)
    private String siteCode;

    @Column(name = "site_name_zh", length = 160, nullable = false)
    private String siteNameZh;

    @Column(name = "site_name_en", length = 160, nullable = false)
    private String siteNameEn;

    @Column(name = "region_province", length = 64, nullable = false)
    private String regionProvince;

    @Column(name = "gps_lat", nullable = false)
    private double gpsLat;

    @Column(name = "gps_lng", nullable = false)
    private double gpsLng;

    @Column(name = "engine_hours", nullable = false)
    private double engineHours;

    @Column(name = "battery_voltage", nullable = false)
    private double batteryVoltage;

    @Column(name = "oil_pressure_psi", nullable = false)
    private double oilPressurePsi;

    @Column(name = "coolant_temp_c", nullable = false)
    private double coolantTempC;

    @Column(name = "telemetry_status", length = 24, nullable = false)
    private String telemetryStatus;

    @Column(name = "active_dtc_code", length = 32)
    private String activeDtcCode;

    @Column(name = "active_dtc_desc", length = 240)
    private String activeDtcDesc;

    @Column(name = "geofence_breach", nullable = false)
    private boolean geofenceBreach;

    @Column(name = "recovery_work_order_no", length = 64)
    private String recoveryWorkOrderNo;

    @Column(name = "dispatched_claim_no", length = 64)
    private String dispatchedClaimNo;

    public TelematicsAssetEntity() {
    }

    public String getSerialNo() { return serialNo; }
    public void setSerialNo(String serialNo) { this.serialNo = serialNo; }

    public String getTenantId() { return tenantId; }
    public void setTenantId(String tenantId) { this.tenantId = tenantId; }

    public String getModelName() { return modelName; }
    public void setModelName(String modelName) { this.modelName = modelName; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getDealerCode() { return dealerCode; }
    public void setDealerCode(String dealerCode) { this.dealerCode = dealerCode; }

    public String getSiteCode() { return siteCode; }
    public void setSiteCode(String siteCode) { this.siteCode = siteCode; }

    public String getSiteNameZh() { return siteNameZh; }
    public void setSiteNameZh(String siteNameZh) { this.siteNameZh = siteNameZh; }

    public String getSiteNameEn() { return siteNameEn; }
    public void setSiteNameEn(String siteNameEn) { this.siteNameEn = siteNameEn; }

    public String getRegionProvince() { return regionProvince; }
    public void setRegionProvince(String regionProvince) { this.regionProvince = regionProvince; }

    public double getGpsLat() { return gpsLat; }
    public void setGpsLat(double gpsLat) { this.gpsLat = gpsLat; }

    public double getGpsLng() { return gpsLng; }
    public void setGpsLng(double gpsLng) { this.gpsLng = gpsLng; }

    public double getEngineHours() { return engineHours; }
    public void setEngineHours(double engineHours) { this.engineHours = engineHours; }

    public double getBatteryVoltage() { return batteryVoltage; }
    public void setBatteryVoltage(double batteryVoltage) { this.batteryVoltage = batteryVoltage; }

    public double getOilPressurePsi() { return oilPressurePsi; }
    public void setOilPressurePsi(double oilPressurePsi) { this.oilPressurePsi = oilPressurePsi; }

    public double getCoolantTempC() { return coolantTempC; }
    public void setCoolantTempC(double coolantTempC) { this.coolantTempC = coolantTempC; }

    public String getTelemetryStatus() { return telemetryStatus; }
    public void setTelemetryStatus(String telemetryStatus) { this.telemetryStatus = telemetryStatus; }

    public String getActiveDtcCode() { return activeDtcCode; }
    public void setActiveDtcCode(String activeDtcCode) { this.activeDtcCode = activeDtcCode; }

    public String getActiveDtcDesc() { return activeDtcDesc; }
    public void setActiveDtcDesc(String activeDtcDesc) { this.activeDtcDesc = activeDtcDesc; }

    public boolean isGeofenceBreach() { return geofenceBreach; }
    public void setGeofenceBreach(boolean geofenceBreach) { this.geofenceBreach = geofenceBreach; }

    public String getRecoveryWorkOrderNo() { return recoveryWorkOrderNo; }
    public void setRecoveryWorkOrderNo(String recoveryWorkOrderNo) { this.recoveryWorkOrderNo = recoveryWorkOrderNo; }

    public String getDispatchedClaimNo() { return dispatchedClaimNo; }
    public void setDispatchedClaimNo(String dispatchedClaimNo) { this.dispatchedClaimNo = dispatchedClaimNo; }
}
