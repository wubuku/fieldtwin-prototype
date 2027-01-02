package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.TelematicsAlarmEntity;
import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import com.fieldtwin.repository.TelematicsAlarmRepository;
import com.fieldtwin.repository.TelematicsAssetRepository;
import com.fieldtwin.repository.TenantRepository;
import com.fieldtwin.repository.WarrantyClaimRepository;
import com.fieldtwin.service.CanonicalDualWriteService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/telemetry")
public class TelemetryController {

    private final TelematicsAssetRepository assetRepository;
    private final TelematicsAlarmRepository alarmRepository;
    private final TenantRepository tenantRepository;
    private final WarrantyClaimRepository warrantyClaimRepository;
    private final CanonicalDualWriteService dualWriteService;
    private final JdbcTemplate jdbcTemplate;

    public TelemetryController(
            TelematicsAssetRepository assetRepository,
            TelematicsAlarmRepository alarmRepository,
            TenantRepository tenantRepository,
            WarrantyClaimRepository warrantyClaimRepository,
            CanonicalDualWriteService dualWriteService,
            JdbcTemplate jdbcTemplate
    ) {
        this.assetRepository = assetRepository;
        this.alarmRepository = alarmRepository;
        this.tenantRepository = tenantRepository;
        this.warrantyClaimRepository = warrantyClaimRepository;
        this.dualWriteService = dualWriteService;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/assets")
    public Map<String, Object> listAssets() {
        RequestContext.ContextData ctx = RequestContext.current();
        String effectiveTenant = ctx.tenantId();

        List<TelematicsAssetEntity> assets = ctx.isDealerScoped()
                ? assetRepository.findByTenantIdAndDealerCodeOrderBySerialNoAsc(
                        effectiveTenant, ctx.effectiveScopedPartyId())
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
        result.put("rlsScopedDealer", ctx.isDealerScoped() ? ctx.effectiveScopedPartyId() : null);
        result.put("oemGpsMasked", maskGpsForOem);
        result.put("assets", dtoList);
        result.put("alarms", alarms);
        return result;
    }

    public record DispatchClaimRequest(String serialNo, String sourceMode) {}

    @PostMapping("/claims/dispatch")
    @Transactional
    public Map<String, Object> dispatchClaim(@RequestBody DispatchClaimRequest req) {
        RequestContext.requirePersona("p1", "p5", "p6", "p7", "p9", "p10", "ops");
        String serialNo = (req.serialNo() == null || req.serialNo().isBlank())
                ? "BF-G100-2024-88412" : req.serialNo().trim();
        String tenantId = RequestContext.current().tenantId();
        TelematicsAssetEntity asset = assetRepository.findById(serialNo)
                .filter(a -> tenantId.equals(a.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSET_NOT_FOUND", "Asset not found: " + serialNo));

        String basePrefix = "OCR".equalsIgnoreCase(req.sourceMode())
                ? "WC-OCR-2026-" : "WC-GPS-2026-";
        String tenantSlug = "blueforce".equalsIgnoreCase(asset.getTenantId())
                ? "" : asset.getTenantId().replaceAll("[^A-Za-z0-9]", "").toUpperCase() + "-";
        if (tenantSlug.length() > 12) tenantSlug = tenantSlug.substring(0, 12) + "-";
        String claimPrefix = basePrefix + tenantSlug;
        Integer usedClaims = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM fixed_assets WHERE tenant_id = ? AND dispatched_claim_no LIKE ?",
                Integer.class, asset.getTenantId(), claimPrefix + "%");
        String claimNo = claimPrefix + String.format("%04d", 942 + (usedClaims == null ? 0 : usedClaims));
        WarrantyClaimEntity existingClaim = warrantyClaimRepository.findById(claimNo).orElse(null);
        if (existingClaim != null && !asset.getTenantId().equals(existingClaim.getTenantId())) {
            claimNo = claimPrefix + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
            existingClaim = null;
        }
        Instant now = Instant.now();
        asset.setDispatchedClaimNo(claimNo);
        assetRepository.save(asset);
        dualWriteService.syncTelemetrySnapshot(asset.getTenantId(), asset, "CLAIM", "CLAIM_DISPATCHED");

        boolean persisted = false;
        if (existingClaim == null) {
            WarrantyClaimEntity claim = new WarrantyClaimEntity();
            claim.setClaimNo(claimNo);
            claim.setTenantId(asset.getTenantId());
            claim.setSerialNo(asset.getSerialNo());
            claim.setModelName(asset.getModelName());
            claim.setDealerCode(asset.getDealerCode() == null ? "DLR-001" : asset.getDealerCode());
            claim.setDealerName("Dealer " + (asset.getDealerCode() == null ? "DLR-001" : asset.getDealerCode()));
            claim.setStatus("SUBMITTED");
            String dtc = (asset.getActiveDtcCode() != null && !asset.getActiveDtcCode().isBlank())
                    ? asset.getActiveDtcCode() : "GPS_TELEMETRY_ALERT";
            claim.setFailureCode(dtc);
            String mode = req.sourceMode() == null ? "GPS" : req.sourceMode().trim().toUpperCase();
            claim.setSummaryZh("遥测 " + mode + " 自动派发质保工单 · " + asset.getSerialNo() + " (" + dtc + ")");
            claim.setSummaryEn("Telemetry " + mode + " auto-dispatched warranty claim · " + asset.getSerialNo() + " (" + dtc + ")");
            claim.setClaimedAmountCad(BigDecimal.ZERO.setScale(2));
            claim.setPartsCostCad(BigDecimal.ZERO.setScale(2));
            claim.setLaborCostCad(BigDecimal.ZERO.setScale(2));
            claim.setRiskScore(25);
            claim.setPhotoRedacted(false);
            claim.setUpdatedAt(now);
            claim.setRowVersion(1);
            warrantyClaimRepository.save(claim);
            persisted = true;
        } else {
            persisted = true;
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("serialNo", asset.getSerialNo());
        response.put("claimNo", claimNo);
        response.put("sourceMode", req.sourceMode() == null ? "GPS" : req.sourceMode());
        response.put("status", "DISPATCHED");
        response.put("warrantyClaimPersisted", persisted);
        response.put("dispatchedAt", now.toString());
        return response;
    }

    public record GeofenceDispatchRequest(String serialNo, String reason) {}

    @PostMapping("/alarms/geofence-dispatch")
    @Transactional
    public Map<String, Object> dispatchGeofenceRecovery(@RequestBody GeofenceDispatchRequest req) {
        RequestContext.requirePersona("p1", "p5", "p6", "p7", "p9", "p10", "ops");
        String serialNo = (req.serialNo() == null || req.serialNo().isBlank())
                ? "BF-G100-2024-88412" : req.serialNo().trim();
        String tenantId = RequestContext.current().tenantId();
        TelematicsAssetEntity asset = assetRepository.findById(serialNo)
                .filter(a -> tenantId.equals(a.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSET_NOT_FOUND", "Asset not found: " + serialNo));

        Integer existingGeofence = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM telematics_alarms WHERE tenant_id = ? AND alarm_type = 'GEOFENCE_BREACH'",
                Integer.class, asset.getTenantId());
        int seq = 418 + (existingGeofence == null ? 0 : existingGeofence);
        String tenantSlug = "blueforce".equalsIgnoreCase(asset.getTenantId())
                ? "" : asset.getTenantId().replaceAll("[^A-Za-z0-9]", "").toUpperCase() + "-";
        if (tenantSlug.length() > 12) tenantSlug = tenantSlug.substring(0, 12) + "-";
        String candidateAlarmId = "ALM-GEO-2026-" + tenantSlug + String.format("%04d", seq);
        if (alarmRepository.existsById(candidateAlarmId)) {
            candidateAlarmId = "ALM-GEO-2026-" + tenantSlug + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        }
        final String finalAlarmId = candidateAlarmId;
        TelematicsAlarmEntity alarm;
        String workOrderNo;
        if (asset.getRecoveryWorkOrderNo() != null && !asset.getRecoveryWorkOrderNo().isBlank()) {
            workOrderNo = asset.getRecoveryWorkOrderNo();
            final String existingWo = workOrderNo;
            alarm = alarmRepository.findByTenantIdOrderByCreatedAtDesc(asset.getTenantId()).stream()
                    .filter(a -> asset.getSerialNo().equals(a.getSerialNo()) && existingWo.equals(a.getWorkOrderNo()))
                    .findFirst()
                    .orElseGet(() -> {
                        TelematicsAlarmEntity created = new TelematicsAlarmEntity();
                        created.setAlarmId(finalAlarmId);
                        created.setTenantId(asset.getTenantId());
                        created.setSerialNo(asset.getSerialNo());
                        created.setAlarmType("GEOFENCE_BREACH");
                        created.setSeverity("CRITICAL");
                        created.setMessage("Geofence perimeter breach detected; recovery dispatch " + existingWo + " issued.");
                        created.setWorkOrderNo(existingWo);
                        created.setStatus("DISPATCHED");
                        created.setCreatedAt(Instant.now());
                        return alarmRepository.save(created);
                    });
        } else {
            workOrderNo = "RECOVERY-2026-" + tenantSlug + String.format("%04d", seq);
            asset.setGeofenceBreach(true);
            asset.setRecoveryWorkOrderNo(workOrderNo);
            assetRepository.save(asset);
            dualWriteService.syncTelemetrySnapshot(asset.getTenantId(), asset, "GEO", "GEOFENCE_BREACH");

            alarm = new TelematicsAlarmEntity();
            alarm.setAlarmId(finalAlarmId);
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
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("serialNo", asset.getSerialNo());
        response.put("alarmId", alarm.getAlarmId());
        response.put("workOrderNo", workOrderNo);
        response.put("status", "DISPATCHED");
        return response;
    }

    @PostMapping("/anomalies/iot-rollback-probe")
    @Transactional
    public Map<String, Object> iotRollbackProbe(@RequestBody(required = false) Map<String, Object> body) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p9", "ops");
        String serialNo = body != null && body.get("serialNo") != null && !String.valueOf(body.get("serialNo")).isBlank()
                ? String.valueOf(body.get("serialNo")).trim() : "BF-G100-2024-88412";
        TelematicsAssetEntity asset = assetRepository.findById(serialNo)
                .filter(a -> ctx.tenantId().equals(a.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSET_NOT_FOUND", "Asset not found: " + serialNo));
        double authoritativeReading = asset.getEngineHours();
        if (authoritativeReading <= 0) {
            throw new ApiException(HttpStatus.CONFLICT, "NO_AUTHORITATIVE_READING",
                    "Asset has no authoritative IoT engine-hours reading: " + serialNo);
        }
        double submittedReading = parseSubmittedReading(body, authoritativeReading);
        double deltaHours = Math.round((submittedReading - authoritativeReading) * 10.0) / 10.0;

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("serialNo", asset.getSerialNo());
        res.put("authoritativeSource", "fixed_assets.engine_hours");
        res.put("authoritativeReading", authoritativeReading);
        res.put("submittedReading", submittedReading);
        res.put("deltaHours", deltaHours);
        if (deltaHours >= 0) {
            res.put("verdict", "NO_ROLLBACK_DETECTED");
            res.put("persisted", false);
            return res;
        }

        String alarmId = "ALM-IOT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String workOrderNo = "WO-IOT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String message = String.format(
                java.util.Locale.US,
                "IOT_CANBUS authoritative %.1f HRS intercepted MANUAL_OCR %.1f HRS (delta %.1f HRS)",
                authoritativeReading, submittedReading, deltaHours);
        TelematicsAlarmEntity alarm = new TelematicsAlarmEntity();
        alarm.setAlarmId(alarmId);
        alarm.setTenantId(asset.getTenantId());
        alarm.setSerialNo(asset.getSerialNo());
        alarm.setAlarmType("METER_ROLLBACK_BLOCKED");
        alarm.setSeverity("HIGH");
        alarm.setMessage(message);
        alarm.setWorkOrderNo(workOrderNo);
        alarm.setStatus("BLOCKED");
        alarm.setCreatedAt(Instant.now());
        alarmRepository.save(alarm);
        dualWriteService.syncTelemetrySnapshot(asset.getTenantId(), asset, "IOT_ROLLBACK", "ALARM");

        res.put("alarmId", alarmId);
        res.put("workOrderNo", workOrderNo);
        res.put("message", message);
        res.put("verdict", "METER_ROLLBACK_BLOCKED");
        res.put("persisted", true);
        res.put("recordedAt", Instant.now().toString());
        return res;
    }

    private double parseSubmittedReading(Map<String, Object> body, double authoritativeReading) {
        if (body == null || body.get("submittedReading") == null) {
            return Math.max(0.0, Math.round((authoritativeReading - 632.4) * 10.0) / 10.0);
        }
        Object raw = body.get("submittedReading");
        double value;
        if (raw instanceof Number n) {
            value = n.doubleValue();
        } else {
            try {
                value = Double.parseDouble(String.valueOf(raw).trim());
            } catch (NumberFormatException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_READING",
                        "submittedReading must be a positive number.");
            }
        }
        if (Double.isNaN(value) || Double.isInfinite(value) || value <= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_READING",
                    "submittedReading must be a positive number.");
        }
        return value;
    }

    @PostMapping("/assets/{serialNo}/resale-transfer")
    @Transactional
    public Map<String, Object> recordResaleTransfer(
            @PathVariable String serialNo,
            @RequestBody(required = false) Map<String, Object> body
    ) {
        RequestContext.requirePersona("p1", "p5", "p7", "p9", "p10", "ops");
        String tenantId = RequestContext.current().tenantId();
        TelematicsAssetEntity asset = assetRepository.findById(serialNo)
                .filter(a -> tenantId.equals(a.getTenantId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ASSET_NOT_FOUND", "Asset not found: " + serialNo));
        asset.setTelemetryStatus("TERMINATED_ON_RESALE");
        assetRepository.save(asset);
        dualWriteService.syncTelemetrySnapshot(asset.getTenantId(), asset, "RESALE", "TERMINATED_ON_RESALE");
        Instant now = Instant.now();
        String buyerName = body != null && body.get("buyerName") != null
                ? String.valueOf(body.get("buyerName")) : "Northern Basin Rentals";
        String registrationNo = body != null && body.get("registrationNo") != null
                ? String.valueOf(body.get("registrationNo")) : "REG-2026-1201";
        String regId = "FAR-REG-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        jdbcTemplate.update(
                "INSERT INTO fixed_asset_registrations (fixed_asset_registration_id, tenant_id, fixed_asset_id, registration_type_id, from_date, thru_date, registration_date, gov_agency_party_id, registration_number, license_number, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                regId, asset.getTenantId(), asset.getSerialNo(), "BUYER_RESALE_TRANSFER",
                java.sql.Date.valueOf(LocalDate.now()), null, java.sql.Date.valueOf(LocalDate.now()),
                null, registrationNo, null, Timestamp.from(now));
        jdbcTemplate.update(
                "INSERT INTO fixed_asset_idents (ident_id, tenant_id, fixed_asset_id, fixed_asset_ident_type_id, id_value, created_at) VALUES (?,?,?,?,?,?)",
                "FAI-BUYER-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(),
                asset.getTenantId(), asset.getSerialNo(), "RESALE_BUYER", buyerName, Timestamp.from(now));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("serialNo", asset.getSerialNo());
        res.put("status", "TERMINATED_ON_RESALE");
        res.put("telemetryStatus", asset.getTelemetryStatus());
        res.put("warrantyStatus", "TERMINATED_ON_RESALE");
        res.put("exceptionCode", "WARRANTY_VOID_RESALE");
        res.put("buyerName", buyerName);
        res.put("registrationNo", registrationNo);
        res.put("registrationRecordId", regId);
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
