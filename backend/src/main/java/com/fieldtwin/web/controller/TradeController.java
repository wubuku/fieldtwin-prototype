package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.TradeStateEntity;
import com.fieldtwin.repository.TradeStateRepository;
import com.fieldtwin.service.CanonicalDualWriteService;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/trade")
public class TradeController {

    private final TradeStateRepository tradeRepository;
    private final CanonicalDualWriteService dualWriteService;

    public TradeController(TradeStateRepository tradeRepository, CanonicalDualWriteService dualWriteService) {
        this.tradeRepository = tradeRepository;
        this.dualWriteService = dualWriteService;
    }

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        RequestContext.ContextData ctx = RequestContext.current();
        TradeStateEntity state = getTradeStateOrDefault();

        // Double-blind isolation for downstream dealers (p3/p4/p5): hide upstream factory PO, FOB cost & FX margin
        if (ctx.isDealerScoped()) {
            Map<String, Object> isolated = new LinkedHashMap<>();
            isolated.put("doubleBlindIsolated", true);
            isolated.put("downstreamRfqNo", state.getDownstreamRfqNo());
            isolated.put("downstreamSoNo", state.getDownstreamSoNo());
            isolated.put("rfqConverted", state.isRfqConverted());
            isolated.put("customsStatus", state.getCustomsStatus());
            isolated.put("intakeCompleted", state.isIntakeCompleted());
            isolated.put("notice", "Upstream factory FOB cost, PO linkage, and distributor gross margin are double-blind masked.");
            return isolated;
        }

        return toFullDto(state, ctx.isNoPricingPersona());
    }

    @PostMapping("/rfq/convert")
    @Transactional
    public Map<String, Object> convertRfqToPoSo() {
        TradeStateEntity state = getTradeStateOrDefault();
        state.setRfqConverted(true);
        state.setUpdatedAt(Instant.now());
        TradeStateEntity saved = tradeRepository.save(state);
        dualWriteService.syncTradeState(saved.getTenantId(), saved);
        return toFullDto(saved, RequestContext.current().isNoPricingPersona());
    }

    public record MilestoneRequest(Integer step) {}

    @PostMapping("/orders/milestone")
    @Transactional
    public Map<String, Object> advanceMilestone(@RequestBody(required = false) MilestoneRequest req) {
        TradeStateEntity state = getTradeStateOrDefault();
        int nextStep = (req != null && req.step() != null)
                ? Math.max(1, Math.min(4, req.step()))
                : Math.min(4, state.getPaymentMilestoneStep() + 1);
        state.setPaymentMilestoneStep(nextStep);
        state.setUpdatedAt(Instant.now());
        TradeStateEntity saved = tradeRepository.save(state);
        dualWriteService.syncTradeState(saved.getTenantId(), saved);
        return toFullDto(saved, RequestContext.current().isNoPricingPersona());
    }

    @PostMapping("/shipments/clear-customs")
    @Transactional
    public Map<String, Object> clearCustoms() {
        TradeStateEntity state = getTradeStateOrDefault();
        state.setCustomsStatus("CUSTOMS_CLEARED");
        state.setUpdatedAt(Instant.now());
        TradeStateEntity saved = tradeRepository.save(state);
        dualWriteService.syncTradeState(saved.getTenantId(), saved);
        return toFullDto(saved, RequestContext.current().isNoPricingPersona());
    }

    public record IntakeRequest(Boolean customsCleared) {}

    @PostMapping("/shipments/intake")
    @Transactional
    public Map<String, Object> completeShipmentIntake(@RequestBody(required = false) IntakeRequest req) {
        TradeStateEntity state = getTradeStateOrDefault();
        if (req != null && Boolean.TRUE.equals(req.customsCleared())) {
            state.setCustomsStatus("CUSTOMS_CLEARED");
        }
        if ("CUSTOMS_HOLD".equalsIgnoreCase(state.getCustomsStatus())) {
            throw new ApiException(
                    HttpStatus.PRECONDITION_FAILED,
                    "CUSTOMS_HOLD_BLOCKED",
                    "HTTP 412 CUSTOMS_HOLD_BLOCKED: Ocean container " + state.getContainerNo()
                            + " is under CBSA customs hold; serial-number intake cannot proceed until cleared."
            );
        }
        state.setIntakeCompleted(true);
        state.setMintedSnRange("BF-LT20-2026-9001..9010");
        state.setUpdatedAt(Instant.now());
        TradeStateEntity saved = tradeRepository.save(state);
        dualWriteService.syncTradeState(saved.getTenantId(), saved);
        return toFullDto(saved, RequestContext.current().isNoPricingPersona());
    }

    private TradeStateEntity getTradeStateOrDefault() {
        String tenantId = RequestContext.current().tenantId();
        TradeStateEntity existing = tradeRepository.findFirstByTenantId(tenantId).orElse(null);
        if (existing != null) {
            return existing;
        }
        TradeStateEntity created = new TradeStateEntity();
        String tradeKey = "trade-" + tenantId + "-primary";
        created.setTradeKey(tradeKey.length() > 64 ? tradeKey.substring(0, 64) : tradeKey);
        created.setTenantId(tenantId);
        created.setDownstreamRfqNo("RFQ-CA-2026-019-" + tenantId);
        created.setUpstreamRfqNo("RFQ-CN-2026-019-" + tenantId);
        created.setRfqConverted(false);
        created.setUpstreamPoNo("PO-2026-CN-041-" + tenantId);
        created.setDownstreamSoNo("SO-2026-CA-088-" + tenantId);
        created.setPaymentMilestoneStep(1);
        created.setFxCadPerUsd(new java.math.BigDecimal("1.3650"));
        created.setOceanBlNo("BL-2026-88412-" + tenantId);
        created.setContainerNo("MSCU-774120-9");
        created.setCustomsStatus("CUSTOMS_HOLD");
        created.setIntakeCompleted(false);
        created.setUpdatedAt(Instant.now());
        return tradeRepository.save(created);
    }

    private Map<String, Object> toFullDto(TradeStateEntity s, boolean stripPricing) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("doubleBlindIsolated", false);
        dto.put("downstreamRfqNo", s.getDownstreamRfqNo());
        dto.put("upstreamRfqNo", s.getUpstreamRfqNo());
        dto.put("rfqConverted", s.isRfqConverted());
        dto.put("upstreamPoNo", s.getUpstreamPoNo());
        dto.put("downstreamSoNo", s.getDownstreamSoNo());
        dto.put("paymentMilestoneStep", s.getPaymentMilestoneStep());
        if (!stripPricing) {
            dto.put("fxCadPerUsd", s.getFxCadPerUsd());
        }
        dto.put("oceanBlNo", s.getOceanBlNo());
        dto.put("containerNo", s.getContainerNo());
        dto.put("customsStatus", s.getCustomsStatus());
        dto.put("intakeCompleted", s.isIntakeCompleted());
        dto.put("mintedSnRange", s.getMintedSnRange());
        dto.put("updatedAt", s.getUpdatedAt().toString());
        return dto;
    }
}
