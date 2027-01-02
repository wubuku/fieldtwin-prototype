package com.fieldtwin.service;

import com.fieldtwin.domain.entity.OpsElevationSessionEntity;
import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import com.fieldtwin.domain.entity.TenantEntity;
import com.fieldtwin.domain.entity.TradeStateEntity;
import com.fieldtwin.domain.entity.WarrantyClaimEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Wave 10: dual-writes critical business actions into canonical V6 planning tables
 * (trade/tel/warranty/tenant/ops domains) so the 100-table canonical model stays
 * synchronized with the legacy transactional tables.
 */
@Service
public class CanonicalDualWriteService {

    private final JdbcTemplate jdbc;

    public CanonicalDualWriteService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    private boolean exists(String table, String idColumn, Object id) {
        Integer c = jdbc.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE " + idColumn + " = ?", Integer.class, id);
        return c != null && c > 0;
    }

    private boolean existsForTenant(String table, String tenantId, String idColumn, Object id) {
        Integer c = jdbc.queryForObject(
                "SELECT COUNT(*) FROM " + table + " WHERE tenant_id = ? AND " + idColumn + " = ?",
                Integer.class, tenantId, id);
        return c != null && c > 0;
    }

    private String scopedTradeId(String prefix, String tenantId, String blueforceDefault) {
        if ("blueforce".equalsIgnoreCase(tenantId)) {
            return blueforceDefault;
        }
        String raw = prefix + "-" + tenantId + "-001";
        return raw.length() > 64 ? raw.substring(0, 64) : raw;
    }

    private String tenantSlug(String tenantId) {
        String slug = tenantId == null ? ""
                : tenantId.trim().replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
        return slug.isBlank() ? "TENANT" : slug;
    }

    private String boundedId(String raw, int maxLength) {
        return raw.length() > maxLength ? raw.substring(0, maxLength) : raw;
    }

    private String resolveChannelPartyId(String tenantId) {
        List<String> channelParties = jdbc.queryForList(
                "SELECT party_id FROM parties WHERE tenant_id = ? "
                        + "AND (UPPER(party_class) = 'CHANNEL_PARTNER' OR UPPER(party_code) LIKE 'DLR-%') "
                        + "ORDER BY party_id",
                String.class, tenantId);
        if (!channelParties.isEmpty()) {
            return channelParties.get(0);
        }
        List<String> tenantParties = jdbc.queryForList(
                "SELECT party_id FROM parties WHERE tenant_id = ? ORDER BY party_id",
                String.class, tenantId);
        if (!tenantParties.isEmpty()) {
            return tenantParties.get(0);
        }
        return "blueforce".equalsIgnoreCase(tenantId)
                ? "PARTY-DLR-001"
                : boundedId("PARTY-" + tenantSlug(tenantId) + "-CHANNEL", 64);
    }

    private String resolveOemPartyId(String tenantId) {
        List<String> oemParties = jdbc.queryForList(
                "SELECT party_id FROM parties WHERE tenant_id = ? "
                        + "AND (UPPER(party_class) LIKE '%OEM%' OR UPPER(party_code) LIKE 'OEM%' "
                        + "OR UPPER(display_name) LIKE '%OEM%') ORDER BY party_id",
                String.class, tenantId);
        if (!oemParties.isEmpty()) {
            return oemParties.get(0);
        }
        List<String> relationshipOems = jdbc.queryForList(
                "SELECT party_id_from FROM party_relationships WHERE tenant_id = ? "
                        + "AND UPPER(role_type_id_from) = 'OEM' ORDER BY party_id_from",
                String.class, tenantId);
        if (!relationshipOems.isEmpty()) {
            return relationshipOems.get(0);
        }
        return "blueforce".equalsIgnoreCase(tenantId)
                ? "PARTY-OEM-A"
                : boundedId("PARTY-" + tenantSlug(tenantId) + "-OEM", 64);
    }

    private String resolvePrimaryProductId(String tenantId) {
        List<String> tenantProducts = jdbc.queryForList(
                "SELECT p.product_code FROM products p WHERE p.tenant_id = ? "
                        + "ORDER BY CASE WHEN EXISTS ("
                        + "SELECT 1 FROM fixed_assets f WHERE f.tenant_id = p.tenant_id "
                        + "AND (UPPER(f.model_name) = UPPER(p.product_code) "
                        + "OR UPPER(f.model_name) LIKE UPPER(p.product_code) || '%')"
                        + ") THEN 0 ELSE 1 END, "
                        + "CASE WHEN UPPER(p.product_code) = 'G100-T4F' THEN 0 ELSE 1 END, p.product_code",
                String.class, tenantId);
        if (!tenantProducts.isEmpty()) {
            if ("blueforce".equalsIgnoreCase(tenantId) && tenantProducts.contains("G100-T4F")) {
                return "G100-T4F";
            }
            return tenantProducts.get(0);
        }
        if ("blueforce".equalsIgnoreCase(tenantId)) {
            return "G100-T4F";
        }
        List<String> assetModels = jdbc.queryForList(
                "SELECT model_name FROM fixed_assets WHERE tenant_id = ? "
                        + "AND model_name IS NOT NULL AND model_name <> '' ORDER BY serial_no",
                String.class, tenantId);
        if (!assetModels.isEmpty()) {
            String modelSlug = assetModels.get(0).replaceAll("[^A-Za-z0-9]", "").toUpperCase(Locale.ROOT);
            if (!modelSlug.isBlank()) {
                return boundedId("PROD-" + tenantSlug(tenantId) + "-" + modelSlug, 64);
            }
        }
        return boundedId("PROD-" + tenantSlug(tenantId) + "-PRIMARY", 64);
    }

    public void syncTradeState(String tenantId, TradeStateEntity state) {
        syncTradeState(tenantId, state, state.isIntakeCompleted() ? 10 : 0);
    }

    public void syncTradeState(String tenantId, TradeStateEntity state, int mintedCount) {
        Timestamp now = Timestamp.from(Instant.now());

        String rfqId = state.getDownstreamRfqNo();
        String rfqStatus = state.isRfqConverted() ? "CONVERTED" : "OPEN";
        String fromPartyId = resolveChannelPartyId(tenantId);
        String toPartyId = resolveOemPartyId(tenantId);
        String productId = resolvePrimaryProductId(tenantId);
        if (existsForTenant("trade_rfqs", tenantId, "rfq_id", rfqId)) {
            jdbc.update("UPDATE trade_rfqs SET from_party_id = ?, to_party_id = ?, product_id = ?, status_id = ?, quantity = ?, quoted_unit_amount = ? WHERE tenant_id = ? AND rfq_id = ?",
                    fromPartyId, toPartyId, productId, rfqStatus, new BigDecimal("12.00"),
                    new BigDecimal("42500.00"), tenantId, rfqId);
        } else {
            jdbc.update("INSERT INTO trade_rfqs (rfq_id, tenant_id, from_party_id, to_party_id, product_id, quantity, currency_uom_id, quoted_unit_amount, status_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                    rfqId, tenantId, fromPartyId, toPartyId, productId, new BigDecimal("12.00"),
                    "CAD", new BigDecimal("42500.00"), rfqStatus, now);
        }

        String linkId = scopedTradeId("TOL", tenantId, "TOL-2026-001");
        if (existsForTenant("trade_order_links", tenantId, "link_id", linkId)) {
            jdbc.update("UPDATE trade_order_links SET source_order_id = ?, target_order_id = ?, allocated_qty = ? WHERE tenant_id = ? AND link_id = ?",
                    state.getUpstreamPoNo(), state.getDownstreamSoNo(), new BigDecimal("12.00"), tenantId, linkId);
        } else {
            jdbc.update("INSERT INTO trade_order_links (link_id, tenant_id, source_order_id, target_order_id, link_type_id, allocated_qty, min_gross_margin_pct, created_at) VALUES (?,?,?,?,?,?,?,?)",
                    linkId, tenantId, state.getUpstreamPoNo(), state.getDownstreamSoNo(), "SPLIT_ALLOCATION", new BigDecimal("12.00"), new BigDecimal("18.50"), now);
        }

        String shipmentId = scopedTradeId("OSHP", tenantId, "OSHP-2026-001");
        int minted = state.isIntakeCompleted() ? Math.max(0, mintedCount) : 0;
        if (existsForTenant("ocean_shipments", tenantId, "ocean_shipment_id", shipmentId)) {
            jdbc.update("UPDATE ocean_shipments SET order_id = ?, bill_of_lading_no = ?, container_no = ?, customs_status_id = ?, minted_asset_count = ?, updated_at = ? WHERE tenant_id = ? AND ocean_shipment_id = ?",
                    state.getUpstreamPoNo(), state.getOceanBlNo(), state.getContainerNo(), state.getCustomsStatus(), minted, now, tenantId, shipmentId);
        } else {
            jdbc.update("INSERT INTO ocean_shipments (ocean_shipment_id, tenant_id, order_id, bill_of_lading_no, container_no, port_of_loading, port_of_discharge, customs_status_id, minted_asset_count, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                    shipmentId, tenantId, state.getUpstreamPoNo(), state.getOceanBlNo(), state.getContainerNo(), "Shanghai", "Vancouver", state.getCustomsStatus(), minted, now);
        }

        String milestoneId = scopedTradeId("OPM", tenantId, "OPM-2026-001");
        if (existsForTenant("order_payment_milestones", tenantId, "milestone_id", milestoneId)) {
            jdbc.update("UPDATE order_payment_milestones SET step_seq = ?, milestone_code = ? WHERE tenant_id = ? AND milestone_id = ?",
                    state.getPaymentMilestoneStep(), "MILESTONE_STEP_" + state.getPaymentMilestoneStep(), tenantId, milestoneId);
        } else {
            jdbc.update("INSERT INTO order_payment_milestones (milestone_id, tenant_id, order_id, step_seq, milestone_code, amount, currency_uom_id, status_id, settled_at) VALUES (?,?,?,?,?,?,?,?,?)",
                    milestoneId, tenantId, state.getUpstreamPoNo(), state.getPaymentMilestoneStep(),
                    "MILESTONE_STEP_" + state.getPaymentMilestoneStep(), new BigDecimal("42500.00"), "CAD", "PENDING", null);
        }
    }

    public void syncTelemetrySnapshot(String tenantId, TelematicsAssetEntity asset, String sourceTag, String onlineStatus) {
        Timestamp now = Timestamp.from(Instant.now());
        String snapshotId = "TS-" + sourceTag + "-" + asset.getSerialNo();
        if (snapshotId.length() > 64) {
            snapshotId = snapshotId.substring(0, 64);
        }
        if (existsForTenant("telematics_snapshots", tenantId, "snapshot_id", snapshotId)) {
            jdbc.update("UPDATE telematics_snapshots SET recorded_at = ?, latitude = ?, longitude = ?, engine_hours = ?, battery_voltage = ?, online_status = ? WHERE tenant_id = ? AND snapshot_id = ?",
                    now, BigDecimal.valueOf(asset.getGpsLat()), BigDecimal.valueOf(asset.getGpsLng()),
                    BigDecimal.valueOf(asset.getEngineHours()), BigDecimal.valueOf(asset.getBatteryVoltage()), onlineStatus, tenantId, snapshotId);
        } else {
            jdbc.update("INSERT INTO telematics_snapshots (snapshot_id, tenant_id, fixed_asset_id, recorded_at, latitude, longitude, engine_hours, battery_voltage, fuel_level_pct, online_status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    snapshotId, tenantId, asset.getSerialNo(), now, BigDecimal.valueOf(asset.getGpsLat()), BigDecimal.valueOf(asset.getGpsLng()),
                    BigDecimal.valueOf(asset.getEngineHours()), BigDecimal.valueOf(asset.getBatteryVoltage()), new BigDecimal("62.00"), onlineStatus, now);
        }
        jdbc.update("UPDATE telematics_devices SET status_id = ?, last_heartbeat_at = ? WHERE tenant_id = ? AND fixed_asset_id = ?",
                onlineStatus, now, tenantId, asset.getSerialNo());
    }

    public void syncClaimOverride(WarrantyClaimEntity claim, String reason, BigDecimal approvedAmount, String actor, String secondApprover) {
        syncClaimOverride(claim, reason, approvedAmount, actor, secondApprover, secondApprover != null && !secondApprover.isBlank());
    }

    public void syncClaimOverride(WarrantyClaimEntity claim, String reason, BigDecimal approvedAmount, String actor, String secondApprover, boolean requiresSecondSignoff) {
        Timestamp now = Timestamp.from(Instant.now());
        String overrideId = "OVR-" + claim.getClaimNo();
        if (overrideId.length() > 64) {
            overrideId = overrideId.substring(0, 64);
        }
        BigDecimal base = claim.getClaimedAmountCad() == null ? BigDecimal.ZERO : claim.getClaimedAmountCad();
        BigDecimal approved = approvedAmount == null ? base : approvedAmount;
        BigDecimal delta = approved.subtract(base);
        String policyRef = requiresSecondSignoff ? "P10_FOUR_EYES_OVERRIDE" : "P1_STANDARD_OVERRIDE";
        if (existsForTenant("claim_adjudication_overrides", claim.getTenantId(), "override_id", overrideId)) {
            jdbc.update("UPDATE claim_adjudication_overrides SET base_amount = ?, override_delta = ?, reason_code = ?, policy_ref = ?, justification_note = ?, requires_second_signoff = ?, approved_by_user_login_id = ?, second_approved_by_user_login_id = ? WHERE tenant_id = ? AND override_id = ?",
                    base, delta, reason == null ? "MANUAL_OVERRIDE" : reason, policyRef, reason, requiresSecondSignoff, actor, secondApprover, claim.getTenantId(), overrideId);
        } else {
            jdbc.update("INSERT INTO claim_adjudication_overrides (override_id, tenant_id, claim_id, base_amount, override_delta, reason_code, policy_ref, justification_note, requires_second_signoff, approved_by_user_login_id, second_approved_by_user_login_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    overrideId, claim.getTenantId(), claim.getClaimNo(), base, delta,
                    reason == null ? "MANUAL_OVERRIDE" : reason, policyRef, reason, requiresSecondSignoff, actor, secondApprover, now);
        }
    }

    private String maskDoubleBlindToken(String prefix, String rawValue) {
        if (rawValue == null || rawValue.isBlank()) {
            return prefix + "-REDACTED";
        }
        String trimmed = rawValue.trim();
        if (trimmed.toUpperCase().startsWith(prefix + "-")) {
            return trimmed;
        }
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] digest = md.digest(trimmed.getBytes(java.nio.charset.StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (int i = 0; i < 4; i++) {
                hex.append(String.format("%02X", digest[i]));
            }
            return prefix + "-" + hex;
        } catch (Exception ex) {
            return prefix + "-REDACTED";
        }
    }

    public void syncUpstreamWarrantySubmission(WarrantyClaimEntity claim, String principalParty, String targetOem,
                                               String maskedSite, String meterSource, BigDecimal submittedHours) {
        Timestamp now = Timestamp.from(Instant.now());
        String submissionId = "UP-" + claim.getClaimNo();
        if (submissionId.length() > 64) {
            submissionId = submissionId.substring(0, 64);
        }
        String upstreamClaim = claim.getUpstreamProxyClaimNo() != null ? claim.getUpstreamProxyClaimNo() : "UP-" + claim.getClaimNo();
        String safeDealerToken = maskDoubleBlindToken("DLR-MASKED", claim.getDealerCode());
        String safeSiteToken = maskDoubleBlindToken("SITE-MASKED", maskedSite);
        if (existsForTenant("upstream_warranty_submissions", claim.getTenantId(), "submission_id", submissionId)) {
            jdbc.update("UPDATE upstream_warranty_submissions SET upstream_claim_id = ?, upstream_status_id = ?, principal_party_id = ?, target_oem_party_id = ?, masked_dealer_code = ?, masked_site_code = ?, meter_source = ?, submitted_hours = ? WHERE tenant_id = ? AND submission_id = ?",
                    upstreamClaim, claim.getStatus(), principalParty, targetOem, safeDealerToken, safeSiteToken, meterSource, submittedHours, claim.getTenantId(), submissionId);
        } else {
            jdbc.update("INSERT INTO upstream_warranty_submissions (submission_id, tenant_id, downstream_claim_id, upstream_claim_id, principal_party_id, target_oem_party_id, masked_dealer_code, masked_site_code, meter_source, submitted_hours, upstream_status_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    submissionId, claim.getTenantId(), claim.getClaimNo(), upstreamClaim, principalParty, targetOem,
                    safeDealerToken, safeSiteToken, meterSource, submittedHours, claim.getStatus(), now);
        }
    }

    public void syncTenantEntitlements(TenantEntity tenant, String updatedBy) {
        Timestamp now = Timestamp.from(Instant.now());
        Map<String, Boolean> modules = new LinkedHashMap<>();
        modules.put("gpsTelemetry", tenant.isGpsTelemetry());
        modules.put("requiresGpsHours", tenant.isRequiresGpsHours());
        modules.put("pdiCommissioning", tenant.isPdiCommissioning());
        modules.put("mobileOffline", tenant.isMobileOffline());
        modules.put("parts3dTwin", tenant.isParts3dTwin());
        modules.put("rmaInspection", tenant.isRmaInspection());
        modules.put("rebateQuota", tenant.isRebateQuota());
        modules.put("oemSubrogation", tenant.isOemSubrogation());
        modules.put("erpIntegration", tenant.isErpIntegration());
        modules.put("tradeUpstream", tenant.isTradeUpstream());

        for (Map.Entry<String, Boolean> entry : modules.entrySet()) {
            String entitlementId = "TME-" + tenant.getTenantId() + "-" + entry.getKey();
            if (entitlementId.length() > 128) {
                entitlementId = entitlementId.substring(0, 128);
            }
            Integer existingRow = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM tenant_module_entitlements WHERE tenant_id = ? AND module_code = ?",
                    Integer.class, tenant.getTenantId(), entry.getKey());
            if (existingRow != null && existingRow > 0) {
                jdbc.update("UPDATE tenant_module_entitlements SET enabled = ?, updated_by = ?, updated_at = ? WHERE tenant_id = ? AND module_code = ?",
                        entry.getValue(), updatedBy, now, tenant.getTenantId(), entry.getKey());
            } else {
                jdbc.update("INSERT INTO tenant_module_entitlements (entitlement_id, tenant_id, module_code, enabled, config_jsonb, updated_by, updated_at) VALUES (?,?,?,?,?,?,?)",
                        entitlementId, tenant.getTenantId(), entry.getKey(), entry.getValue(), "{}", updatedBy, now);
            }
        }
    }

    public void syncIdentityMaskingPolicy(TenantEntity tenant) {
        Timestamp now = Timestamp.from(Instant.now());
        Integer count = jdbc.queryForObject(
                "SELECT COUNT(*) FROM identity_masking_policies WHERE tenant_id = ?", Integer.class, tenant.getTenantId());
        if (count != null && count > 0) {
            jdbc.update("UPDATE identity_masking_policies SET mask_downstream_party = ?, mask_upstream_party = ?, mask_gps_location = ?, allow_telemetry_hours_and_dtc = ?, require_media_redaction = ?, disable_house_account_carveout = ?, updated_at = ? WHERE tenant_id = ?",
                    tenant.isMaskDownstreamToUpstream(), tenant.isMaskUpstreamToDownstream(), tenant.isMaskGpsLocationToUpstream(),
                    true, tenant.isRequirePhotoRedactionForUpstream(), tenant.isDisableHouseAccountCarveout(), now, tenant.getTenantId());
        } else {
            String policyId = "IMP-" + tenant.getTenantId();
            if (policyId.length() > 64) {
                policyId = policyId.substring(0, 64);
            }
            jdbc.update("INSERT INTO identity_masking_policies (policy_id, tenant_id, viewer_role_code, mask_downstream_party, mask_upstream_party, mask_gps_location, allow_telemetry_hours_and_dtc, require_media_redaction, disable_house_account_carveout, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                    policyId, tenant.getTenantId(), "DEFAULT", tenant.isMaskDownstreamToUpstream(), tenant.isMaskUpstreamToDownstream(),
                    tenant.isMaskGpsLocationToUpstream(), true, tenant.isRequirePhotoRedactionForUpstream(),
                    tenant.isDisableHouseAccountCarveout(), now);
        }
    }

    public void syncSupportElevation(OpsElevationSessionEntity session, String tenantId, String approvedByAdmin) {
        Instant anchor = session.getUpdatedAt() != null ? session.getUpdatedAt() : Instant.now();
        Timestamp now = Timestamp.from(anchor);
        boolean terminated = "EXPIRED".equalsIgnoreCase(session.getStatus()) || "REVOKED".equalsIgnoreCase(session.getStatus());
        Timestamp expires = Timestamp.from(terminated ? anchor : anchor.plusSeconds(session.getTtlMinutes() * 60L));
        String elevationId = "ELEV-" + session.getSessionId();
        if (elevationId.length() > 64) {
            elevationId = elevationId.substring(0, 64);
        }
        if (existsForTenant("platform_support_elevations", tenantId, "elevation_id", elevationId)) {
            jdbc.update("UPDATE platform_support_elevations SET access_mode = ?, expires_at = ? WHERE tenant_id = ? AND elevation_id = ?",
                    session.getMode(), expires, tenantId, elevationId);
        } else {
            jdbc.update("INSERT INTO platform_support_elevations (elevation_id, tenant_id, ops_user_login_id, target_tenant_id, support_ticket_code, approved_by_tenant_admin_id, access_mode, reason_summary, granted_at, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    elevationId, tenantId, session.getOperatorCode(), tenantId, session.getSessionId(), approvedByAdmin,
                    session.getMode(), "Support elevation " + session.getSessionId(), now, expires, now);
        }
    }

    public void revokeSupportElevation(String sessionId, String tenantId, String actor) {
        Timestamp now = Timestamp.from(Instant.now());
        String elevationId = "ELEV-" + sessionId;
        if (elevationId.length() > 64) {
            elevationId = elevationId.substring(0, 64);
        }
        int updated = jdbc.update("UPDATE platform_support_elevations SET revoked_at = ?, revoked_by_user_login_id = ? WHERE tenant_id = ? AND elevation_id = ?",
                now, actor, tenantId, elevationId);
        if (updated == 0) {
            jdbc.update("INSERT INTO platform_support_elevations (elevation_id, tenant_id, ops_user_login_id, target_tenant_id, support_ticket_code, approved_by_tenant_admin_id, access_mode, reason_summary, granted_at, expires_at, revoked_at, revoked_by_user_login_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    elevationId, tenantId, actor, tenantId, sessionId, "UL-P9-ADMIN",
                    "READ_ONLY_AUDIT", "Revoked support elevation", now, now, now, actor, now);
        }
    }
}
