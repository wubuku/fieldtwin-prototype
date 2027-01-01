-- ============================================================================
-- FieldTwin Flyway V11 (Wave 10): Canonical V6 Telemetry / Trade / Agency /
-- Governance (12 canonical tables)
-- ============================================================================

CREATE TABLE identity_masking_policies (
    policy_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    viewer_role_code VARCHAR(32) NOT NULL,
    mask_downstream_party BOOLEAN NOT NULL,
    mask_upstream_party BOOLEAN NOT NULL,
    mask_gps_location BOOLEAN NOT NULL,
    allow_telemetry_hours_and_dtc BOOLEAN NOT NULL,
    require_media_redaction BOOLEAN NOT NULL,
    disable_house_account_carveout BOOLEAN NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE ocean_shipments (
    ocean_shipment_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    order_id VARCHAR(64) NOT NULL,
    bill_of_lading_no VARCHAR(64) NOT NULL,
    container_no VARCHAR(64),
    port_of_loading VARCHAR(64),
    port_of_discharge VARCHAR(64),
    customs_status_id VARCHAR(32) NOT NULL,
    minted_asset_count INTEGER NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE order_payment_milestones (
    milestone_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    order_id VARCHAR(64) NOT NULL,
    step_seq INTEGER NOT NULL,
    milestone_code VARCHAR(64) NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    currency_uom_id VARCHAR(8) NOT NULL,
    status_id VARCHAR(32) NOT NULL,
    settled_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE party_external_aliases (
    party_external_alias_id VARCHAR(128) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    internal_party_id VARCHAR(64) NOT NULL,
    audience_scope VARCHAR(32) NOT NULL,
    alias_code VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_line_module_profiles (
    profile_id VARCHAR(128) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_category_id VARCHAR(64) NOT NULL,
    profile_code VARCHAR(64) NOT NULL,
    enabled_modules TEXT,
    requires_gps_hours BOOLEAN NOT NULL,
    requires_pdi BOOLEAN NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE telematics_devices (
    telematics_device_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64) NOT NULL,
    owner_party_id VARCHAR(64),
    imei_or_esn VARCHAR(64) NOT NULL,
    provider_code VARCHAR(64),
    status_id VARCHAR(32) NOT NULL,
    heartbeat_stale_after_hours INTEGER NOT NULL,
    last_heartbeat_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE telematics_snapshots (
    snapshot_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    fixed_asset_id VARCHAR(64) NOT NULL,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL,
    latitude NUMERIC(10, 6),
    longitude NUMERIC(10, 6),
    engine_hours NUMERIC(12, 2) NOT NULL,
    battery_voltage NUMERIC(8, 2),
    fuel_level_pct NUMERIC(5, 2),
    online_status VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE tenant_module_entitlements (
    entitlement_id VARCHAR(128) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    module_code VARCHAR(64) NOT NULL,
    enabled BOOLEAN NOT NULL,
    config_jsonb TEXT,
    updated_by VARCHAR(64),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE trade_order_links (
    link_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    source_order_id VARCHAR(64) NOT NULL,
    target_order_id VARCHAR(64) NOT NULL,
    link_type_id VARCHAR(32) NOT NULL,
    allocated_qty NUMERIC(12, 2) NOT NULL,
    min_gross_margin_pct NUMERIC(6, 2),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE trade_rfqs (
    rfq_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    from_party_id VARCHAR(64) NOT NULL,
    to_party_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    quantity NUMERIC(12, 2) NOT NULL,
    currency_uom_id VARCHAR(8) NOT NULL,
    quoted_unit_amount NUMERIC(14, 2),
    status_id VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE upstream_warranty_submissions (
    submission_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    downstream_claim_id VARCHAR(64) NOT NULL,
    upstream_claim_id VARCHAR(64),
    principal_party_id VARCHAR(64),
    target_oem_party_id VARCHAR(64),
    masked_dealer_code VARCHAR(32),
    masked_site_code VARCHAR(32),
    meter_source VARCHAR(32),
    submitted_hours NUMERIC(12, 2),
    upstream_status_id VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE platform_support_elevations (
    elevation_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    ops_user_login_id VARCHAR(64) NOT NULL,
    target_tenant_id VARCHAR(64) NOT NULL,
    support_ticket_code VARCHAR(64) NOT NULL,
    approved_by_tenant_admin_id VARCHAR(64),
    access_mode VARCHAR(32) NOT NULL,
    reason_summary VARCHAR(300),
    granted_at TIMESTAMP WITH TIME ZONE NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE,
    revoked_by_user_login_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
