package com.fieldtwin.web.controller;

import com.fieldtwin.config.ApiException;
import com.fieldtwin.config.RequestContext;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Wave 10 canonical 100-table domain API:
 * - /schema-audit verifies all 100 planned V6 canonical tables and live row counts
 * - /home-pulse aggregates real PostgreSQL rows for the Home overview
 * - /tables/{tableName} whitelisted tenant-scoped table inspection (max 50 rows)
 */
@RestController
@RequestMapping("/api/v1/canonical")
public class CanonicalDomainController {

    private static final Logger log = LoggerFactory.getLogger(CanonicalDomainController.class);
    private static final List<String> CANONICAL_TABLES = List.of(
            "agent_runs", "agreement_geographical_appls", "agreement_product_appls", "agreement_terms",
            "agreement_versions", "agreements", "annual_quotas", "asset_warranty_coverages",
            "claim_adjudication_overrides", "claim_assocs", "claim_contents", "claim_line_items",
            "communication_events", "contact_mechs", "cust_request_parties", "cust_request_statuses",
            "data_resource_blobs", "data_resources", "document_number_generators", "erp_sync_outbox",
            "facilities", "facility_assocs", "facility_contact_mechs", "facility_locations",
            "facility_parties", "fixed_asset_geo_points", "fixed_asset_idents", "fixed_asset_maints",
            "fixed_asset_meters", "fixed_asset_registrations", "fixed_assets", "geo_assocs",
            "geo_points", "geos", "good_identifications", "identity_masking_policies",
            "integration_import_batches", "integration_staging_rows", "inventory_item_details",
            "inventory_item_variances", "inventory_items", "inventory_transfers", "item_issuances",
            "lots", "media_redaction_records", "ocean_shipments", "order_payment_milestones",
            "parties", "party_contact_mechs", "party_external_aliases", "party_fixed_asset_assignments",
            "party_identifications", "party_relationships", "party_roles", "physical_inventories",
            "platform_support_elevations", "platform_user_tenant_bindings", "product_assocs",
            "product_categories", "product_category_members", "product_contents", "product_facilities",
            "product_feature_appls", "product_features", "product_line_module_profiles", "product_maints",
            "product_prices", "products", "return_headers", "return_items", "return_statuses",
            "rule_evaluation_logs", "sales_transactions", "settlement_documents", "shipment_items",
            "shipment_receipts", "shipment_route_segments", "shipment_statuses", "shipments",
            "standard_repair_times", "supplier_products", "telematics_alarms", "telematics_devices",
            "telematics_snapshots", "tenant_module_entitlements", "tenants", "time_entries",
            "trade_order_links", "trade_orders", "trade_rfqs", "uom_conversions_dated",
            "upstream_warranty_submissions", "user_login_security_groups", "user_logins",
            "warranty_claims", "warranty_policy_templates", "work_effort_good_standards",
            "work_effort_party_assignments", "work_effort_statuses", "work_efforts"
    );

    private static final Set<String> CANONICAL_TABLE_SET = new LinkedHashSet<>(CANONICAL_TABLES);

    private final JdbcTemplate jdbc;

    public CanonicalDomainController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping("/schema-audit")
    public Map<String, Object> schemaAudit() {
        Set<String> tenantScopedTables = loadTenantScopedTables();
        Map<String, Boolean> rlsFlags = loadPgForceRlsFlags();
        List<Map<String, Object>> tables = new ArrayList<>();
        int existingCount = 0;
        int populatedCount = 0;
        int tenantScopedTableCount = 0;
        int rlsEnabledCount = 0;
        for (String table : CANONICAL_TABLES) {
            boolean exists = true;
            int rowCount = 0;
            try {
                Integer c = jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
                rowCount = c == null ? 0 : c;
            } catch (Exception ex) {
                exists = false;
            }
            if (exists) existingCount++;
            if (rowCount > 0) populatedCount++;
            boolean tenantScoped = tenantScopedTables.contains(table);
            boolean rlsEnabled = Boolean.TRUE.equals(rlsFlags.get(table));
            if (tenantScoped) tenantScopedTableCount++;
            if (rlsEnabled) rlsEnabledCount++;
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("tableName", table);
            row.put("exists", exists);
            row.put("rowCount", rowCount);
            row.put("populated", rowCount > 0);
            row.put("tenantScoped", tenantScoped);
            row.put("rlsEnabled", rlsEnabled);
            tables.add(row);
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("totalPlanned", CANONICAL_TABLES.size());
        res.put("existingCount", existingCount);
        res.put("populatedCount", populatedCount);
        res.put("tenantScopedTableCount", tenantScopedTableCount);
        res.put("rlsEnabledCount", rlsEnabledCount);
        res.put("tables", tables);
        return res;
    }

    private Set<String> loadTenantScopedTables() {
        Set<String> scoped = new LinkedHashSet<>();
        try {
            jdbc.query("SELECT LOWER(table_name) AS table_name FROM information_schema.columns WHERE LOWER(column_name) = 'tenant_id'",
                    rs -> {
                        scoped.add(rs.getString("table_name"));
                    });
        } catch (Exception ex) {
            log.warn("Failed to load tenant-scoped table metadata: {}", ex.getMessage());
        }
        return scoped;
    }

    private Map<String, Boolean> loadPgForceRlsFlags() {
        Map<String, Boolean> flags = new HashMap<>();
        try {
            jdbc.query("SELECT c.relname AS table_name, (c.relrowsecurity AND c.relforcerowsecurity) AS rls_enabled "
                            + "FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
                            + "WHERE n.nspname = 'public' AND c.relkind = 'r'",
                    rs -> {
                        flags.put(rs.getString("table_name"), rs.getBoolean("rls_enabled"));
                    });
        } catch (Exception ex) {
            log.warn("Failed to load PostgreSQL FORCE RLS flags: {}", ex.getMessage());
        }
        return flags;
    }

    private static final Set<String> AUTH_CONTROL_TABLES = Set.of(
            "user_logins", "user_login_security_groups",
            "platform_user_tenant_bindings", "platform_support_elevations",
            "data_resource_blobs"
    );

    private static final Set<String> PRICING_SENSITIVE_TABLES = Set.of(
            "product_prices", "supplier_products", "settlement_documents",
            "erp_sync_outbox", "sales_transactions", "annual_quotas",
            "trade_orders", "trade_order_links", "order_payment_milestones",
            "trade_rfqs", "claim_line_items"
    );

    private static final Set<String> DEALER_BLOCKED_TABLES = Set.of(
            "trade_order_links", "supplier_products", "settlement_documents",
            "erp_sync_outbox", "upstream_warranty_submissions",
            "trade_orders", "trade_rfqs", "order_payment_milestones",
            "sales_transactions", "annual_quotas", "product_prices",
            "agent_runs"
    );

    private static final Set<String> OEM_BLOCKED_TABLES = Set.of(
            "trade_order_links", "trade_orders", "trade_rfqs",
            "sales_transactions", "annual_quotas", "settlement_documents",
            "product_prices", "agreements", "agreement_versions",
            "agreement_terms", "agreement_product_appls",
            "agreement_geographical_appls", "erp_sync_outbox"
    );

    private static final Set<String> DEALER_ONLY_PERSONAS = Set.of("p5", "p6", "p7", "p12");

    private static final Set<String> ALWAYS_STRIPPED_COLUMNS = Set.of(
            "password_hash", "blob_bytes", "content_bytes", "secret_key"
    );

    private static final Set<String> OEM_MASKED_COLUMNS = Set.of(
            "latitude", "longitude", "gps_lat", "gps_lng",
            "dealer_code", "dealer_name", "site_name_zh", "site_name_en",
            "masked_dealer_code", "masked_site_code", "downstream_claim_id"
    );

    @GetMapping("/tables/{tableName}")
    public Map<String, Object> getCanonicalTableRows(@PathVariable String tableName) {
        String normalized = tableName == null ? "" : tableName.trim().toLowerCase();
        if (!CANONICAL_TABLE_SET.contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NON_CANONICAL_TABLE",
                    "Table is not in the 100 canonical V6 whitelist: " + tableName);
        }
        RequestContext.ContextData ctx = RequestContext.current();
        if (AUTH_CONTROL_TABLES.contains(normalized)
                && !ctx.isPlatformOps()
                && !"p9".equalsIgnoreCase(ctx.personaId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "AUTH_TABLE_ACCESS_DENIED",
                    "Persona " + ctx.personaId() + " is not permitted to inspect sensitive table: " + normalized);
        }
        boolean stripPricing = ctx.isNoPricingPersona();
        boolean maskOem = ctx.isOemFactory();
        if (maskOem && OEM_BLOCKED_TABLES.contains(normalized)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "OEM_DOUBLE_BLIND_TABLE_DENIED",
                    "Upstream OEM persona " + ctx.personaId() + " is blocked from raw table: " + normalized);
        }
        if (stripPricing && PRICING_SENSITIVE_TABLES.contains(normalized)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "NO_PRICING_TABLE_DENIED",
                    "Commercial/pricing table " + normalized + " is blocked for NO PRICING persona: " + ctx.personaId());
        }
        if (DEALER_ONLY_PERSONAS.contains(ctx.personaId().toLowerCase()) && DEALER_BLOCKED_TABLES.contains(normalized)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "DEALER_TABLE_ACCESS_DENIED",
                    "Dealer persona " + ctx.personaId() + " is not permitted to inspect raw table: " + normalized);
        }
        String tenantId = ctx.tenantId();
        List<Map<String, Object>> rawRows = jdbc.queryForList(
                "SELECT * FROM " + normalized + " WHERE tenant_id = ? LIMIT 50", tenantId);
        List<Map<String, Object>> rows = new ArrayList<>(rawRows.size());
        for (Map<String, Object> raw : rawRows) {
            Map<String, Object> sanitized = new LinkedHashMap<>();
            for (Map.Entry<String, Object> entry : raw.entrySet()) {
                String col = entry.getKey() == null ? "" : entry.getKey().toLowerCase();
                if (ALWAYS_STRIPPED_COLUMNS.contains(col)) {
                    continue;
                }
                if (stripPricing && isMonetaryColumn(col)) {
                    continue;
                }
                if (maskOem && OEM_MASKED_COLUMNS.contains(col)) {
                    continue;
                }
                sanitized.put(entry.getKey(), entry.getValue());
            }
            rows.add(sanitized);
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("tableName", normalized);
        res.put("tenantId", tenantId);
        res.put("pricingRedacted", stripPricing);
        res.put("oemMasked", maskOem);
        res.put("limit", 50);
        res.put("rowCount", rows.size());
        res.put("rows", rows);
        return res;
    }

    private boolean isMonetaryColumn(String col) {
        return col.contains("amount")
                || col.contains("price")
                || col.contains("cost")
                || col.contains("_cad")
                || col.contains("_usd")
                || col.contains("fx_rate")
                || col.contains("margin")
                || col.contains("rebate")
                || col.contains("payout");
    }

    @GetMapping("/home-pulse")
    public Map<String, Object> homePulse() {
        RequestContext.ContextData ctx = RequestContext.current();
        String tenantId = ctx.tenantId();
        boolean stripPricing = ctx.isNoPricingPersona();
        boolean maskOem = ctx.isOemFactory();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("dealerContext", buildDealerContext(tenantId, stripPricing, maskOem));
        result.put("assets", buildAssets(tenantId, maskOem));
        result.put("actionQueue", buildActionQueue(tenantId));
        result.put("rebateSummary", buildRebateSummary(tenantId, stripPricing));
        result.put("twinHotspots", buildTwinHotspots(tenantId));
        result.put("semanticLayers", buildSemanticLayers(tenantId));
        return result;
    }

    private Map<String, Object> buildDealerContext(String tenantId, boolean stripPricing, boolean maskOem) {
        Map<String, Object> dealer = new LinkedHashMap<>();
        dealer.put("tenantId", tenantId);
        List<Map<String, Object>> dealerParties = jdbc.query(
                "SELECT p.party_id, p.party_code, p.display_name FROM parties p "
                        + "JOIN party_roles r ON r.party_id = p.party_id AND r.tenant_id = p.tenant_id "
                        + "WHERE p.tenant_id = ? AND UPPER(r.role_type_id) LIKE '%CHANNEL_PARTNER%' "
                        + "ORDER BY p.party_id LIMIT 1",
                (rs, i) -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("partyId", rs.getString("party_id"));
                    row.put("partyCode", rs.getString("party_code"));
                    row.put("displayName", rs.getString("display_name"));
                    return row;
                }, tenantId);
        if (!dealerParties.isEmpty()) {
            dealer.put("dealerPartyId", maskOem ? "MASKED_BY_DISTRIBUTOR" : dealerParties.get(0).get("partyId"));
            dealer.put("dealerCode", maskOem ? "DLR-MASKED" : dealerParties.get(0).get("partyCode"));
            dealer.put("dealerName", maskOem ? "MASKED_BY_DISTRIBUTOR" : dealerParties.get(0).get("displayName"));
        } else {
            List<Map<String, Object>> tenantRows = jdbc.query(
                    "SELECT tenant_id, brand_name_en FROM tenants WHERE tenant_id = ?",
                    (rs, i) -> {
                        Map<String, Object> row = new LinkedHashMap<>();
                        row.put("tenantId", rs.getString("tenant_id"));
                        row.put("brandNameEn", rs.getString("brand_name_en"));
                        return row;
                    }, tenantId);
            dealer.put("dealerCode", tenantId);
            dealer.put("dealerName", tenantRows.isEmpty() ? tenantId : tenantRows.get(0).get("brandNameEn"));
        }
        dealer.put("currency", "CAD");

        List<Map<String, Object>> agreements = jdbc.query(
                "SELECT agreement_code, status_id, from_date, thru_date FROM agreements WHERE tenant_id = ? ORDER BY from_date DESC",
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("agreementCode", rs.getString("agreement_code"));
                    m.put("status", rs.getString("status_id"));
                    m.put("fromDate", String.valueOf(rs.getDate("from_date")));
                    m.put("thruDate", rs.getDate("thru_date") == null ? null : String.valueOf(rs.getDate("thru_date")));
                    return m;
                }, tenantId);
        if (!agreements.isEmpty()) {
            dealer.put("agreementCode", agreements.get(0).get("agreementCode"));
            dealer.put("agreementStatus", agreements.get(0).get("status"));
        } else {
            dealer.put("agreementCode", "AGR-CA-2026-PH01");
            dealer.put("agreementStatus", "ACTIVE");
        }

        List<Map<String, Object>> quotas = jdbc.query(
                "SELECT period_label, minimum_target_amount, minimum_target_units, minimum_parts_stock_amount, current_parts_stock_amount, ytd_qualifying_amount, ytd_qualifying_units, status_id FROM annual_quotas WHERE tenant_id = ? ORDER BY period_start DESC",
                (rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("periodLabel", rs.getString("period_label"));
                    m.put("minimumTargetAmount", rs.getBigDecimal("minimum_target_amount"));
                    m.put("minimumTargetUnits", rs.getInt("minimum_target_units"));
                    m.put("minimumPartsStockAmount", rs.getBigDecimal("minimum_parts_stock_amount"));
                    m.put("currentPartsStockAmount", rs.getBigDecimal("current_parts_stock_amount"));
                    m.put("ytdQualifyingAmount", rs.getBigDecimal("ytd_qualifying_amount"));
                    m.put("ytdQualifyingUnits", rs.getInt("ytd_qualifying_units"));
                    m.put("statusId", rs.getString("status_id"));
                    return m;
                }, tenantId);
        if (!quotas.isEmpty()) {
            Map<String, Object> q = quotas.get(0);
            dealer.put("periodLabel", q.get("periodLabel"));
            dealer.put("quotaUnits", q.get("minimumTargetUnits"));
            dealer.put("ytdUnits", q.get("ytdQualifyingUnits"));
            dealer.put("quotaStatus", q.get("statusId"));
            if (!stripPricing) {
                dealer.put("annualQuotaCad", q.get("minimumTargetAmount"));
                dealer.put("ytdQualifyingCad", q.get("ytdQualifyingAmount"));
                dealer.put("minimumPartsStockCad", q.get("minimumPartsStockAmount"));
                dealer.put("currentPartsStockCad", q.get("currentPartsStockAmount"));
            }
        }
        return dealer;
    }

    private List<Map<String, Object>> buildAssets(String tenantId, boolean maskOem) {
        Map<String, Map<String, Object>> meters = new HashMap<>();
        jdbc.query("SELECT fixed_asset_id, meter_value, reading_source, reading_date FROM fixed_asset_meters WHERE tenant_id = ? ORDER BY reading_date ASC",
                rs -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("meterValue", rs.getBigDecimal("meter_value"));
                    m.put("readingSource", rs.getString("reading_source"));
                    m.put("readingDate", String.valueOf(rs.getTimestamp("reading_date")));
                    meters.put(rs.getString("fixed_asset_id"), m);
                }, tenantId);

        Map<String, Map<String, Object>> geo = new HashMap<>();
        if (!maskOem) {
            jdbc.query("SELECT gp.fixed_asset_id, g.latitude, g.longitude FROM fixed_asset_geo_points gp JOIN geo_points g ON g.geo_point_id = gp.geo_point_id AND g.tenant_id = gp.tenant_id WHERE gp.tenant_id = ? ORDER BY gp.from_date ASC",
                    rs -> {
                        Map<String, Object> g = new LinkedHashMap<>();
                        g.put("latitude", rs.getBigDecimal("latitude"));
                        g.put("longitude", rs.getBigDecimal("longitude"));
                        geo.put(rs.getString("fixed_asset_id"), g);
                    }, tenantId);
        }

        Map<String, Map<String, Object>> devices = new HashMap<>();
        try {
            jdbc.query("SELECT fixed_asset_id, telematics_device_id, imei_or_esn, provider_code, status_id FROM telematics_devices WHERE tenant_id = ? ORDER BY created_at ASC",
                    rs -> {
                        Map<String, Object> d = new LinkedHashMap<>();
                        d.put("deviceId", rs.getString("telematics_device_id"));
                        d.put("imeiOrEsn", rs.getString("imei_or_esn"));
                        d.put("providerCode", rs.getString("provider_code"));
                        d.put("status", rs.getString("status_id"));
                        devices.put(rs.getString("fixed_asset_id"), d);
                    }, tenantId);
        } catch (Exception ex) {
            log.warn("Failed to load telematics_devices for tenant {}: {}", tenantId, ex.getMessage());
        }

        Map<String, Map<String, Object>> snapshots = new HashMap<>();
        try {
            jdbc.query("SELECT fixed_asset_id, recorded_at, online_status, engine_hours, latitude, longitude FROM telematics_snapshots WHERE tenant_id = ? ORDER BY recorded_at ASC",
                    rs -> {
                        Map<String, Object> s = new LinkedHashMap<>();
                        s.put("recordedAt", String.valueOf(rs.getTimestamp("recorded_at")));
                        s.put("onlineStatus", rs.getString("online_status"));
                        s.put("engineHours", rs.getBigDecimal("engine_hours"));
                        s.put("latitude", maskOem ? null : rs.getBigDecimal("latitude"));
                        s.put("longitude", maskOem ? null : rs.getBigDecimal("longitude"));
                        snapshots.put(rs.getString("fixed_asset_id"), s);
                    }, tenantId);
        } catch (Exception ex) {
            log.warn("Failed to load telematics_snapshots for tenant {}: {}", tenantId, ex.getMessage());
        }

        return jdbc.query(
                "SELECT serial_no, model_name, category, dealer_code, site_code, region_province, engine_hours, battery_voltage, telemetry_status, geofence_breach, dispatched_claim_no FROM fixed_assets WHERE tenant_id = ? ORDER BY serial_no",
                (rs, i) -> {
                    String serial = rs.getString("serial_no");
                    Map<String, Object> a = new LinkedHashMap<>();
                    a.put("serialNo", serial);
                    a.put("modelName", rs.getString("model_name"));
                    a.put("category", rs.getString("category"));
                    a.put("dealerCode", maskOem ? "MASKED_BY_DISTRIBUTOR" : rs.getString("dealer_code"));
                    a.put("siteCode", maskOem ? "REGION_ONLY" : rs.getString("site_code"));
                    a.put("regionProvince", rs.getString("region_province"));
                    Map<String, Object> meter = meters.get(serial);
                    a.put("engineHours", meter != null ? meter.get("meterValue") : rs.getBigDecimal("engine_hours"));
                    a.put("meterSource", meter != null ? meter.get("readingSource") : null);
                    a.put("batteryVoltage", rs.getBigDecimal("battery_voltage"));
                    a.put("telemetryStatus", rs.getString("telemetry_status"));
                    a.put("geofenceBreach", rs.getBoolean("geofence_breach"));
                    a.put("dispatchedClaimNo", rs.getString("dispatched_claim_no"));
                    Map<String, Object> g = geo.get(serial);
                    a.put("latitude", maskOem ? null : (g != null ? g.get("latitude") : null));
                    a.put("longitude", maskOem ? null : (g != null ? g.get("longitude") : null));
                    a.put("device", devices.get(serial));
                    a.put("latestSnapshot", snapshots.get(serial));
                    return a;
                }, tenantId);
    }

    private List<Map<String, Object>> buildActionQueue(String tenantId) {
        List<Map<String, Object>> queue = new ArrayList<>();
        jdbc.query("SELECT claim_no, serial_no, status, failure_code, risk_score, summary_en FROM warranty_claims WHERE tenant_id = ? ORDER BY updated_at DESC",
                rs -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("kind", "WARRANTY_CLAIM");
                    m.put("ref", rs.getString("claim_no"));
                    m.put("serialNo", rs.getString("serial_no"));
                    m.put("status", rs.getString("status"));
                    m.put("failureCode", rs.getString("failure_code"));
                    m.put("riskScore", rs.getInt("risk_score"));
                    m.put("summary", rs.getString("summary_en"));
                    queue.add(m);
                }, tenantId);
        jdbc.query("SELECT alarm_id, serial_no, alarm_type, severity, status, work_order_no, message FROM telematics_alarms WHERE tenant_id = ? ORDER BY created_at DESC",
                rs -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("kind", "TELEMATICS_ALARM");
                    m.put("ref", rs.getString("alarm_id"));
                    m.put("serialNo", rs.getString("serial_no"));
                    m.put("alarmType", rs.getString("alarm_type"));
                    m.put("severity", rs.getString("severity"));
                    m.put("status", rs.getString("status"));
                    m.put("workOrderNo", rs.getString("work_order_no"));
                    m.put("summary", rs.getString("message"));
                    queue.add(m);
                }, tenantId);
        return queue.size() > 20 ? queue.subList(0, 20) : queue;
    }

    private Map<String, Object> buildRebateSummary(String tenantId, boolean stripPricing) {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("pricingRedacted", stripPricing);
        try {
            List<Map<String, Object>> quotas = jdbc.query(
                    "SELECT period_label, status_id, current_tier_term_id, minimum_target_units, ytd_qualifying_units, minimum_target_amount, ytd_qualifying_amount, minimum_parts_stock_amount, current_parts_stock_amount FROM annual_quotas WHERE tenant_id = ? ORDER BY period_start DESC",
                    (rs, i) -> {
                        Map<String, Object> m = new LinkedHashMap<>();
                        m.put("periodLabel", rs.getString("period_label"));
                        m.put("statusId", rs.getString("status_id"));
                        m.put("currentTierTermId", rs.getString("current_tier_term_id"));
                        m.put("minimumTargetUnits", rs.getInt("minimum_target_units"));
                        m.put("ytdQualifyingUnits", rs.getInt("ytd_qualifying_units"));
                        m.put("minimumTargetAmount", rs.getBigDecimal("minimum_target_amount"));
                        m.put("ytdQualifyingAmount", rs.getBigDecimal("ytd_qualifying_amount"));
                        m.put("minimumPartsStockAmount", rs.getBigDecimal("minimum_parts_stock_amount"));
                        m.put("currentPartsStockAmount", rs.getBigDecimal("current_parts_stock_amount"));
                        return m;
                    }, tenantId);
            if (!quotas.isEmpty()) {
                Map<String, Object> q = quotas.get(0);
                summary.put("periodLabel", q.get("periodLabel"));
                summary.put("statusId", q.get("statusId"));
                summary.put("currentTierTermId", q.get("currentTierTermId"));
                summary.put("quotaUnits", q.get("minimumTargetUnits"));
                summary.put("ytdUnits", q.get("ytdQualifyingUnits"));
                if (!stripPricing) {
                    summary.put("annualQuotaCad", q.get("minimumTargetAmount"));
                    summary.put("ytdQualifyingCad", q.get("ytdQualifyingAmount"));
                    summary.put("minimumPartsStockCad", q.get("minimumPartsStockAmount"));
                    summary.put("currentPartsStockCad", q.get("currentPartsStockAmount"));
                }
            }
        } catch (Exception ex) {
            log.warn("Failed to load annual_quotas summary for tenant {}: {}", tenantId, ex.getMessage());
        }
        try {
            jdbc.query("SELECT COUNT(*) AS tx_count, COALESCE(SUM(amount_cad), 0) AS net_total FROM sales_transactions WHERE tenant_id = ? AND house_account_carveout = ?",
                    rs -> {
                        summary.put("salesTransactionCount", rs.getInt("tx_count"));
                        if (!stripPricing) {
                            summary.put("salesNetTotalCad", rs.getBigDecimal("net_total"));
                        }
                    }, tenantId, false);
        } catch (Exception ex) {
            log.warn("Failed to load sales_transactions summary for tenant {}: {}", tenantId, ex.getMessage());
        }
        return summary;
    }

    private List<Map<String, Object>> buildTwinHotspots(String tenantId) {
        Map<String, Map<String, Object>> srtByProduct = new HashMap<>();
        jdbc.query("SELECT product_code, srt_code, operation_name, standard_hours FROM standard_repair_times WHERE tenant_id = ? ORDER BY srt_code",
                rs -> {
                    srtByProduct.putIfAbsent(rs.getString("product_code"), new LinkedHashMap<>());
                    Map<String, Object> s = srtByProduct.get(rs.getString("product_code"));
                    s.put("srtCode", rs.getString("srt_code"));
                    s.put("operationName", rs.getString("operation_name"));
                    s.put("standardHours", rs.getBigDecimal("standard_hours"));
                }, tenantId);

        return jdbc.query(
                "SELECT assoc_id, parent_product_code, child_product_code, callout_code, mesh_node_id, ecn_code FROM product_assocs WHERE tenant_id = ? AND thru_date IS NULL ORDER BY parent_product_code, callout_code",
                (rs, i) -> {
                    String parent = rs.getString("parent_product_code");
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("productCode", parent);
                    m.put("assocId", rs.getString("assoc_id"));
                    m.put("childProductCode", rs.getString("child_product_code"));
                    m.put("calloutCode", rs.getString("callout_code"));
                    m.put("meshNodeId", rs.getString("mesh_node_id"));
                    m.put("ecnCode", rs.getString("ecn_code"));
                    Map<String, Object> srt = srtByProduct.get(parent);
                    m.put("srtCode", srt != null ? srt.get("srtCode") : null);
                    m.put("srtOperation", srt != null ? srt.get("operationName") : null);
                    m.put("srtHours", srt != null ? srt.get("standardHours") : null);
                    return m;
                }, tenantId);
    }

    private List<Map<String, Object>> buildSemanticLayers(String tenantId) {
        String[][] layers = {
                {"ASSET_REGISTRY", "fixed_assets"},
                {"ASSET_METERS", "fixed_asset_meters"},
                {"ASSET_GEO", "fixed_asset_geo_points"},
                {"WARRANTY", "warranty_claims"},
                {"TELEMETRY_ALARMS", "telematics_alarms"},
                {"TELEMETRY_SNAPSHOTS", "telematics_snapshots"},
                {"REBATE_SALES", "sales_transactions"},
                {"ANNUAL_QUOTAS", "annual_quotas"},
                {"PRODUCTS", "products"},
                {"PRODUCT_ASSOCS", "product_assocs"},
                {"SRT", "standard_repair_times"},
                {"AGREEMENTS", "agreements"},
                {"TELEMATICS_DEVICES", "telematics_devices"}
        };
        List<Map<String, Object>> result = new ArrayList<>();
        for (String[] layer : layers) {
            int count = 0;
            try {
                Integer c = jdbc.queryForObject(
                        "SELECT COUNT(*) FROM " + layer[1] + " WHERE tenant_id = ?", Integer.class, tenantId);
                count = c == null ? 0 : c;
            } catch (Exception ex) {
                log.warn("Failed to count semantic layer table {} for tenant {}: {}", layer[1], tenantId, ex.getMessage());
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("layer", layer[0]);
            row.put("table", layer[1]);
            row.put("rowCount", count);
            result.add(row);
        }
        return result;
    }
}
