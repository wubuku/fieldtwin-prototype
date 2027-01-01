package com.fieldtwin.web.controller;

import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.RebateLedgerEntryEntity;
import com.fieldtwin.repository.RebateLedgerRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/rebates")
public class RebatesController {

    private static final BigDecimal ANNUAL_QUOTA_CAD = new BigDecimal("1800000.00");

    private final RebateLedgerRepository rebateRepository;

    public RebatesController(RebateLedgerRepository rebateRepository) {
        this.rebateRepository = rebateRepository;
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
            }
            if ("PARTS_FY26".equalsIgnoreCase(e.getTrack())) {
                partsTotal = partsTotal.add(e.getAmountCad());
            } else {
                wholegoodsTotal = wholegoodsTotal.add(e.getAmountCad());
            }
        }

        BigDecimal qualifiedVolume = wholegoodsTotal.add(partsTotal);
        String tierCode;
        BigDecimal rebateRate;
        if (qualifiedVolume.compareTo(new BigDecimal("1500000")) >= 0) {
            tierCode = "T3_PLATINUM_6PCT";
            rebateRate = new BigDecimal("0.06");
        } else if (qualifiedVolume.compareTo(new BigDecimal("800000")) >= 0) {
            tierCode = "T2_GOLD_4PCT";
            rebateRate = new BigDecimal("0.04");
        } else {
            tierCode = "T1_BASE_2PCT";
            rebateRate = new BigDecimal("0.02");
        }

        BigDecimal accruedRebate = qualifiedVolume.multiply(rebateRate).setScale(2, RoundingMode.HALF_UP);
        BigDecimal quotaProgressPct = qualifiedVolume.multiply(new BigDecimal("100"))
                .divide(ANNUAL_QUOTA_CAD, 1, RoundingMode.HALF_UP);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("tenantId", ctx.tenantId());
        result.put("personaId", ctx.personaId());
        result.put("pricingRedacted", stripPricing);
        result.put("activeTier", tierCode);
        result.put("rebateRatePct", rebateRate.multiply(new BigDecimal("100")));
        result.put("quotaProgressPct", quotaProgressPct);
        if (!stripPricing) {
            result.put("annualQuotaCad", ANNUAL_QUOTA_CAD);
            result.put("wholegoodsNetCad", wholegoodsTotal);
            result.put("partsNetCad", partsTotal);
            result.put("carveoutAdjustmentCad", carveoutTotal);
            result.put("qualifiedVolumeCad", qualifiedVolume);
            result.put("accruedRebateCad", accruedRebate);
        }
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
        RequestContext.ContextData ctx = RequestContext.current();
        if (ctx.isNoPricingPersona()) {
            throw new com.fieldtwin.config.ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_REBATE_LEDGER_DENIED",
                    "Rebate ledger mutation is blocked for persona: " + ctx.personaId());
        }
        RebateLedgerEntryEntity entry = new RebateLedgerEntryEntity();
        entry.setInvoiceNo(req.invoiceNo().trim());
        entry.setTenantId(ctx.tenantId());
        entry.setDealerCode("DLR-001");
        entry.setTrack(req.track().trim().toUpperCase());
        entry.setDescriptionZh(req.descriptionZh().trim());
        entry.setDescriptionEn((req.descriptionEn() == null || req.descriptionEn().isBlank())
                ? req.descriptionZh().trim() : req.descriptionEn().trim());
        entry.setAmountCad(req.amountCad());
        entry.setHouseAccountCarveout(req.houseAccountCarveout());
        entry.setPostingDate(LocalDate.now());
        RebateLedgerEntryEntity saved = rebateRepository.save(entry);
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
