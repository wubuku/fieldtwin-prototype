package com.fieldtwin.bootstrap;

import org.springframework.boot.CommandLineRunner;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Wave 10: idempotently seeds every canonical V6 planned table (100 tables total)
 * with at least one realistic anonymized business record so canonical schema-audit
 * and home-pulse can hydrate from PostgreSQL 16.
 */
@Component
@Order(Ordered.LOWEST_PRECEDENCE)
public class CanonicalV6TableSeeder implements CommandLineRunner {

    private final JdbcTemplate jdbc;

    public CanonicalV6TableSeeder(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedAllCanonicalTables();
    }

    private void seedAllCanonicalTables() {
        Timestamp ts = Timestamp.from(Instant.now());
        Timestamp ts30 = Timestamp.from(Instant.now().plusSeconds(1800));
        Date d2026 = Date.valueOf(LocalDate.of(2026, 1, 1));
        Date dEnd = Date.valueOf(LocalDate.of(2026, 12, 31));
        Date d30 = Date.valueOf(LocalDate.of(2026, 12, 30));

        // ---- V9: Party / Geo / Facility / Product (29 tables) ----
        seed("parties", "INSERT INTO parties (party_id, tenant_id, party_type_id, party_class, party_code, display_name, legal_name, preferred_currency_uom, primary_geo_id, email, extra_properties, status_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "PARTY-DLR-001", "blueforce", "PARTY_GROUP", "CHANNEL_PARTNER", "DLR-001", "NorthWest Rentals Ltd.", "NorthWest Rentals Ltd.", "CAD", "GEO-CA-AB", "dispatch@dlr001.example", "{}", "PARTY_ENABLED", ts, ts);
        seed("party_roles", "INSERT INTO party_roles (party_role_id, tenant_id, party_id, role_type_id, from_date, thru_date, status_id, created_at) VALUES (?,?,?,?,?,?,?,?)",
                "PR-DLR-001", "blueforce", "PARTY-DLR-001", "CHANNEL_PARTNER", d2026, dEnd, "ACTIVE", ts);
        seed("party_relationships", "INSERT INTO party_relationships (relationship_id, tenant_id, party_id_from, party_id_to, role_type_id_from, role_type_id_to, party_relationship_type_id, is_subcontractor, from_date, thru_date, status_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                "REL-OEM-A-DLR001", "blueforce", "PARTY-OEM-A", "PARTY-DLR-001", "OEM", "CHANNEL_PARTNER", "DISTRIBUTORSHIP", false, d2026, dEnd, "ACTIVE", ts);
        seed("contact_mechs", "INSERT INTO contact_mechs (contact_mech_id, tenant_id, owner_party_id, contact_mech_type_id, info_string, address1, city, state_province_geo_id, postal_code, country_code, area_code, contact_number, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "CM-DLR-001-DISPATCH", "blueforce", "PARTY-DLR-001", "TELECOM_NUMBER", "+1-403-555-0100", "14B Oilfield Way", "Red Deer", "GEO-CA-AB", "T4N 0A1", "CA", "403", "555-0100", ts);
        seed("party_contact_mechs", "INSERT INTO party_contact_mechs (party_contact_mech_id, tenant_id, party_id, contact_mech_id, contact_mech_purpose_type_id, from_date, thru_date, verified, allow_solicitation, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "PCM-DLR-001", "blueforce", "PARTY-DLR-001", "CM-DLR-001-DISPATCH", "PRIMARY_PHONE", d2026, null, true, false, "24x7 dispatch line", ts);
        seed("communication_events", "INSERT INTO communication_events (communication_event_id, tenant_id, communication_event_type_id, status_id, party_id_from, party_id_to, subject, content, related_entity_type, related_entity_id, datetime_started, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                "CE-2026-0001", "blueforce", "EMAIL", "SENT", "PARTY-OEM-A", "PARTY-DLR-001", "FY27 agreement notice", "Agreement renewal pack sent.", "agreements", "AGR-CA-2026-PH01", ts, ts);
        seed("geos", "INSERT INTO geos (geo_id, tenant_id, geo_type_id, geo_name, geo_code, abbreviation, created_at) VALUES (?,?,?,?,?,?,?)",
                "GEO-CA-AB", "blueforce", "PROVINCE", "Alberta", "CA-AB", "AB", ts);
        seed("geo_assocs", "INSERT INTO geo_assocs (geo_assoc_id, tenant_id, geo_id, geo_id_to, geo_assoc_type_id, created_at) VALUES (?,?,?,?,?,?)",
                "GA-CA-AB-CA", "blueforce", "GEO-CA-AB", "GEO-CA", "PARENT", ts);
        seed("geo_points", "INSERT INTO geo_points (geo_point_id, tenant_id, geo_point_type_enum_id, description, data_source_id, latitude, longitude, elevation, elevation_uom_id, information, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "GP-SITE014B", "blueforce", "SITE", "Site 14B wellpad", "GPS", new BigDecimal("56.726700"), new BigDecimal("-111.379000"), new BigDecimal("650.00"), "m", "Pad 14B", ts);
        seed("facilities", "INSERT INTO facilities (facility_id, tenant_id, facility_code, facility_type_id, owner_party_id, facility_name, geo_id, geo_point_id, status_id, created_at, updated_at, primary_contact_mech_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                "FAC-AB-REDDEER-14", "blueforce", "FAC-AB-REDDEER-14", "WAREHOUSE", "PARTY-DLR-001", "Red Deer Central Warehouse", "GEO-CA-AB", "GP-SITE014B", "ACTIVE", ts, ts, "CM-DLR-001-DISPATCH");
        seed("facility_assocs", "INSERT INTO facility_assocs (facility_assoc_id, tenant_id, facility_id, facility_id_to, facility_assoc_type_id, from_date, thru_date, sequence_num, reason, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "FA-REDDEER-VAN04", "blueforce", "FAC-AB-REDDEER-14", "FAC-AB-VAN-04", "SHIPS_TO", d2026, null, 1, "Primary van replenishment", ts);
        seed("facility_contact_mechs", "INSERT INTO facility_contact_mechs (facility_contact_mech_id, tenant_id, facility_id, contact_mech_id, contact_mech_purpose_type_id, extension, from_date, thru_date, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "FCM-REDDEER-DISPATCH", "blueforce", "FAC-AB-REDDEER-14", "CM-DLR-001-DISPATCH", "PRIMARY_DISPATCH", "100", d2026, null, "24x7 dispatch", ts);
        seed("facility_locations", "INSERT INTO facility_locations (facility_location_id, tenant_id, facility_id, location_seq_id, location_type_enum_id, area_id, aisle_id, section_id, level_id, position_id, geo_point_id, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "FL-REDDEER-BIN-A3", "blueforce", "FAC-AB-REDDEER-14", 1, "INTERNAL", "A", "A3", "01", "01", "01", "GP-SITE014B", true, ts);
        seed("facility_parties", "INSERT INTO facility_parties (facility_party_id, tenant_id, facility_id, party_id, role_type_id, from_date, thru_date, created_at) VALUES (?,?,?,?,?,?,?,?)",
                "FP-REDDEER-DLR001", "blueforce", "FAC-AB-REDDEER-14", "PARTY-DLR-001", "OWNER", d2026, null, ts);
        seed("product_categories", "INSERT INTO product_categories (product_category_id, tenant_id, product_category_code, product_category_type_id, category_name, show_in_select, created_at) VALUES (?,?,?,?,?,?,?)",
                "CAT-GENERATOR", "blueforce", "CAT-GENERATOR", "PRODUCT_CATEGORY", "Generators", true, ts);
        seed("product_category_members", "INSERT INTO product_category_members (product_category_member_id, tenant_id, product_category_id, product_id, from_date, thru_date, sequence_num, quantity, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "PCM-G100-T4F", "blueforce", "CAT-GENERATOR", "G100-T4F", d2026, null, 1, new BigDecimal("1.00"), ts);
        seed("product_contents", "INSERT INTO product_contents (product_content_id, tenant_id, product_id, data_resource_id, product_content_type_id, is_primary, from_date, thru_date, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "PC-G100-MANUAL", "blueforce", "G100-T4F", "DR-3D-BF4L", "OPERATOR_MANUAL", true, d2026, null, ts);
        seed("product_facilities", "INSERT INTO product_facilities (product_facility_id, tenant_id, product_id, facility_id, minimum_stock, reorder_quantity, days_to_ship, replenish_method_enum_id, last_inventory_count, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "PF-G100-REDDEER", "blueforce", "G100-T4F", "FAC-AB-REDDEER-14", new BigDecimal("2.00"), new BigDecimal("4.00"), 2, "MIN_MAX", dEnd, ts);
        seed("product_feature_appls", "INSERT INTO product_feature_appls (product_feature_appl_id, tenant_id, product_id, product_feature_id, product_feature_appl_type_id, from_date, thru_date, sequence_num, amount, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "PFA-G100-ARCTIC", "blueforce", "G100-T4F", "FEAT-ARCTIC-40C", "OPTIONAL", d2026, null, 1, BigDecimal.ZERO, ts);
        seed("product_features", "INSERT INTO product_features (product_feature_id, tenant_id, product_feature_code, product_feature_type_id, description, uom_id, number_specified, id_code, abbrev, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "FEAT-ARCTIC-40C", "blueforce", "FEAT-ARCTIC-40C", "OPTION", "Arctic -40C block heater package", "EA", new BigDecimal("1.00"), "ARCTIC", "ARC", ts);
        seed("product_maints", "INSERT INTO product_maints (product_maint_id, tenant_id, product_id, product_maint_seq_id, product_maint_type_id, maint_name, interval_quantity, interval_uom_id, interval_meter_type_id, repeat_count, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "PM-G100-500H", "blueforce", "G100-T4F", 1, "PREVENTIVE", "500h Oil & Filter Service", new BigDecimal("500.00"), "HRS", "ENGINE_HOURS", 1, ts);
        seed("product_prices", "INSERT INTO product_prices (product_price_id, tenant_id, product_id, product_price_type_id, product_price_purpose_id, currency_uom_id, product_store_group_id, from_date, thru_date, price, term_uom_id, tax_in_price, created_by_user_login_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "PP-G100-LIST-2026", "blueforce", "G100-T4F", "LIST_PRICE", "DEALER_NET", "CAD", "DLR-001", d2026, dEnd, new BigDecimal("52000.00"), "EA", false, "UL-P1-ADMIN", ts, ts);
        seed("good_identifications", "INSERT INTO good_identifications (ident_id, tenant_id, product_id, good_identification_type_id, id_value, created_at) VALUES (?,?,?,?,?,?)",
                "GI-G100-SKU", "blueforce", "G100-T4F", "ERP_ITEM_NO", "NS-G100-T4F", ts);
        seed("supplier_products", "INSERT INTO supplier_products (supplier_product_seq_id, tenant_id, product_id, party_id, available_from_date, available_thru_date, supplier_pref_order_id, minimum_order_quantity, quantity_uom_id, currency_uom_id, last_price, shipping_price, standard_lead_time_days, supplier_product_id, supplier_product_name, can_drop_ship) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "SP-ST44-OEMB", "blueforce", "ST-4420-12V", "PARTY-OEM-B", d2026, dEnd, 1, new BigDecimal("1.00"), "EA", "CAD", new BigDecimal("420.00"), new BigDecimal("25.00"), 5, "1G962-63012", "OEM-B Starter Motor", true);
        seedIfMissing("supplier_products", "supplier_product_seq_id", "SP-TRADE-LT20", "INSERT INTO supplier_products (supplier_product_seq_id, tenant_id, product_id, party_id, available_from_date, available_thru_date, supplier_pref_order_id, minimum_order_quantity, quantity_uom_id, currency_uom_id, last_price, shipping_price, standard_lead_time_days, supplier_product_id, supplier_product_name, can_drop_ship) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "SP-TRADE-LT20", "blueforce", "BF-LT20-LED", "PARTY-OEM-A", d2026, dEnd, 1, new BigDecimal("4.00"), "EA", "USD", new BigDecimal("14800.00"), new BigDecimal("1280.00"), 35, "OEM-A-LT20-LED", "LT20-LED 20kW Arctic Mobile Light Tower", true);
        seedIfMissing("supplier_products", "supplier_product_seq_id", "SP-TRADE-UTV800", "INSERT INTO supplier_products (supplier_product_seq_id, tenant_id, product_id, party_id, available_from_date, available_thru_date, supplier_pref_order_id, minimum_order_quantity, quantity_uom_id, currency_uom_id, last_price, shipping_price, standard_lead_time_days, supplier_product_id, supplier_product_name, can_drop_ship) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "SP-TRADE-UTV800", "blueforce", "BF-UTV-800", "PARTY-OEM-F", d2026, dEnd, 2, new BigDecimal("2.00"), "EA", "USD", new BigDecimal("9200.00"), new BigDecimal("850.00"), 28, "OEM-F-UTV-800", "UTV-800 4x4 Oilfield Utility Vehicle", true);
        seedIfMissing("supplier_products", "supplier_product_seq_id", "SP-TRADE-OTR24R", "INSERT INTO supplier_products (supplier_product_seq_id, tenant_id, product_id, party_id, available_from_date, available_thru_date, supplier_pref_order_id, minimum_order_quantity, quantity_uom_id, currency_uom_id, last_price, shipping_price, standard_lead_time_days, supplier_product_id, supplier_product_name, can_drop_ship) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "SP-TRADE-OTR24R", "blueforce", "BF-OTR-24R", "PARTY-OEM-G", d2026, dEnd, 3, new BigDecimal("10.00"), "EA", "USD", new BigDecimal("680.00"), new BigDecimal("95.00"), 18, "OEM-G-OTR-24R", "OTR-24R Heavy-Duty Mining Tire", true);
        seedIfMissing("product_prices", "product_price_id", "PP-LT20-DEALER-2026", "INSERT INTO product_prices (product_price_id, tenant_id, product_id, product_price_type_id, product_price_purpose_id, currency_uom_id, product_store_group_id, from_date, thru_date, price, term_uom_id, tax_in_price, created_by_user_login_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "PP-LT20-DEALER-2026", "blueforce", "BF-LT20-LED", "DEALER_QUOTE", "DEALER_NET", "CAD", "DLR-001", d2026, dEnd, new BigDecimal("28500.00"), "EA", false, "UL-P1-ADMIN", ts, ts);
        seedIfMissing("product_prices", "product_price_id", "PP-UTV800-DEALER-2026", "INSERT INTO product_prices (product_price_id, tenant_id, product_id, product_price_type_id, product_price_purpose_id, currency_uom_id, product_store_group_id, from_date, thru_date, price, term_uom_id, tax_in_price, created_by_user_login_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "PP-UTV800-DEALER-2026", "blueforce", "BF-UTV-800", "DEALER_QUOTE", "DEALER_NET", "CAD", "DLR-001", d2026, dEnd, new BigDecimal("18900.00"), "EA", false, "UL-P1-ADMIN", ts, ts);
        seedIfMissing("product_prices", "product_price_id", "PP-OTR24R-DEALER-2026", "INSERT INTO product_prices (product_price_id, tenant_id, product_id, product_price_type_id, product_price_purpose_id, currency_uom_id, product_store_group_id, from_date, thru_date, price, term_uom_id, tax_in_price, created_by_user_login_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "PP-OTR24R-DEALER-2026", "blueforce", "BF-OTR-24R", "DEALER_QUOTE", "DEALER_NET", "CAD", "DLR-001", d2026, dEnd, new BigDecimal("1450.00"), "EA", false, "UL-P1-ADMIN", ts, ts);
        seed("lots", "INSERT INTO lots (lot_id, tenant_id, lot_code, product_id, supplier_party_id, quantity, creation_date, expiration_date, recall_status, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "LOT-CANON-001", "blueforce", "LOT-CANON-001", "ST-4420-12V", "PARTY-OEM-B", new BigDecimal("18.00"), d2026, Date.valueOf("2028-07-01"), "CLEAR", "FSB-2026-014 lot pending recall", ts);
        seed("document_number_generators", "INSERT INTO document_number_generators (generator_id, tenant_id, generator_code, prefix, date_format, time_zone_id, sequence_length, last_generated_date, current_sequence, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "DNG-INVOICE", "blueforce", "INVOICE", "INV", "YYYYMM", "America/Edmonton", 4, dEnd, 1042, ts);
        seed("uom_conversions_dated", "INSERT INTO uom_conversions_dated (conversion_id, tenant_id, uom_id, uom_id_to, from_date, thru_date, conversion_factor, created_at) VALUES (?,?,?,?,?,?,?,?)",
                "UC-USD-CAD-20261230", "blueforce", "USD", "CAD", d30, Date.valueOf("2027-01-02"), new BigDecimal("1.385000"), ts);
        seed("integration_import_batches", "INSERT INTO integration_import_batches (batch_id, tenant_id, source_system, import_domain, status_id, total_rows, valid_rows, error_rows, idempotency_key, created_by_user_login_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "IIB-2026-001", "blueforce", "NETSUITE", "SETTLEMENT", "COMPLETED", 12, 10, 2, "IDEM-IMP-001", "UL-P1-ADMIN", ts);
        seed("integration_staging_rows", "INSERT INTO integration_staging_rows (staging_row_id, tenant_id, batch_id, row_number, external_row_key, raw_payload_json, normalized_payload_json, validation_status, error_messages_json, committed_entity_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "ISR-2026-001", "blueforce", "IIB-2026-001", 1, "ROW-1", "{}", "{}", "VALID", "[]", "CM-2026-4418", ts);

        // ---- V10: Asset / Agreement / Claim / WorkEffort / Return / Shipment / Inventory (36 tables) ----
        seed("fixed_asset_geo_points", "INSERT INTO fixed_asset_geo_points (fixed_asset_geo_point_id, tenant_id, fixed_asset_id, geo_point_id, from_date, thru_date, recorded_by_party_id, created_at) VALUES (?,?,?,?,?,?,?,?)",
                "FAGP-88412", "blueforce", "BF-G100-2024-88412", "GP-SITE014B", d2026, null, "PARTY-DLR-001", ts);
        seed("fixed_asset_idents", "INSERT INTO fixed_asset_idents (ident_id, tenant_id, fixed_asset_id, fixed_asset_ident_type_id, id_value, created_at) VALUES (?,?,?,?,?,?)",
                "FAI-88412-SN", "blueforce", "BF-G100-2024-88412", "SERIAL_NUMBER", "BF-G100-2024-88412", ts);
        seed("fixed_asset_maints", "INSERT INTO fixed_asset_maints (maint_id, tenant_id, fixed_asset_id, maint_hist_seq_id, servicing_party_id, product_maint_type_id, product_maint_seq_id, schedule_work_effort_id, status_id, interval_meter_type_id, interval_quantity, interval_uom_id, actual_meter_reading, performed_at, performed_by_party_id, recorded_by_user_login_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "FAM-2026-0612", "blueforce", "BF-G100-2024-88412", 1, "PARTY-DLR-001", "PREVENTIVE", 1, "WE-2026-0891", "COMPLETED", "ENGINE_HOURS", new BigDecimal("500.00"), "HRS", new BigDecimal("1502.00"), ts, "PARTY-DLR-001", "UL-P6-SUB-01", ts);
        seed("fixed_asset_meters", "INSERT INTO fixed_asset_meters (meter_reading_id, tenant_id, fixed_asset_id, product_meter_type_id, client_submission_id, meter_value, reading_source, ocr_confidence, maint_hist_seq_id, evidence_data_resource_id, recorded_by_user_login_id, reading_date) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                "FAMR-2026-0612", "blueforce", "BF-G100-2024-88412", "ENGINE_HOURS", "SUB-METER-001", new BigDecimal("1842.40"), "GPS_TELEMETRY", new BigDecimal("0.9940"), 1, "DR-PHOTO-0891", "UL-P6-SUB-01", ts);
        seed("fixed_asset_registrations", "INSERT INTO fixed_asset_registrations (fixed_asset_registration_id, tenant_id, fixed_asset_id, registration_type_id, from_date, thru_date, registration_date, registration_number, license_number, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "FAR-2026-1201", "blueforce", "BF-G100-2024-88412", "RESALE", d30, null, d30, "REG-2026-1201", "PLT-88412", ts);
        seed("party_fixed_asset_assignments", "INSERT INTO party_fixed_asset_assignments (party_fixed_asset_assignment_id, tenant_id, party_id, role_type_id, fixed_asset_id, from_date, thru_date, allocated_date, status_id, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "PFAA-88412-DLR001", "blueforce", "PARTY-DLR-001", "CUSTODIAN", "BF-G100-2024-88412", d2026, null, d2026, "ACTIVE", "Custodian assignment", ts);
        seed("asset_warranty_coverages", "INSERT INTO asset_warranty_coverages (coverage_id, tenant_id, fixed_asset_id, template_id, coverage_scope, effective_start_date, expires_at_date, max_engine_hours, policy_snapshot_json, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "AWC-88412-24M", "blueforce", "BF-G100-2024-88412", "TPL-OILFIELD-ARCTIC-24M-2000H", "STANDARD_24M_2000H", d2026, dEnd, new BigDecimal("2000.00"), "{}", ts);
        seed("agreements", "INSERT INTO agreements (agreement_id, tenant_id, agreement_code, agreement_type_id, party_id_from, party_id_to, role_type_id_from, role_type_id_to, exclusivity_type, currency_uom_id, status_id, from_date, thru_date, row_version, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "AGR-CA-2026-PH01", "blueforce", "AGR-CA-2026-PH01", "DISTRIBUTION_AGREEMENT", "PARTY-OEM-A", "PARTY-DLR-001", "OEM", "DEALER", "EXCLUSIVE", "CAD", "ACTIVE", d2026, dEnd, 4, ts);
        seed("agreement_terms", "INSERT INTO agreement_terms (agreement_term_id, tenant_id, version_id, term_type_id, term_code, description, min_value, max_value, min_quantity, term_value, text_value, term_payload_json, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "AGRT-2026-001", "blueforce", "AGR-CA-2026-DLR001-V2", "REBATE", "T2_GOLD_4PCT", "Tier-2 volume rebate", new BigDecimal("750000.00"), new BigDecimal("1500000.00"), 10, new BigDecimal("4.00"), "T2", "{}", ts);
        seed("agreement_geographical_appls", "INSERT INTO agreement_geographical_appls (appl_id, tenant_id, version_id, geo_id, created_at) VALUES (?,?,?,?,?)",
                "AGGA-2026-001", "blueforce", "AGR-CA-2026-DLR001-V2", "GEO-CA-AB", ts);
        seed("agreement_product_appls", "INSERT INTO agreement_product_appls (agreement_product_appl_id, tenant_id, version_id, product_id, price, currency_uom_id, qualifies_for_rebate, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "AGPA-2026-001", "blueforce", "AGR-CA-2026-DLR001-V2", "G100-T4F", new BigDecimal("42500.00"), "CAD", true, "Anchor SKU", ts);
        seed("annual_quotas", "INSERT INTO annual_quotas (quota_id, tenant_id, agreement_id, channel_party_id, period_label, period_start, period_end, minimum_target_amount, minimum_target_units, minimum_parts_stock_amount, current_parts_stock_amount, ytd_qualifying_amount, ytd_qualifying_units, current_tier_term_id, status_id, cure_deadline) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "AQ-2026-DLR001", "blueforce", "AGR-CA-2026-PH01", "PARTY-DLR-001", "FY2026", d2026, dEnd, new BigDecimal("1800000.00"), 20, new BigDecimal("75000.00"), new BigDecimal("82000.00"), new BigDecimal("1420000.00"), 16, "T2_GOLD_4PCT", "ACTIVE", Date.valueOf("2027-01-31"));
        seed("warranty_policy_templates", "INSERT INTO warranty_policy_templates (template_id, tenant_id, policy_code, duration_months, max_engine_hours, stock_grace_months, wear_exclusion_json, pass_through_oems_json, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "TPL-OILFIELD-ARCTIC-24M-2000H", "blueforce", "TPL-OILFIELD-ARCTIC-24M-2000H", 24, 2000, 6, "[]", "[]", ts);
        seed("claim_adjudication_overrides", "INSERT INTO claim_adjudication_overrides (override_id, tenant_id, claim_id, base_amount, override_delta, reason_code, policy_ref, justification_note, requires_second_signoff, approved_by_user_login_id, second_approved_by_user_login_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                "OVR-2026-0891", "blueforce", "WC-2026-0891", new BigDecimal("487.50"), new BigDecimal("142.50"), "EX_COLD_WEATHER", "EX_COLD_WEATHER", "Cold weather override", true, "UL-P1-ADMIN", "UL-P10-DIRECTOR", ts);
        seed("claim_assocs", "INSERT INTO claim_assocs (claim_assoc_id, tenant_id, claim_id_from, claim_id_to, claim_assoc_type_id, notes, created_by_user_login_id, created_at) VALUES (?,?,?,?,?,?,?,?)",
                "CA-2026-001", "blueforce", "WC-2026-0891", "WC-2026-0891-RMA", "PROXY_UPSTREAM_OF", "RMA linkage", "UL-P5-DCHEN", ts);
        seed("claim_contents", "INSERT INTO claim_contents (claim_content_id, tenant_id, claim_id, data_resource_id, client_submission_id, evidence_type, ocr_extracted_json, ocr_confidence, uploaded_by_user_login_id, uploaded_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "CC-2026-001", "blueforce", "WC-2026-0891", "DR-PHOTO-0891", "SUB-PH-2026-0891", "HOUR_METER_PHOTO", "{\"hours\":1842.4}", new BigDecimal("0.9940"), "UL-P6-SUB-01", ts);
        seed("work_efforts", "INSERT INTO work_efforts (work_effort_id, tenant_id, work_effort_code, work_effort_type_id, current_status_id, work_effort_name, description, servicing_party_id, fixed_asset_id, facility_id, estimated_start_date, estimated_completion_date, estimated_milli_seconds, actual_milli_seconds, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "WE-2026-0891", "blueforce", "WE-2026-0891", "FIELD_REPAIR", "IN_PROGRESS", "Replace AVR module", "Field repair work effort", "PARTY-DLR-001", "BF-G100-2024-88412", "FAC-AB-REDDEER-14", d30, dEnd, 3600000L, 1800000L, ts);
        seed("work_effort_good_standards", "INSERT INTO work_effort_good_standards (work_effort_good_standard_id, tenant_id, work_effort_id, product_id, work_effort_good_std_type_id, from_date, thru_date, status_id, estimated_quantity, estimated_cost, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "WEGS-2026-001", "blueforce", "WE-2026-0891", "ST-4420-12V", "PART", d30, null, "PLANNED", new BigDecimal("1.00"), new BigDecimal("420.00"), ts);
        seed("work_effort_party_assignments", "INSERT INTO work_effort_party_assignments (work_effort_party_assignment_id, tenant_id, work_effort_id, party_id, role_type_id, from_date, thru_date, assigned_by_user_login_id, status_id, status_date_time, facility_id, availability_status_id, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "WEPA-2026-0891-SUB09", "blueforce", "WE-2026-0891", "PARTY-SUB-09", "SUBCONTRACTOR", d30, Date.valueOf("2027-01-02"), "UL-P5-DCHEN", "ASSIGNED_SCOPED", ts, "FAC-AB-REDDEER-14", "AVAILABLE", "Scoped single-unit assignment", ts);
        seed("work_effort_statuses", "INSERT INTO work_effort_statuses (work_effort_status_id, tenant_id, work_effort_id, status_id, status_datetime, set_by_user_login_id, reason, created_at) VALUES (?,?,?,?,?,?,?,?)",
                "WES-2026-0891-01", "blueforce", "WE-2026-0891", "IN_PROGRESS", ts, "UL-P5-DCHEN", "Started", ts);
        seed("time_entries", "INSERT INTO time_entries (time_entry_id, tenant_id, work_effort_id, party_id, rate_type_id, from_date, thru_date, hours, comments, client_submission_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "TE-2026-0891-01", "blueforce", "WE-2026-0891", "PARTY-P6-MJONES", "STANDARD", ts, ts, new BigDecimal("1.50"), "On-site diagnostics", "SUB-TE-001", ts);
        seed("cust_request_parties", "INSERT INTO cust_request_parties (cust_request_party_id, tenant_id, claim_id, party_id, role_type_id, from_date, thru_date, created_at) VALUES (?,?,?,?,?,?,?,?)",
                "CRP-2026-0891-P1", "blueforce", "WC-2026-0891", "PARTY-P1-EVANCE", "ADJUDICATOR", d2026, null, ts);
        seed("cust_request_statuses", "INSERT INTO cust_request_statuses (cust_request_status_id, tenant_id, claim_id, status_id, status_date, change_by_user_login_id, reason_code, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "CRS-2026-0891-01", "blueforce", "WC-2026-0891", "PENDING_REVIEW", ts, "UL-P1-ADMIN", "SUBMITTED", "Awaiting adjudication", ts);
        seed("return_headers", "INSERT INTO return_headers (return_id, tenant_id, return_number, return_header_type_id, claim_id, from_party_id, to_party_id, destination_facility_id, status_id, tracking_no, rma_due_date, currency_uom_id, created_by_user_login_id, row_version, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "RMA-2026-0318", "blueforce", "RMA-2026-0318", "CUSTOMER_RETURN", "WC-2026-0891", "PARTY-DLR-001", "PARTY-OEM-A", "FAC-OEM-RMA-EDM", "IN_TRANSIT", "1Z999AA101", Date.valueOf("2027-01-15"), "CAD", "UL-P5-DCHEN", 1, ts);
        seed("return_items", "INSERT INTO return_items (return_item_id, tenant_id, return_id, product_id, return_reason_id, return_type_id, return_quantity, received_quantity, inspection_status, inspected_by_party_id, recorded_by_user_login_id, notes, row_version, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "RMA-ITEM-0318-01", "blueforce", "RMA-2026-0318", "ST-4420-12V", "DEFECTIVE", "RETURN", new BigDecimal("1.00"), BigDecimal.ZERO, "PENDING", "PARTY-P11-LAB", "UL-P11-LAB", "Core return", 1, ts);
        seed("return_statuses", "INSERT INTO return_statuses (return_status_id, tenant_id, return_id, return_item_id, status_id, change_by_user_login_id, status_datetime, notes) VALUES (?,?,?,?,?,?,?,?)",
                "RMA-STAT-0318-01", "blueforce", "RMA-2026-0318", "RMA-ITEM-0318-01", "IN_TRANSIT", "UL-P5-DCHEN", ts, "Shipped to QA lab");
        seed("shipments", "INSERT INTO shipments (shipment_id, tenant_id, shipment_number, shipment_type_id, status_id, primary_return_id, origin_facility_id, destination_facility_id, from_party_id, to_party_id, estimated_ship_date, estimated_arrival_date, currency_uom_id, row_version, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "SHP-2026-4418", "blueforce", "SHP-2026-4418", "RMA_RETURN", "IN_TRANSIT", "RMA-2026-0318", "FAC-AB-REDDEER-14", "FAC-OEM-RMA-EDM", "PARTY-DLR-001", "PARTY-OEM-A", d30, Date.valueOf("2027-01-02"), "CAD", 1, ts, ts);
        seed("shipment_items", "INSERT INTO shipment_items (shipment_item_id, tenant_id, shipment_id, shipment_item_seq_id, product_id, quantity, lot_id, shipment_content_description, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "SHPI-4418-01", "blueforce", "SHP-2026-4418", 1, "ST-4420-12V", new BigDecimal("1.00"), "LOT-CANON-001", "RMA return item", ts);
        seed("shipment_receipts", "INSERT INTO shipment_receipts (receipt_id, tenant_id, inventory_item_id, product_id, return_id, return_item_id, shipment_id, shipment_item_id, facility_id, lot_id, location_seq_id, received_by_party_id, recorded_by_user_login_id, datetime_received, item_description) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "SHPR-2026-4418-01", "blueforce", "INV-DLR001-ST44", "ST-4420-12V", "RMA-2026-0318", "RMA-ITEM-0318-01", "SHP-2026-4418", "SHPI-4418-01", "FAC-OEM-RMA-EDM", "LOT-CANON-001", 1, "PARTY-OEM-A", "UL-P11-LAB", ts, "RMA receipt");
        seed("shipment_route_segments", "INSERT INTO shipment_route_segments (shipment_route_segment_id, tenant_id, shipment_id, route_segment_seq_id, origin_facility_id, dest_facility_id, carrier_party_id, shipment_method_type_id, tracking_id_number, actual_start_date, billing_weight, actual_transport_cost, currency_uom_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "SHPRS-4418-01", "blueforce", "SHP-2026-4418", 1, "FAC-AB-REDDEER-14", "FAC-OEM-RMA-EDM", "PARTY-UPS", "GROUND", "1Z999AA101", ts, new BigDecimal("12.50"), new BigDecimal("86.00"), "CAD", ts);
        seed("shipment_statuses", "INSERT INTO shipment_statuses (shipment_status_id, tenant_id, shipment_id, status_id, status_date, change_by_user_login_id, notes) VALUES (?,?,?,?,?,?,?)",
                "SHPST-4418-01", "blueforce", "SHP-2026-4418", "IN_TRANSIT", ts, "UL-P5-DCHEN", "Picked up");
        seed("inventory_item_details", "INSERT INTO inventory_item_details (inventory_item_detail_id, tenant_id, inventory_item_id, inventory_item_detail_seq_id, effective_date, quantity_on_hand_diff, available_to_promise_diff, unit_cost, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "IID-9041", "blueforce", "INV-DLR001-ST44", 1, ts, new BigDecimal("4.00"), new BigDecimal("4.00"), new BigDecimal("420.00"), ts);
        seed("inventory_item_variances", "INSERT INTO inventory_item_variances (inventory_item_variance_id, tenant_id, physical_inventory_id, inventory_item_id, variance_reason_id, available_to_promise_var, quantity_on_hand_var, comments, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "IIV-2026-1201", "blueforce", "PI-2026-Q4-PH01", "INV-DLR001-CTRL", "SHRINKAGE", new BigDecimal("-1.00"), new BigDecimal("-1.00"), "Cycle count", ts);
        seed("item_issuances", "INSERT INTO item_issuances (item_issuance_id, tenant_id, inventory_item_id, fixed_asset_id, maint_hist_seq_id, work_effort_id, issued_date_time, issued_by_user_login_id, quantity, cancel_quantity, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                "ISS-2026-0891", "blueforce", "INV-DLR001-ST44", "BF-G100-2024-88412", 1, "WE-2026-0891", ts, "UL-P6-SUB-01", new BigDecimal("1.00"), BigDecimal.ZERO, "Field service parts", ts);
        seed("physical_inventories", "INSERT INTO physical_inventories (physical_inventory_id, tenant_id, physical_inventory_code, facility_id, physical_inventory_date, party_id, general_comments, created_at) VALUES (?,?,?,?,?,?,?,?)",
                "PI-2026-Q4-PH01", "blueforce", "PI-2026-Q4-PH01", "FAC-AB-REDDEER-14", dEnd, "PARTY-DLR-001", "Q4 cycle count", ts);
        seed("erp_sync_outbox", "INSERT INTO erp_sync_outbox (outbox_id, tenant_id, settlement_doc_id, erp_target, sync_status, attempt_count, erp_reconciled_amount, discrepancy_amount, last_error_message, row_version, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                "ESO-2026-8839", "blueforce", "CM-2026-8839", "NETSUITE", "RETRYABLE", 5, BigDecimal.ZERO, BigDecimal.ZERO, "HTTP 503 timeout", 2, ts, ts);

        // ---- V11: Telemetry / Trade / Agency / Governance (12 tables) ----
        seed("identity_masking_policies", "INSERT INTO identity_masking_policies (policy_id, tenant_id, viewer_role_code, mask_downstream_party, mask_upstream_party, mask_gps_location, allow_telemetry_hours_and_dtc, require_media_redaction, disable_house_account_carveout, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "IMP-2026-BLUEFORCE", "blueforce", "DEFAULT", true, true, true, true, true, true, ts);
        seed("ocean_shipments", "INSERT INTO ocean_shipments (ocean_shipment_id, tenant_id, order_id, bill_of_lading_no, container_no, port_of_loading, port_of_discharge, customs_status_id, minted_asset_count, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "OSHP-2026-001", "blueforce", "PO-2026-CN-041", "BL-2026-88412", "MSCU-774120-9", "Shanghai", "Vancouver", "CUSTOMS_HOLD", 0, ts);
        seed("order_payment_milestones", "INSERT INTO order_payment_milestones (milestone_id, tenant_id, order_id, step_seq, milestone_code, amount, currency_uom_id, status_id, settled_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "OPM-2026-001", "blueforce", "PO-2026-CN-041", 2, "MILESTONE_DEPOSIT", new BigDecimal("42500.00"), "CAD", "PENDING", null);
        seed("party_external_aliases", "INSERT INTO party_external_aliases (party_external_alias_id, tenant_id, internal_party_id, audience_scope, alias_code, created_at) VALUES (?,?,?,?,?,?)",
                "PEA-DLR001-DEFAULT", "blueforce", "PARTY-DLR-001", "DEFAULT", "DLR-001", ts);
        seed("product_line_module_profiles", "INSERT INTO product_line_module_profiles (profile_id, tenant_id, product_category_id, profile_code, enabled_modules, requires_gps_hours, requires_pdi, updated_at) VALUES (?,?,?,?,?,?,?,?)",
                "PLMP-TIRE-MINIMAL", "blueforce", "CAT-GENERATOR", "tire_minimal", "{\"gpsTelemetry\":false,\"mobileOffline\":false}", false, false, ts);
        seed("telematics_devices", "INSERT INTO telematics_devices (telematics_device_id, tenant_id, fixed_asset_id, owner_party_id, imei_or_esn, provider_code, status_id, heartbeat_stale_after_hours, last_heartbeat_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "TD-G100-88412", "blueforce", "BF-G100-2024-88412", "PARTY-DLR-001", "358000000000001", "OEM-D-IOT", "ACTIVE", 72, ts, ts);
        seed("telematics_snapshots", "INSERT INTO telematics_snapshots (snapshot_id, tenant_id, fixed_asset_id, recorded_at, latitude, longitude, engine_hours, battery_voltage, fuel_level_pct, online_status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "TS-2026-0001", "blueforce", "BF-G100-2024-88412", ts, new BigDecimal("56.726700"), new BigDecimal("-111.379000"), new BigDecimal("1842.40"), new BigDecimal("23.80"), new BigDecimal("62.00"), "ALARM", ts);
        seed("tenant_module_entitlements", "INSERT INTO tenant_module_entitlements (entitlement_id, tenant_id, module_code, enabled, config_jsonb, updated_by, updated_at) VALUES (?,?,?,?,?,?,?)",
                "TME-BLUEFORCE-gpsTelemetry", "blueforce", "gpsTelemetry", true, "{}", "UL-P9-ADMIN", ts);
        seed("trade_order_links", "INSERT INTO trade_order_links (link_id, tenant_id, source_order_id, target_order_id, link_type_id, allocated_qty, min_gross_margin_pct, created_at) VALUES (?,?,?,?,?,?,?,?)",
                "TOL-2026-001", "blueforce", "PO-2026-CN-041", "SO-2026-CA-088", "SPLIT_ALLOCATION", new BigDecimal("12.00"), new BigDecimal("18.50"), ts);
        seed("trade_rfqs", "INSERT INTO trade_rfqs (rfq_id, tenant_id, from_party_id, to_party_id, product_id, quantity, currency_uom_id, quoted_unit_amount, status_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
                "RFQ-CA-2026-019", "blueforce", "PARTY-DLR-001", "PARTY-OEM-A", "G100-T4F", new BigDecimal("12.00"), "CAD", new BigDecimal("42500.00"), "OPEN", ts);
        seed("upstream_warranty_submissions", "INSERT INTO upstream_warranty_submissions (submission_id, tenant_id, downstream_claim_id, upstream_claim_id, principal_party_id, target_oem_party_id, masked_dealer_code, masked_site_code, meter_source, submitted_hours, upstream_status_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                "UP-WC-2026-0891", "blueforce", "WC-2026-0891", "UP-WC-2026-0891", "ORG-BLUEFORCE", "PARTY-OEM-A", "DLR-MASKED-001", "SITE-MASKED-014B", "GPS_TELEMETRY", new BigDecimal("1842.40"), "PENDING_OEM_REVIEW", ts);
        seed("platform_support_elevations", "INSERT INTO platform_support_elevations (elevation_id, tenant_id, ops_user_login_id, target_tenant_id, support_ticket_code, approved_by_tenant_admin_id, access_mode, reason_summary, granted_at, expires_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                "ELEV-TICKET-2026-0412", "blueforce", "UL-OPS-01", "blueforce", "TICKET-2026-0412", "UL-P9-ADMIN", "READ_ONLY_AUDIT", "Tenant troubleshooting", ts, ts30, ts);

        // ---- Existing canonical tables that may be empty on a fresh database ----
        seed("rule_evaluation_logs", "INSERT INTO rule_evaluation_logs (eval_id, tenant_id, domain_type, aggregate_ref, agreement_no, schema_version, verdict, approval_tier_required, base_approved_cad, override_delta_cad, total_approved_cad, trace_json, evaluated_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                "EVAL-R-SEED-001", "distributor_b", "WARRANTY", "WC-2026-SEED-001", "AGR-CA-2026-DLR001", "1.1.0", "REVIEW_REQUIRED", "P1_HUMAN", new BigDecimal("487.50"), new BigDecimal("142.50"), new BigDecimal("630.00"), "[]", "p1", ts);
        seed("inventory_transfers", "INSERT INTO inventory_transfers (transfer_id, tenant_id, inv_item_id, from_facility_code, to_facility_code, quantity, status, notes, updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "XFER-2026-0912", "blueforce", "INV-DLR001-ST44", "FAC-AB-REDDEER-14", "FAC-AB-VAN-04", new BigDecimal("2.00"), "IXF_COMPLETE", "Seed transfer", ts);
        seed("media_redaction_records", "INSERT INTO media_redaction_records (redaction_id, tenant_id, source_resource_id, redacted_resource_id, exif_stripped, blur_regions_json, status, redacted_by, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
                "RED-SEED-001", "blueforce", "DR-PHOTO-0891", "DR-RED-SEED-001", true, "[{\"label\":\"DEALER_LOGO\",\"x\":10,\"y\":10,\"w\":120,\"h\":40}]", "EXIF_STRIPPED", "p6", ts);
    }

    private void seed(String table, String insertSql, Object... args) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM " + table, Integer.class);
        if (count != null && count > 0) {
            return;
        }
        jdbc.update(insertSql, args);
    }

    private void seedIfMissing(String table, String pkCol, String pkVal, String insertSql, Object... args) {
        Integer count = jdbc.queryForObject("SELECT COUNT(*) FROM " + table + " WHERE " + pkCol + " = ?", Integer.class, pkVal);
        if (count != null && count > 0) {
            return;
        }
        jdbc.update(insertSql, args);
    }
}
