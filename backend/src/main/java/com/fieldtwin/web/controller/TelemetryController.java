package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.TelematicsAlarmEntity;
import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.repository.TelematicsAlarmRepository;
import com.fieldtwin.repository.TelematicsAssetRepository;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.service.CanonicalDualWriteService;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/telemetry")
public class TelemetryController {

    private final TelematicsAssetRepository assetRepository;
    private final TelematicsAlarmRepository alarmRepository;
    private final TenantRepository tenantRepository;
    private final CanonicalDualWriteService dualWriteService;

    public TelemetryController(
            TelematicsAssetRepository assetRepository,
            TelematicsAlarmRepository alarmRepository,
            TenantRepository tenantRepository,
            CanonicalDualWriteService dualWriteService
    ) {
        this.assetRepository = assetRepository;
        this.alarmRepository = alarmRepository;
        this.tenantRepository = tenantRepository;
        this.dualWriteService = dualWriteService;
    }

    @GetMapping("/assets")
    public Map<String, Object> listAssets() {
        RequestContext.ContextData ctx = RequestContext.current();
        String effectiveTenant = assetRepository.findByTenantIdOrderBySerialNoAsc(ctx.tenantId()).isEmpty()
                ? "blueforce" : ctx.tenantId();

        List<TelematicsAssetEntity> assets = ctx.isDealerScoped()
                ? assetRepository.findByTenantIdAndDealerCodeOrderBySerialNoAsc(effectiveTenant, "DLR-001")
                : assetRepository.findByTenantIdOrderBySerialNoAsc(effectiveTenant);

        boolean maskGpsForOem = ctx.isOemFactory() && tenantRepository.findById(effectiveTenant)
                .map(TenantEntity::isMaskGpsLocationToUpstream)
                .orElse(true);

        List<Map<String, Object>> dtoList = assets.stream()
                .map(a -> toAssetDto(a, maskGpsForOem))
                .toList();

        List<Map<String, Object>> alarms = alarmRepository.findByTenantIdOrderByCreatedAtDesc(effectiveTenant)
                .stream()
                .map(this::toAlarmDto)
                .toList();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("tenantId", ctx.tenantId());
        result.put("personaId", ctx.personaId());
        result.put("rlsScopedDealer", ctx.isDealerScoped() ? "DLR-001" : null);
        result.put("oemGpsMasked", maskGpsForOem);
        result.put("assets", dtoList);
        result.put("alarms", alarms);
        return result;
    }

    public record DispatchClaimRequest(String serialNo, String sourceMode) {}

    @PostMapping("/claims/dispatch")
    @Transactional
    public Map<String, Object> dispatchClaim(@RequestBody DispatchClaimRequest req) {
        String serialNo = (req.serialNo() == null || req.serialNo().isBlank())
                ? "BF-G100-2024-88412" : req.serialNo().trim();
        TelematicsAssetEntity asset = assetRepository.findById(serialNo)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSET_NOT_FOUND", "Asset not found: " + serialNo));

        String claimNo = "OCR".equalsIgnoreCase(req.sourceMode())
                ? "WC-OCR-2026-0942" : "WC-GPS-2026-0942";
        asset.setDispatchedClaimNo(claimNo);
        assetRepository.save(asset);
        dualWriteService.syncTelemetrySnapshot(asset.getTenantId(), asset, "CLAIM", "CLAIM_DISPATCHED");

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("serialNo", asset.getSerialNo());
        response.put("claimNo", claimNo);
        response.put("sourceMode", req.sourceMode() == null ? "GPS" : req.sourceMode());
        response.put("status", "DISPATCHED");
        response.put("dispatchedAt", Instant.now().toString());
        return response;
    }

    public record GeofenceDispatchRequest(String serialNo, String reason) {}

    @PostMapping("/alarms/geofence-dispatch")
    @Transactional
    public Map<String, Object> dispatchGeofenceRecovery(@RequestBody GeofenceDispatchRequest req) {
        String serialNo = (req.serialNo() == null || req.serialNo().isBlank())
                ? "BF-G100-2024-88412" : req.serialNo().trim();
        TelematicsAssetEntity asset = assetRepository.findById(serialNo)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSET_NOT_FOUND", "Asset not found: " + serialNo));

        String workOrderNo = "RECOVERY-2026-0418";
        asset.setGeofenceBreach(true);
        asset.setRecoveryWorkOrderNo(workOrderNo);
        assetRepository.save(asset);
        dualWriteService.syncTelemetrySnapshot(asset.getTenantId(), asset, "GEO", "GEOFENCE_BREACH");

        TelematicsAlarmEntity alarm = new TelematicsAlarmEntity();
        alarm.setAlarmId("ALM-GEO-2026-0418");
        alarm.setTenantId(asset.getTenantId());
        alarm.setSerialNo(asset.getSerialNo());
        alarm.setAlarmType("GEOFENCE_BREACH");
        alarm.setSeverity("CRITICAL");
        alarm.setMessage((req.reason() == null || req.reason().isBlank())
                ? "Geofence perimeter breach detected; recovery dispatch " + workOrderNo + " issued."
                : req.reason().trim());
        alarm.setWorkOrderNo(workOrderNo);
        alarm.setStatus("DISPATCHED");
        alarm.setCreatedAt(Instant.now());
        alarmRepository.save(alarm);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("serialNo", asset.getSerialNo());
        response.put("alarmId", alarm.getAlarmId());
        response.put("workOrderNo", workOrderNo);
        response.put("status", "DISPATCHED");
        return response;
    }

    @PostMapping("/assets/{serialNo}/resale-transfer")
    @Transactional
    public Map<String, Object> recordResaleTransfer(
            @PathVariable String serialNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        TelematicsAssetEntity asset = assetRepository.findById(serialNo)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSET_NOT_FOUND", "Asset not found: " + serialNo));
        asset.setTelemetryStatus("TERMINATED_ON_RESALE");
        assetRepository.save(asset);
        dualWriteService.syncTelemetrySnapshot(asset.getTenantId(), asset, "RESALE", "TERMINATED_ON_RESALE");
        Instant now = Instant.now();
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("serialNo", asset.getSerialNo());
        res.put("status", "TERMINATED_ON_RESALE");
        res.put("telemetryStatus", asset.getTelemetryStatus());
        res.put("warrantyStatus", "TERMINATED_ON_RESALE");
        res.put("exceptionCode", "WARRANTY_VOID_RESALE");
        res.put("buyerName", body != null && body.get("buyerName") != null
                ? String.valueOf(body.get("buyerName")) : "Northern Basin Rentals");
        res.put("registrationNo", body != null && body.get("registrationNo") != null
                ? String.valueOf(body.get("registrationNo")) : "REG-2026-1201");
        res.put("updatedAt", now.toString());
        return res;
    }

    private Map<String, Object> toAssetDto(TelematicsAssetEntity a, boolean maskGpsForOem) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("serialNo", a.getSerialNo());
        dto.put("modelName", a.getModelName());
        dto.put("category", a.getCategory());
        dto.put("dealerCode", maskGpsForOem ? "MASKED_BY_DISTRIBUTOR" : a.getDealerCode());
        dto.put("siteCode", maskGpsForOem ? "REGION_ONLY" : a.getSiteCode());
        dto.put("siteNameZh", maskGpsForOem ? ("区域脱敏：" + a.getRegionProvince()) : a.getSiteNameZh());
        dto.put("siteNameEn", maskGpsForOem ? ("Region Only: " + a.getRegionProvince()) : a.getSiteNameEn());
        dto.put("regionProvince", a.getRegionProvince());
        // v_oem_telemetry_sanitized: strip exact GPS coordinates for upstream OEM
        dto.put("gpsLat", maskGpsForOem ? null : a.getGpsLat());
        dto.put("gpsLng", maskGpsForOem ? null : a.getGpsLng());
        dto.put("engineHours", a.getEngineHours());
        dto.put("batteryVoltage", a.getBatteryVoltage());
        dto.put("oilPressurePsi", a.getOilPressurePsi());
        dto.put("coolantTempC", a.getCoolantTempC());
        dto.put("telemetryStatus", a.getTelemetryStatus());
        dto.put("activeDtcCode", a.getActiveDtcCode());
        dto.put("activeDtcDesc", a.getActiveDtcDesc());
        dto.put("geofenceBreach", a.isGeofenceBreach());
        dto.put("recoveryWorkOrderNo", a.getRecoveryWorkOrderNo());
        dto.put("dispatchedClaimNo", a.getDispatchedClaimNo());
        return dto;
    }

    private Map<String, Object> toAlarmDto(TelematicsAlarmEntity alarm) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("alarmId", alarm.getAlarmId());
        dto.put("serialNo", alarm.getSerialNo());
        dto.put("alarmType", alarm.getAlarmType());
        dto.put("severity", alarm.getSeverity());
        dto.put("message", alarm.getMessage());
        dto.put("workOrderNo", alarm.getWorkOrderNo());
        dto.put("status", alarm.getStatus());
        dto.put("createdAt", alarm.getCreatedAt().toString());
        return dto;
    }
}
