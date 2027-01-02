package com.fieldtwin.web.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.AgreementVersionEntity;
import com.fieldtwin.domain.entity.RebateLedgerEntryEntity;
import com.fieldtwin.repository.AgreementVersionRepository;
import com.fieldtwin.repository.RebateLedgerRepository;
import com.fieldtwin.service.ChannelComplianceGuardService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/rebates")
public class RebatesController {

    private static final Logger log = LoggerFactory.getLogger(RebatesController.class);
    private static final BigDecimal ANNUAL_QUOTA_CAD = new BigDecimal("1800000.00");

    private final RebateLedgerRepository rebateRepository;
    private final AgreementVersionRepository agreementVersionRepository;
    private final ObjectMapper objectMapper;
    private final ChannelComplianceGuardService complianceGuard;
    private final JdbcTemplate jdbcTemplate;

    public RebatesController(
            RebateLedgerRepository rebateRepository,
            AgreementVersionRepository agreementVersionRepository,
            ObjectMapper objectMapper,
            ChannelComplianceGuardService complianceGuard,
            JdbcTemplate jdbcTemplate
    ) {
        this.rebateRepository = rebateRepository;
        this.agreementVersionRepository = agreementVersionRepository;
        this.objectMapper = objectMapper;
        this.complianceGuard = complianceGuard;
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/summary")
    public Map<String, Object> summary() {
        RequestContext.ContextData ctx = RequestContext.current();
        String effectiveTenant = ctx.tenantId();
        List<RebateLedgerEntryEntity> entries = rebateRepository.findByTenantIdOrderByPostingDateAsc(effectiveTenant);

        boolean stripPricing = ctx.isNoPricingPersona();
        BigDecimal wholegoodsTotal = BigDecimal.ZERO;
        BigDecimal partsTotal = BigDecimal.ZERO;
        BigDecimal carveoutTotal = BigDecimal.ZERO;

        for (RebateLedgerEntryEntity e : entries) {
            if (e.isHouseAccountCarveout()) {
                carveoutTotal = carveoutTotal.add(e.getAmountCad());
                continue;
            }
            if ("PARTS_FY26".equalsIgnoreCase(e.getTrack())) {
                partsTotal = partsTotal.add(e.getAmountCad());
            } else {
                wholegoodsTotal = wholegoodsTotal.add(e.getAmountCad());
            }
        }

        BigDecimal qualifiedVolume = wholegoodsTotal.add(partsTotal);
        BigDecimal annualQuota = ANNUAL_QUOTA_CAD;
        String ruleEngineTierCode = null;
        String ruleVersionRef = null;
        String tierCode = "T1_BASE_2PCT";
        BigDecimal rebateRate = new BigDecimal("0.02");

        // Resolve authoritative tier thresholds & annual minimum quota from agreement_versions.rule_json
        AgreementVersionEntity activeRule = agreementVersionRepository
                .findByTenantIdOrderByVersionNoDesc(effectiveTenant).stream()
                .filter(v -> "ACTIVE".equalsIgnoreCase(v.getStatus()))
                .findFirst()
                .orElse(null);
        boolean resolvedFromRuleJson = false;
        if (activeRule != null && activeRule.getRuleJson() != null) {
            try {
                JsonNode ruleNode = objectMapper.readTree(activeRule.getRuleJson());
                ruleVersionRef = activeRule.getAgreementNo() + "#v" + activeRule.getVersionNo();
                double ruleAnnualMin = ruleNode.path("exclusivity_quota").path("annual_minimum_amount").asDouble(0.0);
                if (ruleAnnualMin > 0.0) {
                    annualQuota = BigDecimal.valueOf(ruleAnnualMin).setScale(2, RoundingMode.HALF_UP);
                }
                JsonNode tierPrograms = ruleNode.path("discount_policy").path("tier_programs");
                if (tierPrograms.isArray() && !tierPrograms.isEmpty()) {
                    JsonNode primaryProgram = tierPrograms.get(0);
                    List<JsonNode> sortedTiers = new ArrayList<>();
                    primaryProgram.path("tiers").forEach(sortedTiers::add);
                    sortedTiers.sort(Comparator.comparingDouble(t -> t.path("min_amount").asDouble(0.0)));
                    JsonNode matched = null;
                    for (JsonNode t : sortedTiers) {
                        if (qualifiedVolume.doubleValue() >= t.path("min_amount").asDouble(0.0)) {
                            matched = t;
                        }
                    }
                    if (matched != null) {
                        ruleEngineTierCode = matched.path("tier_code").asText();
                        double pct = matched.path("discount_rate_pct").asDouble(2.0);
                        rebateRate = BigDecimal.valueOf(pct).divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP);
                        if (pct >= 6.0) {
                            tierCode = "T3_PLATINUM_6PCT";
                        } else if (pct >= 4.0) {
                            tierCode = "T2_GOLD_4PCT";
                        } else {
                            tierCode = "T1_BASE_2PCT";
                        }
                        resolvedFromRuleJson = true;
                    }
                }
            } catch (Exception ex) {
                log.warn("Failed to parse agreement_versions.rule_json for tenant {}: {}", effectiveTenant, ex.getMessage());
            }
        }
        if (!resolvedFromRuleJson) {
            if (qualifiedVolume.compareTo(new BigDecimal("1500000")) >= 0) {
                tierCode = "T3_PLATINUM_6PCT";
                rebateRate = new BigDecimal("0.06");
            } else if (qualifiedVolume.compareTo(new BigDecimal("800000")) >= 0) {
                tierCode = "T2_GOLD_4PCT";
                rebateRate = new BigDecimal("0.04");
            }
        }

        try {
            var quotaRows = jdbcTemplate.queryForList(
                    "SELECT minimum_target_amount FROM annual_quotas WHERE tenant_id = ? ORDER BY period_start DESC",
                    ctx.tenantId());
            if (!quotaRows.isEmpty() && quotaRows.get(0).get("minimum_target_amount") != null) {
                annualQuota = new BigDecimal(String.valueOf(quotaRows.get(0).get("minimum_target_amount")));
            }
        } catch (Exception ex) {
            log.warn("Failed to load annual_quotas target for tenant {}: {}", ctx.tenantId(), ex.getMessage());
        }
        BigDecimal accruedRebate = qualifiedVolume.multiply(rebateRate).setScale(2, RoundingMode.HALF_UP);
        BigDecimal quotaProgressPct = annualQuota.compareTo(BigDecimal.ZERO) > 0
                ? qualifiedVolume.multiply(new BigDecimal("100"))
                    .divide(annualQuota, 1, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        String resolvedDealerCode = entries.isEmpty() ? "DLR-001" : entries.get(0).getDealerCode();
        try {
            var dealerRows = jdbcTemplate.queryForList(
                    "SELECT channel_party_id FROM annual_quotas WHERE tenant_id = ? ORDER BY period_start DESC LIMIT 1",
                    effectiveTenant);
            if (!dealerRows.isEmpty() && dealerRows.get(0).get("channel_party_id") != null) {
                resolvedDealerCode = String.valueOf(dealerRows.get(0).get("channel_party_id"));
            }
        } catch (Exception ex) {
            log.warn("Failed to resolve dealerCode from annual_quotas for tenant {}: {}", effectiveTenant, ex.getMessage());
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("tenantId", ctx.tenantId());
        result.put("personaId", ctx.personaId());
        result.put("dealerCode", resolvedDealerCode);
        result.put("agreementNo", activeRule != null && activeRule.getAgreementNo() != null
                ? activeRule.getAgreementNo() : "AGR-CA-2026-DLR001");
        result.put("pricingRedacted", stripPricing);
        result.put("activeTier", tierCode);
        if (ruleEngineTierCode != null) {
            result.put("ruleEngineTierCode", ruleEngineTierCode);
            result.put("ruleVersionRef", ruleVersionRef);
        }
        result.put("quotaProgressPct", quotaProgressPct);
        if (!stripPricing) {
            result.put("rebateRatePct", rebateRate.multiply(new BigDecimal("100")).stripTrailingZeros());
            result.put("annualQuotaCad", annualQuota);
            result.put("wholegoodsNetCad", wholegoodsTotal);
            result.put("partsNetCad", partsTotal);
            result.put("carveoutAdjustmentCad", carveoutTotal);
            result.put("qualifiedVolumeCad", qualifiedVolume);
            result.put("accruedRebateCad", accruedRebate);
        }
        result.put("complianceHolds", complianceGuard.getComplianceHoldStatus(effectiveTenant, null));
        result.put("ledger", entries.stream().map(e -> toLedgerDto(e, stripPricing)).toList());
        return result;
    }

    public record CreateLedgerRequest(
            @NotBlank String invoiceNo,
            @NotBlank String track,
            @NotBlank String descriptionZh,
            String descriptionEn,
            @NotNull BigDecimal amountCad,
            boolean houseAccountCarveout
    ) {}

    @PostMapping("/ledger")
    @Transactional
    public ResponseEntity<Map<String, Object>> addLedgerEntry(@Valid @RequestBody CreateLedgerRequest req) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        String trimmedInvoiceNo = req.invoiceNo().trim();
        if (rebateRepository.existsById(trimmedInvoiceNo)) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_INVOICE_NO",
                    "Rebate ledger entry already exists for invoiceNo=" + trimmedInvoiceNo);
        }
        String resolvedDealerCode = "DLR-001";
        try {
            var qRows = jdbcTemplate.queryForList(
                    "SELECT channel_party_id FROM annual_quotas WHERE tenant_id = ? ORDER BY period_start DESC LIMIT 1",
                    ctx.tenantId());
            if (!qRows.isEmpty() && qRows.get(0).get("channel_party_id") != null) {
                resolvedDealerCode = String.valueOf(qRows.get(0).get("channel_party_id"));
            }
        } catch (Exception ex) {
            log.warn("Failed to resolve dealer code from annual_quotas for tenant {}: {}", ctx.tenantId(), ex.getMessage());
        }
        RebateLedgerEntryEntity entry = new RebateLedgerEntryEntity();
        entry.setInvoiceNo(trimmedInvoiceNo);
        entry.setTenantId(ctx.tenantId());
        entry.setDealerCode(resolvedDealerCode);
        entry.setTrack(req.track().trim().toUpperCase());
        entry.setDescriptionZh(req.descriptionZh().trim());
        entry.setDescriptionEn((req.descriptionEn() == null || req.descriptionEn().isBlank())
                ? req.descriptionZh().trim() : req.descriptionEn().trim());
        entry.setAmountCad(req.amountCad());
        entry.setHouseAccountCarveout(req.houseAccountCarveout());
        entry.setPostingDate(LocalDate.now());
        RebateLedgerEntryEntity saved = rebateRepository.save(entry);
        boolean partsTrack = "PARTS_FY26".equalsIgnoreCase(saved.getTrack());
        boolean carveout = saved.isHouseAccountCarveout();
        BigDecimal qualifyingDelta = carveout ? BigDecimal.ZERO : saved.getAmountCad();
        int unitDelta = (!partsTrack && !carveout) ? 1 : 0;
        int updated = jdbcTemplate.update(
                "UPDATE annual_quotas SET ytd_qualifying_amount = ytd_qualifying_amount + ?, ytd_qualifying_units = ytd_qualifying_units + ?, current_parts_stock_amount = current_parts_stock_amount + ? WHERE tenant_id = ?",
                qualifyingDelta, unitDelta, partsTrack && !carveout ? saved.getAmountCad() : BigDecimal.ZERO, ctx.tenantId());
        if (updated == 0) {
            String quotaId = "AQ-" + ctx.tenantId() + "-FY26";
            if (quotaId.length() > 64) quotaId = quotaId.substring(0, 64);
            jdbcTemplate.update("INSERT INTO annual_quotas (quota_id, tenant_id, agreement_id, channel_party_id, period_label, period_start, period_end, minimum_target_amount, minimum_target_units, minimum_parts_stock_amount, current_parts_stock_amount, ytd_qualifying_amount, ytd_qualifying_units, current_tier_term_id, status_id, cure_deadline) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    quotaId, ctx.tenantId(), "AGR-CA-2026-DLR001", resolvedDealerCode, "FY26",
                    LocalDate.of(2026, 1, 1), LocalDate.of(2026, 12, 31),
                    ANNUAL_QUOTA_CAD, 24, new BigDecimal("75000.00"),
                    partsTrack && !carveout ? saved.getAmountCad() : BigDecimal.ZERO, qualifyingDelta, unitDelta,
                    "T2_GOLD_4PCT", "ACTIVE", LocalDate.of(2026, 12, 31));
        }
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(toLedgerDto(saved, ctx.isNoPricingPersona()));
    }

    private Map<String, Object> toLedgerDto(RebateLedgerEntryEntity e, boolean stripPricing) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("invoiceNo", e.getInvoiceNo());
        dto.put("dealerCode", e.getDealerCode());
        dto.put("track", e.getTrack());
        dto.put("descriptionZh", e.getDescriptionZh());
        dto.put("descriptionEn", e.getDescriptionEn());
        dto.put("houseAccountCarveout", e.isHouseAccountCarveout());
        dto.put("postingDate", e.getPostingDate().toString());
        if (!stripPricing) {
            dto.put("amountCad", e.getAmountCad());
        }
        return dto;
    }
}
