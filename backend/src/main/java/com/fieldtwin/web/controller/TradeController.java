package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import com.fieldtwin.domain.entity.TelematicsAssetEntity;
import com.fieldtwin.domain.entity.TradeStateEntity;
import com.fieldtwin.repository.TelematicsAssetRepository;
import com.fieldtwin.repository.TradeStateRepository;
import com.fieldtwin.service.CanonicalDualWriteService;
import com.fieldtwin.service.ChannelComplianceGuardService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/trade")
public class TradeController {

    private static final Logger log = LoggerFactory.getLogger(TradeController.class);
    private static final Set<String> VALID_LINK_TYPES = Set.of(
            "BACK_TO_BACK", "SPLIT_ALLOCATION", "CONSOLIDATED_SOURCING", "DROPSHIP"
    );

    private final TradeStateRepository tradeRepository;
    private final CanonicalDualWriteService dualWriteService;
    private final TelematicsAssetRepository assetRepository;
    private final JdbcTemplate jdbcTemplate;
    private final ChannelComplianceGuardService complianceGuard;

    public TradeController(
            TradeStateRepository tradeRepository,
            CanonicalDualWriteService dualWriteService,
            TelematicsAssetRepository assetRepository,
            JdbcTemplate jdbcTemplate,
            ChannelComplianceGuardService complianceGuard
    ) {
        this.tradeRepository = tradeRepository;
        this.dualWriteService = dualWriteService;
        this.assetRepository = assetRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.complianceGuard = complianceGuard;
    }

    @GetMapping("/catalog")
    public Map<String, Object> listTradeCatalog() {
        RequestContext.ContextData ctx = RequestContext.current();
        String tenantId = ctx.tenantId();
        boolean dealerIsolated = ctx.isDealerScoped();
        boolean oemIsolated = ctx.isOemFactory();
        boolean stripPricing = ctx.isNoPricingPersona();

        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT sp.supplier_product_seq_id, sp.product_id, sp.party_id, sp.currency_uom_id, sp.last_price, sp.standard_lead_time_days, sp.supplier_product_name, " +
                        "(SELECT pp.price FROM product_prices pp WHERE pp.tenant_id = sp.tenant_id AND pp.product_id = sp.product_id ORDER BY pp.from_date DESC LIMIT 1) AS dealer_quote_cad " +
                        "FROM supplier_products sp WHERE sp.tenant_id = ? AND sp.currency_uom_id = 'USD' ORDER BY sp.supplier_pref_order_id ASC, sp.product_id ASC",
                tenantId);

        List<Map<String, Object>> items = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            String sku = String.valueOf(r.get("product_id"));
            String partyId = String.valueOf(r.get("party_id"));
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("sku", sku);
            item.put("nameEn", String.valueOf(r.get("supplier_product_name")));
            item.put("nameZh", switch (sku) {
                case "BF-LT20-LED" -> "LT20-LED 20kW 极寒移动照明灯塔";
                case "BF-UTV-800" -> "UTV-800 四驱油田作业车";
                case "BF-OTR-24R" -> "OTR-24R 矿用全钢工程轮胎";
                default -> String.valueOf(r.get("supplier_product_name"));
            });
            item.put("category", sku.contains("UTV") ? "UTV" : (sku.contains("OTR") ? "TIRE" : "LIGHT_TOWER"));
            item.put("leadTime", (r.get("standard_lead_time_days") == null ? 30 : r.get("standard_lead_time_days")) + "d");
            if (!dealerIsolated) {
                item.put("factoryPartyId", partyId);
                item.put("factoryEn", switch (partyId) {
                    case "PARTY-OEM-A" -> "OEM Factory A (East China Plant)";
                    case "PARTY-OEM-F" -> "OEM Factory F (Off-Road Vehicles)";
                    case "PARTY-OEM-G" -> "OEM Factory G (Mining Tires)";
                    default -> partyId;
                });
                item.put("factoryZh", switch (partyId) {
                    case "PARTY-OEM-A" -> "原厂A（整机制造工厂 · 华东基地）";
                    case "PARTY-OEM-F" -> "原厂F（非道路车辆制造厂）";
                    case "PARTY-OEM-G" -> "原厂G（工程轮胎制造厂）";
                    default -> partyId;
                });
                if (!stripPricing && r.get("last_price") != null) {
                    java.math.BigDecimal fob = new java.math.BigDecimal(String.valueOf(r.get("last_price")));
                    item.put("fobUsd", String.format(java.util.Locale.US, "$%,.0f USD", fob.doubleValue()));
                }
            }
            if (!stripPricing && !oemIsolated && r.get("dealer_quote_cad") != null) {
                java.math.BigDecimal dq = new java.math.BigDecimal(String.valueOf(r.get("dealer_quote_cad")));
                item.put("dealerQuoteCad", String.format(java.util.Locale.US, "$%,.0f CAD", dq.doubleValue()));
            }
            items.add(item);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("tenantId", tenantId);
        res.put("doubleBlindIsolated", dealerIsolated || oemIsolated);
        res.put("pricingRedacted", stripPricing);
        res.put("source", "supplier_products");
        res.put("items", items);
        return res;
    }

    @GetMapping("/overview")
    public Map<String, Object> overview() {
        RequestContext.ContextData ctx = RequestContext.current();
        TradeStateEntity state = tradeRepository.findFirstByTenantId(ctx.tenantId()).orElse(null);
        if (state == null) {
            Map<String, Object> uninitialized = new LinkedHashMap<>();
            uninitialized.put("initialized", false);
            uninitialized.put("tenantId", ctx.tenantId());
            uninitialized.put("doubleBlindIsolated", ctx.isDealerScoped() || ctx.isOemFactory());
            uninitialized.put("rfqConverted", false);
            uninitialized.put("customsStatus", "UNINITIALIZED");
            uninitialized.put("intakeCompleted", false);
            uninitialized.put("complianceHolds", complianceGuard.getComplianceHoldStatus(ctx.tenantId(), null));
            return uninitialized;
        }

        // Double-blind isolation for downstream dealers (p3/p4/p5/p7/p12): hide upstream factory PO, FOB cost & FX margin
        if (ctx.isDealerScoped()) {
            Map<String, Object> isolated = new LinkedHashMap<>();
            isolated.put("initialized", true);
            isolated.put("doubleBlindIsolated", true);
            isolated.put("downstreamRfqNo", state.getDownstreamRfqNo());
            isolated.put("downstreamSoNo", state.getDownstreamSoNo());
            isolated.put("rfqConverted", state.isRfqConverted());
            isolated.put("customsStatus", state.getCustomsStatus());
            isolated.put("intakeCompleted", state.isIntakeCompleted());
            isolated.put("notice", "Upstream factory FOB cost, PO linkage, and distributor gross margin are double-blind masked.");
            return isolated;
        }

        // Double-blind isolation for upstream OEMs (p8/p11/oem_a): hide downstream dealer RFQ/SO & FX margin
        if (ctx.isOemFactory()) {
            Map<String, Object> isolated = new LinkedHashMap<>();
            isolated.put("initialized", true);
            isolated.put("doubleBlindIsolated", true);
            isolated.put("upstreamPoNo", state.getUpstreamPoNo());
            isolated.put("paymentMilestoneStep", state.getPaymentMilestoneStep());
            isolated.put("oceanBlNo", state.getOceanBlNo());
            isolated.put("containerNo", state.getContainerNo());
            isolated.put("customsStatus", state.getCustomsStatus());
            isolated.put("intakeCompleted", state.isIntakeCompleted());
            isolated.put("notice", "Downstream dealer RFQ/SO, resale price, and distributor gross margin are double-blind masked.");
            return isolated;
        }

        return toFullDto(state, ctx.isNoPricingPersona());
    }

    public record ConvertRfqRequest(java.math.BigDecimal fxCadPerUsd, Boolean fxShockActive) {}

    @PostMapping("/rfq/convert")
    @Transactional
    public Map<String, Object> convertRfqToPoSo(@RequestBody(required = false) ConvertRfqRequest req) {
        RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        TradeStateEntity state = getTradeStateOrDefault();
        java.math.BigDecimal effectiveFx = (req != null && req.fxCadPerUsd() != null)
                ? req.fxCadPerUsd()
                : (req != null && Boolean.TRUE.equals(req.fxShockActive())
                        ? new java.math.BigDecimal("1.4850")
                        : (state.getFxCadPerUsd() != null ? state.getFxCadPerUsd() : new java.math.BigDecimal("1.3650")));
        var spRows = jdbcTemplate.queryForList(
                "SELECT product_id, last_price FROM supplier_products WHERE tenant_id = ? AND currency_uom_id = 'USD' AND last_price IS NOT NULL ORDER BY CASE WHEN product_id = 'BF-LT20-LED' THEN 0 ELSE 1 END, supplier_pref_order_id ASC LIMIT 1",
                state.getTenantId());
        if (spRows.isEmpty() || spRows.get(0).get("last_price") == null) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "TRADE_PRICING_MISSING",
                    "Missing USD supplier_products FOB price for tenant: " + state.getTenantId());
        }
        String pricedProductId = String.valueOf(spRows.get(0).get("product_id"));
        java.math.BigDecimal fobUsd = new java.math.BigDecimal(String.valueOf(spRows.get(0).get("last_price")));
        var ppRows = jdbcTemplate.queryForList(
                "SELECT price FROM product_prices WHERE tenant_id = ? AND product_id = ? AND price IS NOT NULL ORDER BY from_date DESC LIMIT 1",
                state.getTenantId(), pricedProductId);
        if (ppRows.isEmpty() || ppRows.get(0).get("price") == null) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "TRADE_PRICING_MISSING",
                    "Missing CAD product_prices dealer quote for product " + pricedProductId + " in tenant: " + state.getTenantId());
        }
        java.math.BigDecimal dealerSellCad = new java.math.BigDecimal(String.valueOf(ppRows.get(0).get("price")));
        java.math.BigDecimal landedCostCad = fobUsd.multiply(effectiveFx).add(new java.math.BigDecimal("1280"));
        java.math.BigDecimal grossMarginPct = dealerSellCad.subtract(landedCostCad)
                .multiply(new java.math.BigDecimal("100"))
                .divide(dealerSellCad, 2, java.math.RoundingMode.HALF_UP);
        if (grossMarginPct.compareTo(new java.math.BigDecimal("15.00")) < 0) {
            throw new ApiException(
                    HttpStatus.UNPROCESSABLE_ENTITY,
                    "MARGIN_FLOOR_BREACHED",
                    "HTTP 422 MARGIN_FLOOR_BREACHED: FX " + effectiveFx + " reduces gross margin to "
                            + grossMarginPct + "% (below mandatory 15.00% distributor floor)."
            );
        }
        state.setFxCadPerUsd(effectiveFx);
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
        RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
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

    @GetMapping("/order-links")
    public Map<String, Object> listOrderLinks() {
        RequestContext.ContextData ctx = RequestContext.current();
        String tenantId = ctx.tenantId();
        boolean dealerIsolated = ctx.isDealerScoped();
        boolean oemIsolated = ctx.isOemFactory();
        List<Map<String, Object>> rows = jdbcTemplate.queryForList(
                "SELECT link_id, source_order_id, target_order_id, link_type_id, allocated_qty, min_gross_margin_pct, created_at FROM trade_order_links WHERE tenant_id = ? ORDER BY link_id ASC",
                tenantId);
        List<Map<String, Object>> links = new ArrayList<>();
        String activeLinkType = "BACK_TO_BACK";
        for (Map<String, Object> row : rows) {
            String lt = String.valueOf(row.get("link_type_id"));
            if (VALID_LINK_TYPES.contains(lt)) {
                activeLinkType = lt;
            }
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("linkId", row.get("link_id"));
            item.put("sourceOrderId", dealerIsolated ? "REDACTED_UPSTREAM_PO" : row.get("source_order_id"));
            item.put("targetOrderId", oemIsolated ? "REDACTED_DOWNSTREAM_SO" : row.get("target_order_id"));
            item.put("linkType", lt);
            if (!oemIsolated) {
                item.put("allocatedQty", row.get("allocated_qty"));
            }
            if (!dealerIsolated && !oemIsolated && !ctx.isNoPricingPersona()) {
                item.put("minGrossMarginPct", row.get("min_gross_margin_pct"));
            }
            item.put("createdAt", row.get("created_at") == null ? null : String.valueOf(row.get("created_at")));
            links.add(item);
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("tenantId", tenantId);
        res.put("doubleBlindIsolated", dealerIsolated || oemIsolated);
        res.put("activeLinkType", activeLinkType);
        res.put("links", links);
        return res;
    }

    public record OrderLinkModeRequest(String linkType, java.math.BigDecimal allocatedQty) {}

    @PostMapping("/order-links/mode")
    @Transactional
    public Map<String, Object> updateOrderLinkMode(@RequestBody OrderLinkModeRequest req) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        String linkType = req != null && req.linkType() != null ? req.linkType().trim().toUpperCase() : "";
        if (!VALID_LINK_TYPES.contains(linkType)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORDER_LINK_TYPE",
                    "Unsupported trade_order_links.link_type_id: " + linkType);
        }
        String tenantId = ctx.tenantId();
        TradeStateEntity state = getTradeStateOrDefault();
        String linkId = "TOL-" + tenantId + "-PRIMARY";
        if (linkId.length() > 64) linkId = linkId.substring(0, 64);
        java.math.BigDecimal qty = (req.allocatedQty() != null && req.allocatedQty().compareTo(java.math.BigDecimal.ZERO) > 0)
                ? req.allocatedQty() : new java.math.BigDecimal("4.00");
        int updated = jdbcTemplate.update(
                "UPDATE trade_order_links SET link_type_id = ?, allocated_qty = ? WHERE tenant_id = ? AND link_id = ?",
                linkType, qty, tenantId, linkId);
        if (updated == 0) {
            updated = jdbcTemplate.update(
                    "UPDATE trade_order_links SET link_type_id = ?, allocated_qty = ? WHERE tenant_id = ?",
                    linkType, qty, tenantId);
        }
        if (updated == 0) {
            jdbcTemplate.update(
                    "INSERT INTO trade_order_links (link_id, tenant_id, source_order_id, target_order_id, link_type_id, allocated_qty, min_gross_margin_pct, created_at) VALUES (?,?,?,?,?,?,?,?)",
                    linkId, tenantId, state.getUpstreamPoNo(), state.getDownstreamSoNo(),
                    linkType, qty, new java.math.BigDecimal("15.00"), Timestamp.from(Instant.now()));
        }
        return listOrderLinks();
    }

    @PostMapping("/shipments/clear-customs")
    @Transactional
    public Map<String, Object> clearCustoms() {
        RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        TradeStateEntity state = getTradeStateOrDefault();
        state.setCustomsStatus("CUSTOMS_CLEARED");
        state.setUpdatedAt(Instant.now());
        TradeStateEntity saved = tradeRepository.save(state);
        dualWriteService.syncTradeState(saved.getTenantId(), saved);
        return toFullDto(saved, RequestContext.current().isNoPricingPersona());
    }

    public record IntakeRequest(Boolean customsCleared, Integer quantity) {}

    @PostMapping("/shipments/intake")
    @Transactional
    public Map<String, Object> completeShipmentIntake(@RequestBody(required = false) IntakeRequest req) {
        RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        TradeStateEntity state = getTradeStateOrDefault();
        // Never allow request body to bypass server-persisted CUSTOMS_HOLD status
        if (!"CUSTOMS_CLEARED".equalsIgnoreCase(state.getCustomsStatus())) {
            throw new ApiException(
                    HttpStatus.PRECONDITION_FAILED,
                    "CUSTOMS_HOLD_BLOCKED",
                    "HTTP 412 CUSTOMS_HOLD_BLOCKED: Ocean container " + state.getContainerNo()
                            + " is under CBSA customs hold; serial-number intake cannot proceed until cleared."
            );
        }
        state.setIntakeCompleted(true);
        int quantity = (req != null && req.quantity() != null)
                ? Math.max(1, Math.min(50, req.quantity())) : 10;
        String tenantId = state.getTenantId();
        String snPrefix = "blueforce".equalsIgnoreCase(tenantId)
                ? "BF"
                : tenantId.replaceAll("[^A-Za-z0-9]", "").toUpperCase();
        if (snPrefix.length() > 6) snPrefix = snPrefix.substring(0, 6);
        List<String> serials = new ArrayList<>();
        for (int i = 1; i <= quantity; i++) {
            String serial = String.format("%s-LT20-2026-%04d", snPrefix, 9000 + i);
            serials.add(serial);
            TelematicsAssetEntity existingAsset = assetRepository.findById(serial).orElse(null);
            if (existingAsset != null) {
                if (!tenantId.equals(existingAsset.getTenantId())) {
                    throw new ApiException(HttpStatus.CONFLICT, "SERIAL_CONFLICT",
                            "Minted serial already belongs to another tenant: " + serial);
                }
                continue;
            }
            TelematicsAssetEntity asset = new TelematicsAssetEntity();
            asset.setSerialNo(serial);
            asset.setTenantId(tenantId);
            String modelName = "blueforce".equalsIgnoreCase(tenantId)
                    ? "BlueForce LT20 Pro LED Light Tower"
                    : tenantId.toUpperCase() + " LT20 Pro LED Light Tower";
            try {
                var pRows = jdbcTemplate.queryForList(
                        "SELECT product_name FROM products WHERE tenant_id = ? AND product_code = 'BF-LT20-LED' LIMIT 1",
                        tenantId);
                if (!pRows.isEmpty() && pRows.get(0).get("product_name") != null) {
                    modelName = String.valueOf(pRows.get(0).get("product_name"));
                }
            } catch (Exception ex) {
                log.warn("Failed to resolve product_name for BF-LT20-LED in tenant {}: {}", tenantId, ex.getMessage());
            }
            asset.setModelName(modelName);
            asset.setCategory("LIGHT_TOWER");
            String resolvedDealerCode = "DLR-001";
            try {
                var qRows = jdbcTemplate.queryForList(
                        "SELECT channel_party_id FROM annual_quotas WHERE tenant_id = ? ORDER BY period_start DESC LIMIT 1",
                        tenantId);
                if (!qRows.isEmpty() && qRows.get(0).get("channel_party_id") != null) {
                    resolvedDealerCode = String.valueOf(qRows.get(0).get("channel_party_id"));
                }
            } catch (Exception ex) {
                log.warn("Failed to resolve channel_party_id from annual_quotas for tenant {}: {}", tenantId, ex.getMessage());
            }
            asset.setDealerCode(resolvedDealerCode);
            String resolvedSiteCode = "blueforce".equalsIgnoreCase(tenantId) ? "SITE-014B" : "SITE-" + snPrefix + "-01";
            String resolvedSiteEn = "blueforce".equalsIgnoreCase(tenantId) ? "Northern Alberta Oil Sands Pad 14B" : tenantId.toUpperCase() + " Primary Yard";
            String resolvedSiteZh = "blueforce".equalsIgnoreCase(tenantId) ? "阿尔伯塔北部油砂 14B 区块" : tenantId.toUpperCase() + " 主设备场站";
            String resolvedProvince = "AB";
            double resolvedLat = 56.7291;
            double resolvedLng = -111.3742;
            if (!"blueforce".equalsIgnoreCase(tenantId)) {
                try {
                    var facRows = jdbcTemplate.queryForList(
                            "SELECT facility_id, facility_name FROM facilities WHERE tenant_id = ? ORDER BY facility_id ASC LIMIT 1",
                            tenantId);
                    if (!facRows.isEmpty()) {
                        if (facRows.get(0).get("facility_id") != null) resolvedSiteCode = String.valueOf(facRows.get(0).get("facility_id"));
                        if (facRows.get(0).get("facility_name") != null) {
                            resolvedSiteEn = String.valueOf(facRows.get(0).get("facility_name"));
                            resolvedSiteZh = resolvedSiteEn;
                        }
                    }
                    var geoRows = jdbcTemplate.queryForList(
                            "SELECT latitude, longitude FROM geo_points WHERE tenant_id = ? ORDER BY geo_point_id ASC LIMIT 1",
                            tenantId);
                    if (!geoRows.isEmpty() && geoRows.get(0).get("latitude") instanceof Number lat && geoRows.get(0).get("longitude") instanceof Number lng) {
                        resolvedLat = lat.doubleValue();
                        resolvedLng = lng.doubleValue();
                    }
                } catch (Exception ex) {
                    log.warn("Failed to resolve tenant facility/geo for {}: {}", tenantId, ex.getMessage());
                }
            }
            asset.setSiteCode(resolvedSiteCode);
            asset.setSiteNameZh(resolvedSiteZh);
            asset.setSiteNameEn(resolvedSiteEn);
            asset.setRegionProvince(resolvedProvince);
            asset.setGpsLat(resolvedLat);
            asset.setGpsLng(resolvedLng);
            asset.setEngineHours(0.0);
            asset.setBatteryVoltage(0.0);
            asset.setOilPressurePsi(0.0);
            asset.setCoolantTempC(0.0);
            asset.setTelemetryStatus("OFFLINE");
            asset.setGeofenceBreach(false);
            assetRepository.save(asset);
        }
        state.setMintedSnRange(serials.get(0) + ".." + serials.get(serials.size() - 1).substring(serials.get(serials.size() - 1).length() - 4));
        state.setUpdatedAt(Instant.now());
        TradeStateEntity saved = tradeRepository.save(state);
        dualWriteService.syncTradeState(saved.getTenantId(), saved, serials.size());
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

    public record DispatchDealerRequest(String dealerCode, Integer quantity) {}

    @PostMapping("/shipments/dispatch-dealer")
    @Transactional
    public Map<String, Object> dispatchWholeGoodsToDealer(@RequestBody(required = false) DispatchDealerRequest req) {
        RequestContext.ContextData ctx = RequestContext.requirePersona("p1", "p2", "p3", "p10", "ops");
        TradeStateEntity state = getTradeStateOrDefault();
        if (!"CUSTOMS_CLEARED".equalsIgnoreCase(state.getCustomsStatus())) {
            throw new ApiException(
                    HttpStatus.PRECONDITION_FAILED,
                    "CUSTOMS_HOLD_BLOCKED",
                    "HTTP 412 CUSTOMS_HOLD_BLOCKED: Ocean container " + state.getContainerNo()
                            + " must clear customs before outbound dealer dispatch."
            );
        }
        String dealerCode = (req != null && req.dealerCode() != null && !req.dealerCode().isBlank())
                ? req.dealerCode().trim()
                : "DLR-001";
        // Wave 48/50: Server-authoritative AR_CREDIT_HOLD enforcement for outbound whole-goods shipments
        complianceGuard.assertWholeGoodsShipmentAllowed(state.getTenantId(), dealerCode);
        int quantity = (req != null && req.quantity() != null) ? Math.max(1, Math.min(50, req.quantity())) : 4;
        Instant now = Instant.now();
        Timestamp tsNow = Timestamp.from(now);
        String suffix = java.util.UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String shipmentId = "SHP-DLR-" + suffix;
        String commEventId = "COMM-SHP-" + suffix;
        java.time.LocalDate today = java.time.LocalDate.now();
        jdbcTemplate.update(
                "INSERT INTO shipments (shipment_id, tenant_id, shipment_number, shipment_type_id, status_id, primary_return_id, origin_facility_id, destination_facility_id, from_party_id, to_party_id, estimated_ship_date, estimated_arrival_date, currency_uom_id, row_version, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                shipmentId,
                state.getTenantId(),
                shipmentId,
                "SALES_SHIPMENT",
                "SHIPMENT_SHIPPED",
                null,
                "FAC-VANCOUVER-PORT",
                "FAC-AB-REDDEER-14",
                "ORG-" + state.getTenantId().toUpperCase(),
                dealerCode,
                java.sql.Date.valueOf(today),
                java.sql.Date.valueOf(today.plusDays(5)),
                "CAD",
                1,
                tsNow,
                tsNow
        );
        jdbcTemplate.update(
                "INSERT INTO communication_events (communication_event_id, tenant_id, communication_event_type_id, status_id, party_id_from, party_id_to, subject, content, related_entity_type, related_entity_id, datetime_started, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                commEventId,
                state.getTenantId(),
                "DEALER_WHOLE_GOODS_DISPATCH",
                "SENT",
                ctx.personaId(),
                dealerCode,
                "WHOLE_GOODS_DISPATCH:" + shipmentId,
                "Dispatched " + quantity + " whole-goods units under " + state.getDownstreamSoNo()
                        + " from container " + state.getContainerNo() + " to " + dealerCode,
                "shipments",
                shipmentId,
                tsNow,
                tsNow
        );
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("dispatched", true);
        res.put("shipmentId", shipmentId);
        res.put("commEventId", commEventId);
        res.put("tenantId", state.getTenantId());
        res.put("dealerCode", dealerCode);
        res.put("downstreamSoNo", state.getDownstreamSoNo());
        res.put("containerNo", state.getContainerNo());
        res.put("quantity", quantity);
        res.put("complianceHolds", complianceGuard.getComplianceHoldStatus(state.getTenantId(), dealerCode));
        res.put("dispatchedAt", now.toString());
        return res;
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
        dto.put("complianceHolds", complianceGuard.getComplianceHoldStatus(s.getTenantId(), null));
        dto.put("updatedAt", s.getUpdatedAt().toString());
        return dto;
    }
}
