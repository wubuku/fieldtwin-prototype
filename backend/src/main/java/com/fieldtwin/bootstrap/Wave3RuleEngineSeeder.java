package com.fieldtwin.bootstrap;

import com.fieldtwin.domain.entity.AgreementVersionEntity;
import com.fieldtwin.domain.entity.ClaimLineItemEntity;
import com.fieldtwin.domain.entity.SettlementDocumentEntity;
import com.fieldtwin.repository.AgreementVersionRepository;
import com.fieldtwin.repository.ClaimLineItemRepository;
import com.fieldtwin.repository.SettlementDocumentRepository;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Wave 3 deterministic rule-engine & append-only settlement ledger seeder.
 * Strictly uses anonymized OEM partner names (zero real third-party brands).
 */
@Component
@Order(3)
public class Wave3RuleEngineSeeder implements ApplicationRunner {

    private static final String CANONICAL_RULE_JSON = """
            {
              "schema_version": "1.1.0",
              "agreement_meta": {
                "agreement_code": "AGR-CA-2026-DLR001",
                "version": 2,
                "dealer_code": "DLR-001",
                "currency": "CAD",
                "effective_from": "2026-01-01",
                "effective_to": "2026-12-31",
                "territories": ["CA-AB", "CA-BC"],
                "exclusivity_type": "EXCLUSIVE"
              },
              "discount_policy": {
                "tier_programs": [
                  {
                    "program_code": "WHOLEGOODS_FY26",
                    "discount_mode": "RETROACTIVE_REBATE",
                    "tier_calc_method": "CLIFF_RETROACTIVE",
                    "tiers": [
                      {"tier_code": "T1_BASE", "min_amount": 0, "max_amount": 750000, "min_units": 0, "discount_rate_pct": 2.0},
                      {"tier_code": "T2_REGIONAL", "min_amount": 750000, "max_amount": 1500000, "min_units": 10, "discount_rate_pct": 4.0},
                      {"tier_code": "T3_PREMIER", "min_amount": 1500000, "max_amount": null, "min_units": 20, "discount_rate_pct": 6.0}
                    ]
                  },
                  {
                    "program_code": "PARTS_FY26",
                    "discount_mode": "OFF_INVOICE",
                    "tier_calc_method": "INCREMENTAL",
                    "tiers": [
                      {"tier_code": "P1_STD", "min_amount": 0, "max_amount": 100000, "min_units": null, "discount_rate_pct": 0.0},
                      {"tier_code": "P2_STOCK", "min_amount": 100000, "max_amount": 250000, "min_units": null, "discount_rate_pct": 5.0},
                      {"tier_code": "P3_MASTER", "min_amount": 250000, "max_amount": null, "min_units": null, "discount_rate_pct": 8.0}
                    ]
                  }
                ]
              },
              "exclusivity_quota": {
                "annual_minimum_amount": 1800000,
                "annual_minimum_units": 24,
                "minimum_parts_stock_amount": 75000,
                "house_account_attainment_credit_pct": 50,
                "house_account_commission_pct": 3.0,
                "at_risk_warning_ratio": 0.8,
                "quarterly_weight_pct": [25, 15, 25, 35]
              },
              "warranty_policy": {
                "coverage_clock": {
                  "duration_months": 24,
                  "max_engine_hours": 2000,
                  "stock_grace_limit_months": 6,
                  "claim_submission_window_days": 30,
                  "appeal_window_days": 15,
                  "max_appeal_count": 1
                },
                "labor_reimbursement": {
                  "approved_hourly_rate": 125.0,
                  "enforce_srt_cap": true,
                  "parts_markup_pct": 0.0
                },
                "travel_reimbursement": {
                  "eligible": true,
                  "rate_per_km": 0.85,
                  "retainer_free_radius_km": 200,
                  "max_claim_cap_amount": 250.0,
                  "max_round_trip_km": 400
                },
                "exclusions": {
                  "wear_and_tear_part_categories": ["FILTERS", "BELTS", "BULBS", "BATTERIES", "TIRES", "FLUIDS"],
                  "require_maintenance_log_above_hours": 500,
                  "comeback_window_days": 60,
                  "comeback_window_hours": 200,
                  "comeback_action": "FLAG_FOR_HUMAN_REVIEW"
                },
                "pass_through_oems": [
                  {"component_group": "DIESEL_ENGINE", "oem_name": "OEM-B", "routing_action": "ROUTE_TO_OEM_PARTNER"},
                  {"component_group": "ALTERNATOR", "oem_name": "OEM-C", "routing_action": "MANUAL_SPLIT_CLAIM"},
                  {"component_group": "CONTROLLER_ECU", "oem_name": "OEM-D", "routing_action": "ROUTE_TO_OEM_PARTNER"}
                ],
                "approval_thresholds": {
                  "auto_approve_max_amount": 1500.0,
                  "first_line_override_cap_amount": 250.0,
                  "min_ocr_confidence": 0.92,
                  "rma_required_above_part_cost": 250.0
                },
                "fallback_policy": {
                  "allow_whole_unit_claim": false,
                  "unlisted_part_action": "ROUTE_TO_HUMAN_REVIEW",
                  "missing_srt_action": "APPLY_DEFAULT_CAP_THEN_REVIEW",
                  "default_labor_cap_hours": 2.0
                },
                "exception_policies": [
                  {
                    "reason_code": "EX_COLD_WEATHER_EXTRACTION",
                    "max_temp_celsius": -25,
                    "max_overage_hours": 0.8,
                    "max_delta_amount": 250.0,
                    "required_evidence_types": ["WEATHER_LOG", "FAILED_PART_PHOTO"],
                    "approval_tier": "FIRST_LINE_P1"
                  },
                  {
                    "reason_code": "EX_EMERGENCY_NO_PREAUTH",
                    "max_temp_celsius": null,
                    "max_overage_hours": 4.0,
                    "max_delta_amount": 1500.0,
                    "required_evidence_types": ["WORK_ORDER_PDF", "HOUR_METER_PHOTO"],
                    "approval_tier": "FOUR_EYES_P10"
                  }
                ]
              }
            }
            """;

    private final AgreementVersionRepository versionRepo;
    private final ClaimLineItemRepository lineItemRepo;
    private final SettlementDocumentRepository settlementRepo;

    public Wave3RuleEngineSeeder(
            AgreementVersionRepository versionRepo,
            ClaimLineItemRepository lineItemRepo,
            SettlementDocumentRepository settlementRepo
    ) {
        this.versionRepo = versionRepo;
        this.lineItemRepo = lineItemRepo;
        this.settlementRepo = settlementRepo;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        Instant now = Instant.now();

        for (String tenantCode : List.of("blueforce", "oem_direct", "distributor_b", "dealer_operator")) {
            String versionId = "blueforce".equals(tenantCode)
                    ? "AGR-CA-2026-DLR001-V2"
                    : "AGR-CA-2026-DLR001-V2-" + tenantCode;
            if (versionRepo.existsById(versionId)) {
                continue;
            }
            AgreementVersionEntity v2 = new AgreementVersionEntity();
            v2.setVersionId(versionId);
            v2.setTenantId(tenantCode);
            v2.setAgreementNo("AGR-CA-2026-DLR001");
            v2.setVersionNo(2);
            v2.setSchemaVersion("1.1.0");
            v2.setStatus("ACTIVE");
            v2.setCurrency("CAD");
            v2.setEffectiveFrom(LocalDate.of(2026, 1, 1));
            v2.setEffectiveTo(LocalDate.of(2026, 12, 31));
            v2.setRuleJson(CANONICAL_RULE_JSON);
            v2.setClauseProvenanceJson("{\"verified\":true,\"clauses\":14}");
            v2.setRowVersion(1);
            v2.setUpdatedAt(now);
            versionRepo.save(v2);
        }

        if (lineItemRepo.count() == 0) {
            ClaimLineItemEntity part = new ClaimLineItemEntity();
            part.setLineItemId("LI-0891-PART");
            part.setTenantId("blueforce");
            part.setClaimNo("WC-2026-0891");
            part.setLineCode("ST-4420-12V");
            part.setLineType("PART");
            part.setCatalogMatchStatus("BOM_MATCHED");
            part.setClaimedQty(new BigDecimal("1.00"));
            part.setClaimedUnitRate(new BigDecimal("420.00"));
            part.setApprovedQty(new BigDecimal("1.00"));
            part.setApprovedAmountCad(new BigDecimal("420.00"));
            part.setStatus("APPROVED");
            part.setReasonCode("PART_COVERED");
            part.setRmaRequired(true);
            part.setCreatedAt(now);

            ClaimLineItemEntity labor = new ClaimLineItemEntity();
            labor.setLineItemId("LI-0891-LABOR");
            labor.setTenantId("blueforce");
            labor.setClaimNo("WC-2026-0891");
            labor.setLineCode("LBR-SRT-442");
            labor.setLineType("LABOR");
            labor.setCatalogMatchStatus("BOM_MATCHED");
            labor.setClaimedQty(new BigDecimal("2.10"));
            labor.setClaimedUnitRate(new BigDecimal("125.00"));
            labor.setSrtStandardHours(new BigDecimal("1.50"));
            labor.setApprovedQty(new BigDecimal("1.50"));
            labor.setApprovedAmountCad(new BigDecimal("187.50"));
            labor.setStatus("TRUNCATED");
            labor.setReasonCode("SRT_LABOR_CAPPED");
            labor.setRmaRequired(false);
            labor.setCreatedAt(now);

            lineItemRepo.saveAll(List.of(part, labor));
        }

        if (settlementRepo.count() == 0) {
            SettlementDocumentEntity cm = new SettlementDocumentEntity();
            cm.setDocNo("CM-2026-4418");
            cm.setTenantId("blueforce");
            cm.setDocType("CREDIT_MEMO");
            cm.setReferenceNo("WC-2026-0891");
            cm.setDealerCode("DLR-001");
            cm.setCurrency("CAD");
            cm.setAmountCad(new BigDecimal("630.00"));
            cm.setFxRateApplied(new BigDecimal("1.0000"));
            cm.setStatus("POSTED");
            cm.setMemoNote("Warranty adjudication credit memo incl. cold-weather override");
            cm.setCreatedBy("p1");
            cm.setCreatedAt(now);

            SettlementDocumentEntity dm = new SettlementDocumentEntity();
            dm.setDocNo("DM-2026-0087");
            dm.setTenantId("blueforce");
            dm.setDocType("DEBIT_MEMO");
            dm.setReferenceNo("CR-2026-0087");
            dm.setDealerCode("DLR-001");
            dm.setCurrency("CAD");
            dm.setAmountCad(new BigDecimal("-68500.00"));
            dm.setFxRateApplied(new BigDecimal("1.0000"));
            dm.setStatus("POSTED");
            dm.setMemoNote("Return clawback reducing FY26 net spend");
            dm.setCreatedBy("p3");
            dm.setCreatedAt(now);

            SettlementDocumentEntity ra = new SettlementDocumentEntity();
            ra.setDocNo("RA-2026-Q4-DLR001");
            ra.setTenantId("blueforce");
            ra.setDocType("REBATE_ACCRUAL");
            ra.setReferenceNo("AGR-CA-2026-DLR001");
            ra.setDealerCode("DLR-001");
            ra.setCurrency("CAD");
            ra.setAmountCad(new BigDecimal("56800.00"));
            ra.setFxRateApplied(new BigDecimal("1.3845"));
            ra.setStatus("POSTED");
            ra.setMemoNote("FY26 Q4 Tier-2 4.0% rebate accrual snapshot");
            ra.setCreatedBy("p3");
            ra.setCreatedAt(now);

            settlementRepo.saveAll(List.of(cm, dm, ra));
        }
    }
}
