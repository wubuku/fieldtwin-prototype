-- ============================================================================
-- FieldTwin PostgreSQL 16 Wave 10 RLS (V11.1):
-- Enable ENABLE + FORCE ROW LEVEL SECURITY and tenant_isolation policies on
-- all 77 newly added canonical tables (tenant_id scoped, platform_ops bypass).
-- ============================================================================

DO $$
DECLARE
    tbl text;
    canonical_tables text[] := ARRAY[
        'agreement_geographical_appls',
        'agreement_product_appls',
        'agreement_terms',
        'agreements',
        'annual_quotas',
        'asset_warranty_coverages',
        'claim_adjudication_overrides',
        'claim_assocs',
        'claim_contents',
        'communication_events',
        'contact_mechs',
        'cust_request_parties',
        'cust_request_statuses',
        'document_number_generators',
        'erp_sync_outbox',
        'facilities',
        'facility_assocs',
        'facility_contact_mechs',
        'facility_locations',
        'facility_parties',
        'fixed_asset_geo_points',
        'fixed_asset_idents',
        'fixed_asset_maints',
        'fixed_asset_meters',
        'fixed_asset_registrations',
        'geo_assocs',
        'geo_points',
        'geos',
        'good_identifications',
        'identity_masking_policies',
        'integration_import_batches',
        'integration_staging_rows',
        'inventory_item_details',
        'inventory_item_variances',
        'item_issuances',
        'lots',
        'ocean_shipments',
        'order_payment_milestones',
        'parties',
        'party_contact_mechs',
        'party_external_aliases',
        'party_fixed_asset_assignments',
        'party_relationships',
        'party_roles',
        'physical_inventories',
        'platform_support_elevations',
        'product_categories',
        'product_category_members',
        'product_contents',
        'product_facilities',
        'product_feature_appls',
        'product_features',
        'product_line_module_profiles',
        'product_maints',
        'product_prices',
        'return_headers',
        'return_items',
        'return_statuses',
        'shipment_items',
        'shipment_receipts',
        'shipment_route_segments',
        'shipment_statuses',
        'shipments',
        'supplier_products',
        'telematics_devices',
        'telematics_snapshots',
        'tenant_module_entitlements',
        'time_entries',
        'trade_order_links',
        'trade_rfqs',
        'uom_conversions_dated',
        'upstream_warranty_submissions',
        'warranty_policy_templates',
        'work_effort_good_standards',
        'work_effort_party_assignments',
        'work_effort_statuses',
        'work_efforts'
    ];
BEGIN
    FOREACH tbl IN ARRAY canonical_tables LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tbl);
        EXECUTE format(
            'CREATE POLICY tenant_isolation ON %I USING ('
            || 'COALESCE(current_setting(''app.current_tenant'', true), '''') = '''' '
            || 'OR tenant_id = current_setting(''app.current_tenant'', true) '
            || 'OR COALESCE(current_setting(''app.current_role'', true), '''') = ''platform_ops'')',
            tbl
        );
    END LOOP;
END
$$;
