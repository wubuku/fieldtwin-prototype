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
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Authoritative server-side zero-LLM Deterministic Rebate & Seasonal Quota Engine.
 * Mirrors src/domain/rule-engine/rebateEngine.ts and persists evaluations to rule_evaluation_logs.
 */
@Service
public class RebateRuleEngineService {

    private final AgreementVersionRepository versionRepo;
    private final RuleEvaluationLogRepository evalLogRepo;
    private final ObjectMapper objectMapper;
    private final JdbcTemplate jdbcTemplate;

    public RebateRuleEngineService(
            AgreementVersionRepository versionRepo,
            RuleEvaluationLogRepository evalLogRepo,
            ObjectMapper objectMapper,
            JdbcTemplate jdbcTemplate
    ) {
        this.versionRepo = versionRepo;
        this.evalLogRepo = evalLogRepo;
        this.objectMapper = objectMapper;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> evaluate(Map<String, Object> input) {
        RequestContext.ContextData ctx = RequestContext.current();
        String agreementNo = String.valueOf(input.getOrDefault("agreementNo", "AGR-CA-2026-DLR001"));
        AgreementVersionEntity version = versionRepo
                .findFirstByTenantIdAndAgreementNoAndStatusOrderByVersionNoDesc(ctx.tenantId(), agreementNo, "ACTIVE")
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGREEMENT_RULE_NOT_FOUND", "Active agreement rule not found: " + agreementNo));

        JsonNode rule = parseJson(version.getRuleJson());
        JsonNode tierPrograms = rule.path("discount_policy").path("tier_programs");
        JsonNode quota = rule.path("exclusivity_quota");

        List<Map<String, Object>> reqPrograms = input.get("programs") instanceof List<?> list
                ? (List<Map<String, Object>>) list : List.of();
        List<Map<String, Object>> evaluatedPrograms = new ArrayList<>();
        List<Map<String, Object>> trace = new ArrayList<>();
        double combinedBenefit = 0.0;

        boolean persistToQuota = Boolean.TRUE.equals(input.get("persistToQuota"))
                || "true".equalsIgnoreCase(String.valueOf(input.get("persistToQuota")));
        if (persistToQuota) {
            RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        }
        for (Map<String, Object> rp : reqPrograms) {
            String programCode = String.valueOf(rp.get("programCode"));
            JsonNode programNode = findProgram(tierPrograms, programCode);
            if (programNode == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNKNOWN_TIER_PROGRAM", "Unknown tier program: " + programCode);
            }
            double amount = Math.max(0.0, toDouble(rp.get("qualifyingAmount"), 0.0));
            Integer units = rp.get("qualifyingUnits") == null ? null : toInt(rp.get("qualifyingUnits"), 0);
            String contractMethod = programNode.path("tier_calc_method").asText("CLIFF_RETROACTIVE");
            // Never allow client calcMethodOverride when persisting authoritative quota mutations
            String method = (!persistToQuota && rp.get("calcMethodOverride") != null)
                    ? String.valueOf(rp.get("calcMethodOverride"))
                    : contractMethod;

            List<JsonNode> sortedTiers = new ArrayList<>();
            programNode.path("tiers").forEach(sortedTiers::add);
            sortedTiers.sort(Comparator.comparingDouble(t -> t.path("min_amount").asDouble(0.0)));

            JsonNode activeTier = sortedTiers.get(0);
            int activeIdx = 0;
            for (int i = 0; i < sortedTiers.size(); i++) {
                JsonNode t = sortedTiers.get(i);
                boolean meetsAmt = amount >= t.path("min_amount").asDouble(0.0);
                boolean meetsUnits = t.path("min_units").isNull() || t.path("min_units").isMissingNode()
                        || units == null || units >= t.path("min_units").asInt();
                if (meetsAmt && meetsUnits) {
                    activeTier = t;
                    activeIdx = i;
                }
            }
            JsonNode nextTier = (activeIdx + 1 < sortedTiers.size()) ? sortedTiers.get(activeIdx + 1) : null;
            double incBenefit = computeIncremental(sortedTiers, amount, activeIdx);
            double cliffBenefit = round2(amount * (activeTier.path("discount_rate_pct").asDouble(0.0) / 100.0));
            double applied = "CLIFF_RETROACTIVE".equalsIgnoreCase(method) ? cliffBenefit : incBenefit;
            double nextAmtDelta = nextTier == null ? 0.0 : round2(Math.max(0.0, nextTier.path("min_amount").asDouble(0.0) - amount));
            int nextUnitsDelta = (nextTier != null && !nextTier.path("min_units").isNull() && !nextTier.path("min_units").isMissingNode() && units != null)
                    ? Math.max(0, nextTier.path("min_units").asInt() - units) : 0;

            combinedBenefit = round2(combinedBenefit + applied);

            Map<String, Object> progRes = new LinkedHashMap<>();
            progRes.put("programCode", programCode);
            progRes.put("discountMode", programNode.path("discount_mode").asText());
            progRes.put("effectiveCalcMethod", method);
            progRes.put("activeTierCode", activeTier.path("tier_code").asText());
            progRes.put("activeTierRatePct", activeTier.path("discount_rate_pct").asDouble());
            progRes.put("nextTierCode", nextTier == null ? null : nextTier.path("tier_code").asText());
            progRes.put("nextTierUnitsDelta", nextUnitsDelta);
            if (!ctx.isNoPricingPersona()) {
                progRes.put("qualifyingAmount", round2(amount));
                progRes.put("nextTierAmountDelta", nextAmtDelta);
                progRes.put("incrementalBenefit", incBenefit);
                progRes.put("cliffRetroactiveBenefit", cliffBenefit);
                progRes.put("appliedBenefit", applied);
            }
            evaluatedPrograms.add(progRes);

            Map<String, Object> tr = new LinkedHashMap<>();
            tr.put("ruleId", "TIER_RESOLUTION_" + programCode);
            tr.put("verdict", activeTier.path("tier_code").asText());
            tr.put("detail", programCode + " -> " + activeTier.path("tier_code").asText() + " (" + method + ")");
            trace.add(tr);
        }

        // Seasonal quota evaluation (Spring Breakup vs Linear)
        Map<String, Object> seasonalResult = null;
        if (input.get("seasonalQuota") instanceof Map<?, ?> sq) {
            int throughQuarter = toInt(sq.get("throughQuarter"), 2);
            List<Double> actuals = toDoubleList(sq.get("quarterlyActuals"));
            List<Double> weights = sq.get("weightOverridePct") != null
                    ? toDoubleList(sq.get("weightOverridePct"))
                    : readDoubleArray(quota.path("quarterly_weight_pct"));
            double annualMin = quota.path("annual_minimum_amount").asDouble(1800000.0);
            double warningRatio = quota.path("at_risk_warning_ratio").asDouble(0.8);

            double cumActual = 0.0;
            double cumTarget = 0.0;
            for (int i = 0; i < Math.min(throughQuarter, 4); i++) {
                double w = i < weights.size() ? weights.get(i) : 25.0;
                double a = i < actuals.size() ? actuals.get(i) : 0.0;
                cumTarget = round2(cumTarget + round2((annualMin * w) / 100.0));
                cumActual = round2(cumActual + Math.max(0.0, a));
            }
            double ratio = cumTarget > 0 ? BigDecimal.valueOf(cumActual / cumTarget).setScale(4, RoundingMode.HALF_UP).doubleValue() : 1.0;
            String sqVerdict = cumActual >= cumTarget ? "ON_TRACK" : (ratio < warningRatio ? "AT_RISK" : "WATCH");

            seasonalResult = new LinkedHashMap<>();
            seasonalResult.put("throughQuarter", throughQuarter);
            seasonalResult.put("attainmentRatio", ratio);
            seasonalResult.put("verdict", sqVerdict);
            if (!ctx.isNoPricingPersona()) {
                seasonalResult.put("cumulativeActual", cumActual);
                seasonalResult.put("cumulativeExpectedTarget", cumTarget);
            }
        }

        RuleEvaluationLogEntity log = new RuleEvaluationLogEntity();
        log.setEvalId("EVAL-R-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        log.setTenantId(ctx.tenantId());
        log.setDomainType("REBATE");
        log.setAggregateRef(agreementNo);
        log.setAgreementNo(agreementNo);
        log.setSchemaVersion(version.getSchemaVersion());
        log.setVerdict("EVALUATED");
        log.setApprovalTierRequired("AUTO");
        log.setBaseApprovedCad(BigDecimal.valueOf(combinedBenefit));
        log.setOverrideDeltaCad(BigDecimal.ZERO);
        log.setTotalApprovedCad(BigDecimal.valueOf(combinedBenefit));
        log.setTraceJson(toJson(trace));
        log.setEvaluatedBy(ctx.personaId());
        log.setCreatedAt(Instant.now());
        evalLogRepo.save(log);

        boolean persistedToQuota = false;
        boolean duplicateRequest = false;
        if (persistToQuota) {
            if (ctx.isNoPricingPersona()) {
                throw new ApiException(HttpStatus.FORBIDDEN, "RBAC_PERSONA_DENIED",
                        "Rule writeback to annual_quotas is not permitted for persona: " + ctx.personaId());
            }
            String rawIdemKey = input.get("idempotencyKey") == null ? null : String.valueOf(input.get("idempotencyKey")).trim();
            String fullIdemKey = rawIdemKey == null || rawIdemKey.isBlank()
                    ? null : ctx.tenantId() + ":" + rawIdemKey;
            if (fullIdemKey != null) {
                Integer seen = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM idempotency_keys WHERE idempotency_key = ?", Integer.class, fullIdemKey);
                duplicateRequest = seen != null && seen > 0;
            }
            if (!duplicateRequest) {
                double totalQualifying = 0.0;
                int totalUnits = 0;
                for (Map<String, Object> rp : reqPrograms) {
                    totalQualifying += Math.max(0.0, toDouble(rp.get("qualifyingAmount"), 0.0));
                    if (rp.get("qualifyingUnits") != null) {
                        totalUnits += Math.max(0, toInt(rp.get("qualifyingUnits"), 0));
                    }
                }
                List<Map<String, Object>> activeQuotas = jdbcTemplate.queryForList(
                        "SELECT quota_id FROM annual_quotas WHERE tenant_id = ? AND status_id = 'ACTIVE' ORDER BY period_start DESC LIMIT 1",
                        ctx.tenantId());
                if (!activeQuotas.isEmpty()) {
                    String quotaId = String.valueOf(activeQuotas.get(0).get("quota_id"));
                    int updated = jdbcTemplate.update(
                            "UPDATE annual_quotas SET ytd_qualifying_amount = ytd_qualifying_amount + ?, ytd_qualifying_units = ytd_qualifying_units + ? WHERE tenant_id = ? AND quota_id = ? AND status_id = 'ACTIVE'",
                            BigDecimal.valueOf(round2(totalQualifying)), totalUnits, ctx.tenantId(), quotaId);
                    persistedToQuota = updated > 0;
                    if (persistedToQuota && fullIdemKey != null) {
                        jdbcTemplate.update(
                                "INSERT INTO idempotency_keys (idempotency_key, tenant_id, http_method, request_path, response_status, response_body, created_at) VALUES (?,?,?,?,?,?,?)",
                                fullIdemKey, ctx.tenantId(), "POST", "/api/v1/rule-engine/rebates/evaluate", 200,
                                "{\"persistedToQuota\":true}", java.sql.Timestamp.from(Instant.now()));
                    }
                }
            }
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("evalId", log.getEvalId());
        result.put("agreementNo", agreementNo);
        result.put("currency", version.getCurrency());
        result.put("verdict", "EVALUATED");
        result.put("persistRequested", persistToQuota);
        result.put("persistedToQuota", persistedToQuota);
        result.put("duplicateIdempotencyKey", duplicateRequest);
        result.put("pricingRedacted", ctx.isNoPricingPersona());
        result.put("programs", evaluatedPrograms);
        if (!ctx.isNoPricingPersona()) {
            result.put("combinedBenefit", combinedBenefit);
        }
        if (seasonalResult != null) {
            result.put("seasonalQuota", seasonalResult);
        }
        result.put("trace", trace);
        return result;
    }

    private double computeIncremental(List<JsonNode> sortedTiers, double amount, int activeIdx) {
        double total = 0.0;
        for (int i = 0; i <= activeIdx; i++) {
            JsonNode t = sortedTiers.get(i);
            double minAmt = t.path("min_amount").asDouble(0.0);
            if (amount <= minAmt) continue;
            double upper;
            if (i == activeIdx) {
                upper = amount;
            } else if (t.path("max_amount").isNull() || t.path("max_amount").isMissingNode()) {
                upper = Math.min(amount, sortedTiers.get(i + 1).path("min_amount").asDouble(amount));
            } else {
                upper = Math.min(amount, t.path("max_amount").asDouble(amount));
            }
            double slice = Math.max(0.0, upper - minAmt);
            total += slice * (t.path("discount_rate_pct").asDouble(0.0) / 100.0);
        }
        return round2(total);
    }

    private JsonNode findProgram(JsonNode arr, String code) {
        if (code == null || !arr.isArray()) return null;
        for (JsonNode n : arr) {
            if (code.equalsIgnoreCase(n.path("program_code").asText())) return n;
        }
        return null;
    }

    private JsonNode parseJson(String raw) {
        try {
            return objectMapper.readTree(raw);
        } catch (Exception e) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "RULE_JSON_INVALID", e.getMessage());
        }
    }

    private String toJson(Object obj) {
        try { return objectMapper.writeValueAsString(obj); } catch (Exception e) { return "[]"; }
    }

    private List<Double> readDoubleArray(JsonNode arr) {
        List<Double> res = new ArrayList<>();
        if (arr.isArray()) arr.forEach(n -> res.add(n.asDouble()));
        return res;
    }

    private List<Double> toDoubleList(Object val) {
        List<Double> res = new ArrayList<>();
        if (val instanceof List<?> list) {
            for (Object o : list) res.add(toDouble(o, 0.0));
        }
        return res;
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
