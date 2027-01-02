package com.fieldtwin.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.AgreementVersionEntity;
import com.fieldtwin.domain.entity.RuleEvaluationLogEntity;
import com.fieldtwin.repository.AgreementVersionRepository;
import com.fieldtwin.repository.RuleEvaluationLogRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Authoritative server-side zero-LLM Deterministic Warranty Adjudication Engine.
 * Mirrors src/domain/rule-engine/warrantyEngine.ts and persists every evaluation to rule_evaluation_logs.
 */
@Service
public class WarrantyRuleEngineService {

    private final AgreementVersionRepository versionRepo;
    private final RuleEvaluationLogRepository evalLogRepo;
    private final ObjectMapper objectMapper;
    private final JdbcTemplate jdbcTemplate;
    private final ChannelComplianceGuardService complianceGuard;

    public WarrantyRuleEngineService(
            AgreementVersionRepository versionRepo,
            RuleEvaluationLogRepository evalLogRepo,
            ObjectMapper objectMapper,
            JdbcTemplate jdbcTemplate,
            ChannelComplianceGuardService complianceGuard
    ) {
        this.versionRepo = versionRepo;
        this.evalLogRepo = evalLogRepo;
        this.objectMapper = objectMapper;
        this.jdbcTemplate = jdbcTemplate;
        this.complianceGuard = complianceGuard;
    }

    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> adjudicate(Map<String, Object> input) {
        RequestContext.ContextData ctx = RequestContext.current();
        String agreementNo = String.valueOf(input.getOrDefault("agreementNo", "AGR-CA-2026-DLR001"));
        AgreementVersionEntity version = versionRepo
                .findFirstByTenantIdAndAgreementNoAndStatusOrderByVersionNoDesc(ctx.tenantId(), agreementNo, "ACTIVE")
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGREEMENT_RULE_NOT_FOUND", "Active agreement rule not found: " + agreementNo));

        JsonNode rule = parseJson(version.getRuleJson());
        JsonNode wp = rule.path("warranty_policy");
        JsonNode clock = wp.path("coverage_clock");
        JsonNode labor = wp.path("labor_reimbursement");
        JsonNode travel = wp.path("travel_reimbursement");
        JsonNode exclusions = wp.path("exclusions");
        JsonNode thresholds = wp.path("approval_thresholds");
        JsonNode fallback = wp.path("fallback_policy");

        String claimNo = String.valueOf(input.getOrDefault("claimNumber", "WC-2026-EVAL"));
        boolean persistToClaim = Boolean.TRUE.equals(input.get("persistToClaim"))
                || "true".equalsIgnoreCase(String.valueOf(input.get("persistToClaim")));
        String persistedCurrentStatus = null;
        Integer persistedCurrentVersion = null;
        String persistedClaimSerialNo = null;
        if (persistToClaim) {
            RequestContext.requirePersona("p1", "p10", "ops");
            List<Map<String, Object>> claimRows = jdbcTemplate.queryForList(
                    "SELECT status, row_version, serial_no FROM warranty_claims WHERE tenant_id = ? AND claim_no = ?",
                    ctx.tenantId(), claimNo);
            if (claimRows.isEmpty()) {
                throw new ApiException(HttpStatus.NOT_FOUND, "CLAIM_NOT_FOUND",
                        "Warranty claim not found for tenant: " + claimNo);
            }
            persistedCurrentStatus = String.valueOf(claimRows.get(0).get("status"));
            persistedCurrentVersion = ((Number) claimRows.get(0).get("row_version")).intValue();
            persistedClaimSerialNo = claimRows.get(0).get("serial_no") == null
                    ? null : String.valueOf(claimRows.get(0).get("serial_no"));
        }

        double monthsElapsed = toDouble(input.get("monthsElapsed"), 12.0);
        double hoursLogged = toDouble(input.get("hoursLogged"), 1200.0);
        double stockWaitMonths = Math.max(0.0, toDouble(input.get("stockWaitMonths"), 0.0));
        Integer daysSinceRepair = input.get("daysSinceRepairCompletion") == null ? null : toInt(input.get("daysSinceRepairCompletion"), 0);
        String meterSource = input.get("meterSource") == null ? "OCR_PHOTO" : String.valueOf(input.get("meterSource"));
        Double ocrConfidence = input.get("ocrMinConfidence") == null ? null : toDouble(input.get("ocrMinConfidence"), 1.0);

        List<String> attachedEvidence = toStringList(input.get("attachedEvidenceTypes"));
        boolean hasMaintenanceLog = input.get("hasMaintenanceLog") != null
                ? Boolean.TRUE.equals(input.get("hasMaintenanceLog"))
                : attachedEvidence.contains("MAINTENANCE_LOG");

        List<Map<String, Object>> trace = new ArrayList<>();
        List<String> reasons = new ArrayList<>();

        // Wave 44 / Wave 49: Anti-tamper authoritative engine-hours floor from fixed_assets regardless of declared meterSource
        if (persistToClaim && persistedClaimSerialNo != null && !persistedClaimSerialNo.isBlank()) {
            List<Map<String, Object>> assetRows = jdbcTemplate.queryForList(
                    "SELECT engine_hours FROM fixed_assets WHERE tenant_id = ? AND serial_no = ?",
                    ctx.tenantId(), persistedClaimSerialNo);
            if (!assetRows.isEmpty() && assetRows.get(0).get("engine_hours") instanceof Number n) {
                double authoritativeHours = n.doubleValue();
                if (authoritativeHours > hoursLogged) {
                    trace.add(traceItem("WARRANTY_GPS_HOURS_FLOOR", "fixed_assets.engine_hours",
                            true, "FLOOR_ENFORCED",
                            "Requested " + hoursLogged + "h raised to authoritative asset " + authoritativeHours + "h for " + persistedClaimSerialNo));
                    hoursLogged = authoritativeHours;
                }
            }
        }

        // 1. Dual-dimension warranty clock + stock grace penalty
        double stockGrace = clock.path("stock_grace_limit_months").asDouble(6.0);
        double durationMonths = clock.path("duration_months").asDouble(24.0);
        double maxEngineHours = clock.path("max_engine_hours").asDouble(2000.0);
        double excessStock = round2(Math.max(0.0, stockWaitMonths - stockGrace));
        double effectiveMonths = round2(monthsElapsed + excessStock);
        boolean monthsPassed = effectiveMonths <= durationMonths;
        boolean hoursPassed = hoursLogged <= maxEngineHours;
        boolean dualClockPassed = monthsPassed && hoursPassed;

        trace.add(traceItem("WARRANTY_CALENDAR_CLOCK", "warranty_policy.coverage_clock.duration_months",
                monthsPassed, monthsPassed ? "PASS" : "EXPIRED",
                "effective=" + effectiveMonths + "m (raw=" + monthsElapsed + "m + excessStock=" + excessStock + "m) vs " + durationMonths + "m"));
        trace.add(traceItem("WARRANTY_HOUR_CLOCK", "warranty_policy.coverage_clock.max_engine_hours",
                hoursPassed, hoursPassed ? "PASS" : "EXPIRED",
                hoursLogged + "h vs " + maxEngineHours + "h"));

        // 2. 500h Maintenance Log Gate (fail-closed)
        double pmThreshold = exclusions.path("require_maintenance_log_above_hours").asDouble(500.0);
        boolean needsPm = hoursLogged > pmThreshold;
        boolean pmPassed = !needsPm || hasMaintenanceLog;
        trace.add(traceItem("WARRANTY_PM_LOG_GATE", "warranty_policy.exclusions.require_maintenance_log_above_hours",
                pmPassed, pmPassed ? "PASS" : "MISSING_PM_LOG",
                "hours=" + hoursLogged + "h vs threshold=" + pmThreshold + "h, present=" + hasMaintenanceLog));

        // 3. Submission window (Wave 50 P1-9: dynamically extended to 60d under active Force Majeure)
        int subWindowDays = clock.path("claim_submission_window_days").asInt(30);
        String activeForceMajeureCode = complianceGuard.findActiveForceMajeureCode(ctx.tenantId(), null);
        if (activeForceMajeureCode != null) {
            subWindowDays = Math.max(subWindowDays, 60);
            trace.add(traceItem("WARRANTY_FORCE_MAJEURE_WINDOW", "channel_agreements.force_majeure_active",
                    true, "FORCE_MAJEURE_60D_EXTENDED",
                    "Force Majeure " + activeForceMajeureCode + " active; submission window extended to " + subWindowDays + "d"));
        }
        boolean subWindowPassed = daysSinceRepair == null || daysSinceRepair <= subWindowDays;
        if (daysSinceRepair != null) {
            trace.add(traceItem("WARRANTY_SUBMISSION_WINDOW", "warranty_policy.coverage_clock.claim_submission_window_days",
                    subWindowPassed, subWindowPassed ? "PASS" : "LATE_SUBMISSION",
                    daysSinceRepair + "d vs " + subWindowDays + "d"));
        }

        // 4. Comeback check
        int cbDays = exclusions.path("comeback_window_days").asInt(60);
        int cbHours = exclusions.path("comeback_window_hours").asInt(200);
        String cbAction = exclusions.path("comeback_action").asText("FLAG_FOR_HUMAN_REVIEW");
        boolean comebackTriggered = false;
        if (input.get("priorSamePartClaim") instanceof Map<?, ?> prior) {
            int pDays = toInt(prior.get("daysSincePriorClaim"), Integer.MAX_VALUE);
            double pHours = toDouble(prior.get("hoursSincePriorClaim"), Double.MAX_VALUE);
            comebackTriggered = pDays <= cbDays || pHours <= cbHours;
        }
        trace.add(traceItem("WARRANTY_COMEBACK_CHECK", "warranty_policy.exclusions.comeback_window_days",
                !comebackTriggered, comebackTriggered ? cbAction : "CLEAR",
                "triggered=" + comebackTriggered));

        // 5. Line-item adjudication
        Set<String> wearSet = new HashSet<>();
        exclusions.path("wear_and_tear_part_categories").forEach(n -> wearSet.add(n.asText().toUpperCase()));
        double partsMarkupFactor = 1.0 + (labor.path("parts_markup_pct").asDouble(0.0) / 100.0);
        double approvedHourlyRate = labor.path("approved_hourly_rate").asDouble(125.0);
        boolean enforceSrt = labor.path("enforce_srt_cap").asBoolean(true);
        double rmaThreshold = thresholds.path("rma_required_above_part_cost").asDouble(250.0);
        boolean allowWholeUnit = fallback.path("allow_whole_unit_claim").asBoolean(false);
        double defaultLaborCap = fallback.path("default_labor_cap_hours").asDouble(2.0);
        String missingSrtAction = fallback.path("missing_srt_action").asText("APPLY_DEFAULT_CAP_THEN_REVIEW");

        List<Map<String, Object>> inputLines = input.get("lines") instanceof List<?> list
                ? (List<Map<String, Object>>) list : List.of();
        // Wave 44: When persistToClaim=true and lines are omitted, hydrate authoritative claim_line_items from DB
        if (persistToClaim && inputLines.isEmpty()) {
            List<Map<String, Object>> dbLines = jdbcTemplate.queryForList(
                    "SELECT line_code, line_type, catalog_match_status, part_category, component_group, claimed_qty, claimed_unit_rate, srt_standard_hours FROM claim_line_items WHERE tenant_id = ? AND claim_no = ? ORDER BY line_item_id ASC",
                    ctx.tenantId(), claimNo);
            if (!dbLines.isEmpty()) {
                List<Map<String, Object>> hydrated = new ArrayList<>();
                for (Map<String, Object> r : dbLines) {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("lineCode", r.get("line_code"));
                    m.put("lineType", r.get("line_type"));
                    m.put("catalogMatchStatus", r.get("catalog_match_status"));
                    if (r.get("part_category") != null) m.put("partCategory", r.get("part_category"));
                    if (r.get("component_group") != null) m.put("componentGroup", r.get("component_group"));
                    m.put("claimedQty", r.get("claimed_qty"));
                    m.put("claimedUnitRate", r.get("claimed_unit_rate"));
                    if (r.get("srt_standard_hours") != null) m.put("srtStandardHours", r.get("srt_standard_hours"));
                    hydrated.add(m);
                }
                inputLines = hydrated;
            }
        }
        List<Map<String, Object>> lineResults = new ArrayList<>();
        boolean requiresHumanReview = false;
        boolean allPassThrough = !inputLines.isEmpty();
        boolean allRejected = !inputLines.isEmpty();
        double baseApprovedAmount = 0.0;

        for (Map<String, Object> line : inputLines) {
            String lineCode = String.valueOf(line.getOrDefault("lineCode", "LINE-1"));
            String lineType = String.valueOf(line.getOrDefault("lineType", "PART")).toUpperCase();
            String matchStatus = String.valueOf(line.getOrDefault("catalogMatchStatus", "BOM_MATCHED")).toUpperCase();
            String partCategory = line.get("partCategory") == null ? null : String.valueOf(line.get("partCategory")).toUpperCase();
            String componentGroup = line.get("componentGroup") == null ? null : String.valueOf(line.get("componentGroup"));
            double claimedQty = toDouble(line.get("claimedQty"), 1.0);
            double claimedRate = toDouble(line.get("claimedUnitRate"), 0.0);
            double claimedAmount = round2(claimedQty * claimedRate);

            if (!dualClockPassed) {
                lineResults.add(lineResult(lineCode, lineType, "REJECTED", claimedAmount, 0.0, 0.0, "OUT_OF_WARRANTY_CLOCK", null, false));
                allPassThrough = false;
                continue;
            }

            JsonNode ptOem = findPassThroughOem(wp.path("pass_through_oems"), componentGroup);
            if (("PART".equals(lineType) || "LABOR".equals(lineType)) && ptOem != null) {
                lineResults.add(lineResult(lineCode, lineType, "PASS_THROUGH", claimedAmount, 0.0, 0.0,
                        "PASS_THROUGH_" + ptOem.path("oem_name").asText().toUpperCase(),
                        ptOem.path("oem_name").asText(), false));
                allRejected = false;
                continue;
            }

            allPassThrough = false;

            if ("PART".equals(lineType)) {
                if (partCategory != null && wearSet.contains(partCategory)) {
                    lineResults.add(lineResult(lineCode, lineType, "REJECTED", claimedAmount, 0.0, 0.0, "WEAR_AND_TEAR_EXCLUDED", null, false));
                    continue;
                }
                if ("WHOLE_UNIT".equals(matchStatus) && !allowWholeUnit) {
                    lineResults.add(lineResult(lineCode, lineType, "REJECTED", claimedAmount, 0.0, 0.0, "WHOLE_UNIT_CLAIM_NOT_ALLOWED", null, false));
                    continue;
                }
                if ("UNCATALOGED".equals(matchStatus)) {
                    requiresHumanReview = true;
                    allRejected = false;
                    double approvedAmt = round2(claimedAmount * partsMarkupFactor);
                    baseApprovedAmount = round2(baseApprovedAmount + approvedAmt);
                    lineResults.add(lineResult(lineCode, lineType, "PENDING_HUMAN_REVIEW", claimedAmount, approvedAmt, claimedQty,
                            "FALLBACK_UNLISTED_PART_REVIEW", null, claimedAmount > rmaThreshold));
                    continue;
                }
                allRejected = false;
                double approvedAmt = round2(claimedAmount * partsMarkupFactor);
                baseApprovedAmount = round2(baseApprovedAmount + approvedAmt);
                lineResults.add(lineResult(lineCode, lineType, "APPROVED", claimedAmount, approvedAmt, claimedQty,
                        "PART_COVERED", null, claimedAmount > rmaThreshold));
            } else if ("LABOR".equals(lineType)) {
                if (comebackTriggered && "REJECT_LABOR_ONLY".equals(cbAction)) {
                    lineResults.add(lineResult(lineCode, lineType, "REJECTED", claimedAmount, 0.0, 0.0, "COMEBACK_LABOR_REJECTED", null, false));
                    continue;
                }
                double effRate = Math.min(claimedRate, approvedHourlyRate);
                boolean hasSrt = line.get("srtStandardHours") != null;
                double approvedQty = claimedQty;
                if (hasSrt && enforceSrt) {
                    approvedQty = Math.min(claimedQty, toDouble(line.get("srtStandardHours"), claimedQty));
                } else if (!hasSrt) {
                    requiresHumanReview = true;
                    if ("APPLY_DEFAULT_CAP_THEN_REVIEW".equals(missingSrtAction)) {
                        approvedQty = Math.min(claimedQty, defaultLaborCap);
                    }
                }
                double approvedAmt = round2(approvedQty * effRate);
                boolean truncated = approvedQty < claimedQty || effRate < claimedRate;
                allRejected = false;
                baseApprovedAmount = round2(baseApprovedAmount + approvedAmt);
                lineResults.add(lineResult(lineCode, lineType,
                        truncated ? "TRUNCATED" : "APPROVED", claimedAmount, approvedAmt, approvedQty,
                        !hasSrt ? "FALLBACK_DEFAULT_LABOR_CAP" : (truncated ? "SRT_LABOR_CAPPED" : "SRT_LABOR_APPROVED"),
                        null, false));
            } else {
                // TRAVEL
                boolean travelEligible = travel.path("eligible").asBoolean(true);
                if (!travelEligible) {
                    lineResults.add(lineResult(lineCode, lineType, "REJECTED", claimedAmount, 0.0, 0.0, "TRAVEL_NOT_ELIGIBLE", null, false));
                    continue;
                }
                double freeRadius = travel.path("retainer_free_radius_km").asDouble(200.0);
                double maxRtKm = travel.path("max_round_trip_km").asDouble(400.0);
                double ratePerKm = travel.path("rate_per_km").asDouble(0.85);
                double capAmt = travel.path("max_claim_cap_amount").asDouble(250.0);
                double rtKm = Math.min(toDouble(line.get("roundTripKm"), claimedQty), maxRtKm);
                double billableKm = Math.max(0.0, rtKm - freeRadius);
                double approvedAmt = round2(Math.min(round2(billableKm * ratePerKm), capAmt));
                if (approvedAmt > 0) allRejected = false;
                baseApprovedAmount = round2(baseApprovedAmount + approvedAmt);
                lineResults.add(lineResult(lineCode, lineType,
                        approvedAmt < claimedAmount ? "TRUNCATED" : "APPROVED", claimedAmount, approvedAmt, billableKm,
                        billableKm == 0 ? "TRAVEL_ABSORBED_BY_RETAINER" : (approvedAmt < claimedAmount ? "TRAVEL_CAPPED" : "TRAVEL_APPROVED"),
                        null, false));
            }
        }

        // 6. Exception policy evaluation (fail-closed)
        double overrideDelta = 0.0;
        String approvalTier = "AUTO";
        double firstLineCap = thresholds.path("first_line_override_cap_amount").asDouble(250.0);
        if (input.get("exceptionRequest") instanceof Map<?, ?> exReq) {
            String reasonCode = String.valueOf(exReq.get("reasonCode"));
            JsonNode policy = findExceptionPolicy(wp.path("exception_policies"), reasonCode);
            boolean eligible = false;
            String policyTier = "FIRST_LINE_P1";
            if (policy != null) {
                eligible = true;
                policyTier = policy.path("approval_tier").asText("FIRST_LINE_P1");
                if (!policy.path("max_temp_celsius").isNull() && !policy.path("max_temp_celsius").isMissingNode()) {
                    double maxTemp = policy.path("max_temp_celsius").asDouble();
                    if (exReq.get("ambientTempCelsius") == null || toDouble(exReq.get("ambientTempCelsius"), 999.0) > maxTemp) {
                        eligible = false;
                        reasons.add("TEMP_GATE_FAILED");
                    }
                }
                if (!policy.path("max_overage_hours").isNull() && !policy.path("max_overage_hours").isMissingNode()) {
                    double maxOh = policy.path("max_overage_hours").asDouble();
                    if (toDouble(exReq.get("requestedOverageHours"), 0.0) > maxOh) {
                        eligible = false;
                        reasons.add("OVERAGE_CAP_EXCEEDED");
                    }
                }
                if (!policy.path("max_delta_amount").isNull() && !policy.path("max_delta_amount").isMissingNode()) {
                    double maxDelta = policy.path("max_delta_amount").asDouble();
                    if (toDouble(exReq.get("requestedDeltaAmount"), 0.0) > maxDelta) {
                        eligible = false;
                        reasons.add("DELTA_CAP_EXCEEDED");
                    }
                }
                for (JsonNode reqEv : policy.path("required_evidence_types")) {
                    if (!attachedEvidence.contains(reqEv.asText())) {
                        eligible = false;
                        reasons.add("MISSING_REQUIRED_EVIDENCE:" + reqEv.asText());
                    }
                }
            } else {
                reasons.add("UNDECLARED_EXCEPTION_POLICY:" + reasonCode);
            }
            trace.add(traceItem("EXCEPTION_POLICY_" + reasonCode, "warranty_policy.exception_policies",
                    eligible, eligible ? "ELIGIBLE:" + policyTier : "DENIED", "eligible=" + eligible));
            if (eligible) {
                overrideDelta = round2(toDouble(exReq.get("requestedDeltaAmount"), 0.0));
                approvalTier = ("FOUR_EYES_P10".equals(policyTier) || overrideDelta > firstLineCap)
                        ? "FOUR_EYES_P10" : "FIRST_LINE_P1";
            } else {
                requiresHumanReview = true;
                reasons.add("EXCEPTION_DENIED_HUMAN_REVIEW_REQUIRED");
            }
        }

        // 7. GPS Telemetry bypasses OCR confidence gate
        boolean isGpsSource = "GPS_TELEMETRY".equalsIgnoreCase(meterSource);
        double minOcr = thresholds.path("min_ocr_confidence").asDouble(0.92);
        if (isGpsSource) {
            trace.add(traceItem("WARRANTY_GPS_TELEMETRY_HOURS", "telematics_snapshots.engine_hours",
                    true, "GPS_TELEMETRY_VERIFIED", "GPS hours=" + hoursLogged + "h bypassed OCR gate"));
        } else if (ocrConfidence != null && ocrConfidence < minOcr) {
            requiresHumanReview = true;
            reasons.add("OCR_CONFIDENCE_BELOW_THRESHOLD");
        }

        if (!pmPassed) {
            requiresHumanReview = true;
            reasons.add("MAINTENANCE_LOG_MISSING_ABOVE_500H");
        }
        if (!subWindowPassed) {
            requiresHumanReview = true;
            reasons.add("SUBMISSION_WINDOW_EXCEEDED");
        }
        if (comebackTriggered) {
            requiresHumanReview = true;
            reasons.add("COMEBACK_TRIGGERED:" + cbAction);
        }

        double totalApprovedAmount = round2(baseApprovedAmount + overrideDelta);
        double autoApproveMax = thresholds.path("auto_approve_max_amount").asDouble(1500.0);

        String verdict;
        if (!dualClockPassed) {
            verdict = "AUTO_REJECTED";
            reasons.add("DUAL_CLOCK_EXPIRED");
        } else if (comebackTriggered && "REJECT_ALL".equals(cbAction)) {
            verdict = "AUTO_REJECTED";
        } else if (allPassThrough) {
            verdict = "OEM_PASS_THROUGH";
            reasons.add("ALL_LINES_ROUTED_TO_COMPONENT_OEM");
        } else if (allRejected) {
            verdict = "AUTO_REJECTED";
            reasons.add("ALL_LINES_EXCLUDED_OR_REJECTED");
        } else if ("FOUR_EYES_P10".equals(approvalTier)) {
            verdict = "PENDING_SECOND_APPROVAL";
        } else if (requiresHumanReview || "FIRST_LINE_P1".equals(approvalTier) || totalApprovedAmount > autoApproveMax) {
            verdict = "PENDING_HUMAN_REVIEW";
            if ("AUTO".equals(approvalTier)) approvalTier = "FIRST_LINE_P1";
        } else {
            verdict = "AUTO_APPROVED";
        }

        // Persist append-only rule evaluation log
        RuleEvaluationLogEntity log = new RuleEvaluationLogEntity();
        log.setEvalId("EVAL-W-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        log.setTenantId(ctx.tenantId());
        log.setDomainType("WARRANTY");
        log.setAggregateRef(claimNo);
        log.setAgreementNo(agreementNo);
        log.setSchemaVersion(version.getSchemaVersion());
        log.setVerdict(verdict);
        log.setApprovalTierRequired(approvalTier);
        log.setBaseApprovedCad(BigDecimal.valueOf(baseApprovedAmount));
        log.setOverrideDeltaCad(BigDecimal.valueOf(overrideDelta));
        log.setTotalApprovedCad(BigDecimal.valueOf(totalApprovedAmount));
        log.setTraceJson(toJson(trace));
        log.setEvaluatedBy(ctx.personaId());
        log.setCreatedAt(Instant.now());
        evalLogRepo.save(log);

        boolean persistedToClaim = false;
        int persistedLineCount = 0;
        String persistedClaimStatus = null;
        Integer previousVersion = null;
        if (persistToClaim) {
            persistedClaimStatus = switch (verdict) {
                case "AUTO_APPROVED" -> "APPROVED";
                case "AUTO_REJECTED" -> "REJECTED";
                case "OEM_PASS_THROUGH" -> "UPSTREAM_SUBMITTED";
                case "PENDING_SECOND_APPROVAL" -> "PENDING_SECOND_APPROVAL";
                default -> "PENDING_REVIEW";
            };
            Object expectedRaw = input.get("expectedVersion");
            if (expectedRaw == null) {
                throw new ApiException(HttpStatus.PRECONDITION_REQUIRED, "EXPECTED_VERSION_REQUIRED",
                        "expectedVersion is required when persistToClaim=true (optimistic concurrency).");
            }
            int expectedVersion;
            try {
                expectedVersion = Integer.parseInt(String.valueOf(expectedRaw));
            } catch (Exception ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EXPECTED_VERSION",
                        "expectedVersion must be an integer: " + expectedRaw);
            }
            String currentStatus = persistedCurrentStatus;
            int currentVersion = persistedCurrentVersion;
            previousVersion = currentVersion;
            if ("COMPLIANCE_HOLD".equalsIgnoreCase(currentStatus) && !"p10".equalsIgnoreCase(ctx.personaId())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "COMPLIANCE_HOLD_LOCKED",
                        "Claim " + claimNo + " is under COMPLIANCE_HOLD; only P10 Director can apply rule writeback.");
            }
            if (currentVersion != expectedVersion) {
                throw new ApiException(HttpStatus.PRECONDITION_FAILED, "STALE_ROW_VERSION_CONFLICT",
                        "Stale row_version: expected " + currentVersion + ", got " + expectedVersion + " (HTTP 412).");
            }
            Instant now = Instant.now();
            int updated = jdbcTemplate.update(
                    "UPDATE warranty_claims SET status = ?, approved_amount_cad = ?, row_version = row_version + 1, updated_at = ? WHERE tenant_id = ? AND claim_no = ? AND row_version = ?",
                    persistedClaimStatus, BigDecimal.valueOf(totalApprovedAmount), java.sql.Timestamp.from(now),
                    ctx.tenantId(), claimNo, expectedVersion);
            if (updated == 0) {
                throw new ApiException(HttpStatus.PRECONDITION_FAILED, "STALE_ROW_VERSION_CONFLICT",
                        "Concurrent modification detected on claim " + claimNo + " (HTTP 412).");
            }
            for (Map<String, Object> lr : lineResults) {
                String lc = String.valueOf(lr.get("lineCode"));
                int lineUpdated = jdbcTemplate.update(
                        "UPDATE claim_line_items SET status = ?, approved_qty = ?, approved_amount_cad = ?, reason_code = ?, pass_through_oem = ?, rma_required = ? WHERE tenant_id = ? AND claim_no = ? AND line_code = ?",
                        String.valueOf(lr.get("status")),
                        BigDecimal.valueOf(toDouble(lr.get("approvedQty"), 0.0)),
                        BigDecimal.valueOf(toDouble(lr.get("approvedAmount"), 0.0)),
                        String.valueOf(lr.get("reasonCode")),
                        lr.get("passThroughOem") == null ? null : String.valueOf(lr.get("passThroughOem")),
                        Boolean.TRUE.equals(lr.get("rmaRequired")),
                        ctx.tenantId(), claimNo, lc);
                persistedLineCount += lineUpdated;
            }
            persistedToClaim = true;
            jdbcTemplate.update(
                    "INSERT INTO cust_request_statuses (cust_request_status_id, tenant_id, claim_id, claim_line_id, status_id, status_date, change_by_user_login_id, reason_code, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                    "CRS-EVAL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(),
                    ctx.tenantId(), claimNo, null, persistedClaimStatus, java.sql.Timestamp.from(now),
                    ctx.personaId(), "RULE_ENGINE_" + verdict, "Deterministic warranty rule engine evaluation " + log.getEvalId(), java.sql.Timestamp.from(now));
        }

        boolean stripPricing = ctx.isNoPricingPersona();
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("evalId", log.getEvalId());
        result.put("persistRequested", persistToClaim);
        result.put("persistedToClaim", persistedToClaim);
        if (persistedToClaim) result.put("persistedLineCount", persistedLineCount);
        if (previousVersion != null) result.put("previousVersion", previousVersion);
        if (persistedToClaim && previousVersion != null) result.put("newVersion", previousVersion + 1);
        if (persistedClaimStatus != null) result.put("persistedClaimStatus", persistedClaimStatus);
        result.put("claimNumber", claimNo);
        result.put("agreementNo", agreementNo);
        result.put("verdict", verdict);
        result.put("approvalTierRequired", approvalTier);
        result.put("dualClockPassed", dualClockPassed);
        result.put("effectiveSubmissionWindowDays", subWindowDays);
        if (activeForceMajeureCode != null) {
            result.put("forceMajeureCode", activeForceMajeureCode);
        }
        result.put("pricingRedacted", stripPricing);
        if (!stripPricing) {
            result.put("baseApprovedAmount", baseApprovedAmount);
            result.put("overrideDeltaAmount", overrideDelta);
            result.put("totalApprovedAmount", totalApprovedAmount);
            result.put("lines", lineResults);
        } else {
            result.put("lines", lineResults.stream().map(this::redactLinePricing).toList());
        }
        result.put("reasons", reasons);
        result.put("trace", trace);
        return result;
    }

    private Map<String, Object> redactLinePricing(Map<String, Object> line) {
        Map<String, Object> copy = new LinkedHashMap<>(line);
        copy.remove("claimedAmount");
        copy.remove("approvedAmount");
        return copy;
    }

    private JsonNode findPassThroughOem(JsonNode arr, String componentGroup) {
        if (componentGroup == null || !arr.isArray()) return null;
        for (JsonNode n : arr) {
            if (componentGroup.equalsIgnoreCase(n.path("component_group").asText())) return n;
        }
        return null;
    }

    private JsonNode findExceptionPolicy(JsonNode arr, String reasonCode) {
        if (reasonCode == null || !arr.isArray()) return null;
        for (JsonNode n : arr) {
            if (reasonCode.equalsIgnoreCase(n.path("reason_code").asText())) return n;
        }
        return null;
    }

    private Map<String, Object> lineResult(
            String lineCode, String lineType, String status,
            double claimedAmount, double approvedAmount, double approvedQty,
            String reasonCode, String passThroughOem, boolean rmaRequired
    ) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("lineCode", lineCode);
        m.put("lineType", lineType);
        m.put("status", status);
        m.put("claimedAmount", claimedAmount);
        m.put("approvedAmount", approvedAmount);
        m.put("approvedQty", approvedQty);
        m.put("reasonCode", reasonCode);
        m.put("passThroughOem", passThroughOem);
        m.put("rmaRequired", rmaRequired);
        return m;
    }

    private Map<String, Object> traceItem(String ruleId, String clauseRef, boolean passed, String verdict, String detail) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("ruleId", ruleId);
        m.put("clauseRef", clauseRef);
        m.put("passed", passed);
        m.put("verdict", verdict);
        m.put("detail", detail);
        return m;
    }

    private JsonNode parseJson(String raw) {
        try {
            return objectMapper.readTree(raw);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "RULE_JSON_INVALID", e.getMessage());
        }
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "[]";
        }
    }

    private List<String> toStringList(Object val) {
        if (val instanceof List<?> list) {
            return list.stream().map(String::valueOf).toList();
        }
        return List.of();
    }

    private double toDouble(Object val, double fallback) {
        if (val == null) return fallback;
        if (val instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(String.valueOf(val)); } catch (Exception e) { return fallback; }
    }

    private int toInt(Object val, int fallback) {
        if (val == null) return fallback;
        if (val instanceof Number n) return n.intValue();
        try { return Integer.parseInt(String.valueOf(val)); } catch (Exception e) { return fallback; }
    }

    private double round2(double v) {
        return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP).doubleValue();
    }
}
