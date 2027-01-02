package com.fieldtwin.service;

import com.fieldtwin.config.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Wave 48: Authoritative DB-backed compliance hold evaluator for WCB/COR holds,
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
        return rows.stream().anyMatch(Boolean.TRUE::equals);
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
