package com.fieldtwin.service;

import com.fieldtwin.config.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Wave 48 / Wave 50: Authoritative DB-backed compliance hold evaluator for WCB/COR holds
 * (channel_agreements.wcb_hold + party_identifications WCB/COR expiry),
 * AR Credit Holds (WHOLE_GOODS shipment & cash payout blocks), and Force Majeure waivers.
 */
@Service
public class ChannelComplianceGuardService {

    private final JdbcTemplate jdbcTemplate;

    public ChannelComplianceGuardService(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public Map<String, Object> getComplianceHoldStatus(String tenantId, String dealerCode) {
        boolean wcbHold = isWcbHoldActive(tenantId, dealerCode);
        boolean arCreditHold = isArCreditHoldActive(tenantId, dealerCode);
        String forceMajeureCode = findActiveForceMajeureCode(tenantId, dealerCode);
        boolean forceMajeureActive = forceMajeureCode != null;

        Map<String, Object> status = new LinkedHashMap<>();
        status.put("tenantId", tenantId);
        status.put("dealerCode", dealerCode == null || dealerCode.isBlank() ? "ALL" : dealerCode);
        status.put("wcbHoldActive", wcbHold);
        status.put("arCreditHoldActive", arCreditHold);
        status.put("forceMajeureActive", forceMajeureActive);
        status.put("forceMajeureCode", forceMajeureCode);
        status.put("wholeGoodsShipmentBlocked", arCreditHold);
        status.put("subcontractorDispatchBlocked", wcbHold);
        status.put("rebateCashPayoutBlocked", wcbHold || arCreditHold);
        status.put("emergencyWarrantyAllowed", true);
        status.put("claimWindowDays", forceMajeureActive ? 60 : 30);
        return status;
    }

    public boolean isWcbHoldActive(String tenantId, String dealerCode) {
        List<Boolean> rows;
        if (dealerCode != null && !dealerCode.isBlank()) {
            rows = jdbcTemplate.query(
                    "SELECT wcb_hold FROM channel_agreements WHERE tenant_id = ? AND dealer_code = ? AND UPPER(status) NOT IN ('TERMINATED','REVOKED')",
                    (rs, i) -> rs.getBoolean("wcb_hold"),
                    tenantId, dealerCode);
        } else {
            rows = jdbcTemplate.query(
                    "SELECT wcb_hold FROM channel_agreements WHERE tenant_id = ? AND UPPER(status) NOT IN ('TERMINATED','REVOKED')",
                    (rs, i) -> rs.getBoolean("wcb_hold"),
                    tenantId);
        }
        if (rows.stream().anyMatch(Boolean.TRUE::equals)) {
            return true;
        }
        String todayIso = LocalDate.now().toString();
        String certExpirySql = "SELECT COUNT(*) FROM party_identifications WHERE tenant_id = ? "
                + (dealerCode != null && !dealerCode.isBlank() ? "AND party_id = ? " : "")
                + "AND (UPPER(party_id_type_code) LIKE '%WCB%' OR UPPER(party_id_type_code) LIKE '%COR%') "
                + "AND (UPPER(status) = 'EXPIRED' OR (effective_thru IS NOT NULL AND effective_thru <> '' AND effective_thru < ?))";
        Integer expiredCertCount = dealerCode != null && !dealerCode.isBlank()
                ? jdbcTemplate.queryForObject(certExpirySql, Integer.class, tenantId, dealerCode, todayIso)
                : jdbcTemplate.queryForObject(certExpirySql, Integer.class, tenantId, todayIso);
        return expiredCertCount != null && expiredCertCount > 0;
    }

    public boolean isArCreditHoldActive(String tenantId, String dealerCode) {
        List<String> rows;
        if (dealerCode != null && !dealerCode.isBlank()) {
            rows = jdbcTemplate.query(
                    "SELECT doc_type FROM settlement_documents WHERE tenant_id = ? AND dealer_code = ? "
                            + "AND UPPER(doc_type) IN ('AR_CREDIT_HOLD','AR_CREDIT_HOLD_RELEASE') "
                            + "ORDER BY created_at DESC LIMIT 1",
                    (rs, i) -> rs.getString("doc_type"),
                    tenantId, dealerCode);
        } else {
            rows = jdbcTemplate.query(
                    "SELECT doc_type FROM settlement_documents WHERE tenant_id = ? "
                            + "AND UPPER(doc_type) IN ('AR_CREDIT_HOLD','AR_CREDIT_HOLD_RELEASE') "
                            + "ORDER BY created_at DESC LIMIT 1",
                    (rs, i) -> rs.getString("doc_type"),
                    tenantId);
        }
        return !rows.isEmpty() && "AR_CREDIT_HOLD".equalsIgnoreCase(rows.get(0));
    }

    public String findActiveForceMajeureCode(String tenantId, String dealerCode) {
        List<String> rows;
        if (dealerCode != null && !dealerCode.isBlank()) {
            rows = jdbcTemplate.query(
                    "SELECT force_majeure_code FROM channel_agreements WHERE tenant_id = ? AND dealer_code = ? "
                            + "AND force_majeure_active = TRUE ORDER BY updated_at DESC LIMIT 1",
                    (rs, i) -> rs.getString("force_majeure_code"),
                    tenantId, dealerCode);
        } else {
            rows = jdbcTemplate.query(
                    "SELECT force_majeure_code FROM channel_agreements WHERE tenant_id = ? "
                            + "AND force_majeure_active = TRUE ORDER BY updated_at DESC LIMIT 1",
                    (rs, i) -> rs.getString("force_majeure_code"),
                    tenantId);
        }
        if (rows.isEmpty()) {
            return null;
        }
        String code = rows.get(0);
        return (code == null || code.isBlank()) ? "FM-ACTIVE" : code;
    }

    public void assertWholeGoodsShipmentAllowed(String tenantId, String dealerCode) {
        if (isArCreditHoldActive(tenantId, dealerCode)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "AR_CREDIT_HOLD_SHIPMENT_BLOCKED",
                    "Outbound whole-goods shipment blocked: dealer " + (dealerCode == null ? "DLR-001" : dealerCode)
                            + " is under active 60d+ AR_CREDIT_HOLD (emergency warranty claims remain allowed)."
            );
        }
    }

    public void assertSubcontractorDispatchAllowed(String tenantId, String dealerCode) {
        if (isWcbHoldActive(tenantId, dealerCode)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "WCB_HOLD_DISPATCH_BLOCKED",
                    "Field subcontractor dispatch blocked: active WCB/COR compliance hold or expired certificate detected for tenant "
                            + tenantId + "."
            );
        }
    }

    public void assertRebatePayoutAllowed(String tenantId, String dealerCode) {
        if (isWcbHoldActive(tenantId, dealerCode)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "WCB_HOLD_PAYOUT_BLOCKED",
                    "Rebate cash disbursement blocked: dealer " + (dealerCode == null ? "DLR-001" : dealerCode)
                            + " is under active WCB/COR compliance hold until renewed certificate is verified."
            );
        }
        if (isArCreditHoldActive(tenantId, dealerCode)) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "AR_CREDIT_HOLD_PAYOUT_BLOCKED",
                    "Rebate cash disbursement blocked: dealer " + (dealerCode == null ? "DLR-001" : dealerCode)
                            + " is under active AR_CREDIT_HOLD. Post REBATE_OFFSET_AGAINST_AR first."
            );
        }
    }
}
