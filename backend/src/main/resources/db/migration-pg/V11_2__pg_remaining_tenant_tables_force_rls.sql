-- ============================================================================
-- FieldTwin PostgreSQL 16 Wave 10 RLS completion (V11.2):
-- Enable ENABLE + FORCE ROW LEVEL SECURITY and tenant_isolation policies on the
-- remaining 20 canonical V6 tables that carry a tenant_id column.
-- Combined with V6_1 (fixed_assets, warranty_claims, settlement_documents) and
-- V11_1 (77 new canonical tables), all 100/100 planned canonical tables are
-- covered by kernel-level FORCE RLS with platform_bypass / platform_ops escape.
-- ============================================================================

DO $$
DECLARE
    tbl text;
    remaining_tables text[] := ARRAY[
        'agent_runs',
        'agreement_versions',
        'claim_line_items',
        'data_resource_blobs',
        'data_resources',
        'inventory_items',
        'inventory_transfers',
        'media_redaction_records',
        'party_identifications',
        'platform_user_tenant_bindings',
        'product_assocs',
        'products',
        'rule_evaluation_logs',
        'sales_transactions',
        'standard_repair_times',
        'telematics_alarms',
        'tenants',
        'trade_orders',
        'user_login_security_groups',
        'user_logins'
    ];
BEGIN
    FOREACH tbl IN ARRAY remaining_tables LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', tbl);
        EXECUTE format(
            'CREATE POLICY tenant_isolation ON %I USING ('
            || 'LOWER(COALESCE(current_setting(''app.platform_bypass'', true), '''')) IN (''true'', ''1'', ''on'', ''yes'') '
            || 'OR COALESCE(current_setting(''app.current_role'', true), '''') = ''platform_ops'' '
            || 'OR tenant_id = NULLIF(current_setting(''app.current_tenant_id'', true), '''') '
            || 'OR tenant_id = NULLIF(current_setting(''app.current_tenant'', true), '''') '
            || 'OR tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''') '
            || 'OR ('
            || 'NULLIF(current_setting(''app.current_tenant_id'', true), '''') IS NULL '
            || 'AND NULLIF(current_setting(''app.current_tenant'', true), '''') IS NULL '
            || 'AND NULLIF(current_setting(''app.tenant_id'', true), '''') IS NULL'
            || '))',
            tbl
        );
    END LOOP;
END
$$;
