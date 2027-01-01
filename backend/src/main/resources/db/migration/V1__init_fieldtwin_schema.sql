-- FieldTwin Core Schema (Flyway V1)
-- Compatible with PostgreSQL 16+ and H2 (MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE)

CREATE TABLE tenants (
    tenant_id VARCHAR(64) PRIMARY KEY,
    tenant_code VARCHAR(64) NOT NULL UNIQUE,
    brand_name_zh VARCHAR(160) NOT NULL,
    brand_name_en VARCHAR(160) NOT NULL,
    business_mode VARCHAR(40) NOT NULL,
    status VARCHAR(24) NOT NULL,
    active_preset VARCHAR(40) NOT NULL,
    erp_connector_name VARCHAR(120),
    default_currency VARCHAR(8) NOT NULL,
    mod_gps_telemetry BOOLEAN NOT NULL,
    mod_requires_gps_hours BOOLEAN NOT NULL,
    mod_pdi_commissioning BOOLEAN NOT NULL,
    mod_mobile_offline BOOLEAN NOT NULL,
    mod_parts_3d_twin BOOLEAN NOT NULL,
    mod_rma_inspection BOOLEAN NOT NULL,
    mod_rebate_quota BOOLEAN NOT NULL,
    mod_oem_subrogation BOOLEAN NOT NULL,
    mod_erp_integration BOOLEAN NOT NULL,
    mod_trade_upstream BOOLEAN NOT NULL,
    mask_downstream_to_upstream BOOLEAN NOT NULL,
    mask_upstream_to_downstream BOOLEAN NOT NULL,
    mask_gps_location_to_upstream BOOLEAN NOT NULL,
    require_photo_redaction_for_upstream BOOLEAN NOT NULL,
    disable_house_account_carveout BOOLEAN NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE fixed_assets (
    serial_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    model_name VARCHAR(120) NOT NULL,
    category VARCHAR(40) NOT NULL,
    dealer_code VARCHAR(32) NOT NULL,
    site_code VARCHAR(32) NOT NULL,
    site_name_zh VARCHAR(160) NOT NULL,
    site_name_en VARCHAR(160) NOT NULL,
    region_province VARCHAR(64) NOT NULL,
    gps_lat DOUBLE PRECISION NOT NULL,
    gps_lng DOUBLE PRECISION NOT NULL,
    engine_hours DOUBLE PRECISION NOT NULL,
    battery_voltage DOUBLE PRECISION NOT NULL,
    oil_pressure_psi DOUBLE PRECISION NOT NULL,
    coolant_temp_c DOUBLE PRECISION NOT NULL,
    telemetry_status VARCHAR(24) NOT NULL,
    active_dtc_code VARCHAR(32),
    active_dtc_desc VARCHAR(240),
    geofence_breach BOOLEAN NOT NULL,
    recovery_work_order_no VARCHAR(64),
    dispatched_claim_no VARCHAR(64)
);

CREATE INDEX idx_fixed_assets_tenant ON fixed_assets (tenant_id);
CREATE INDEX idx_fixed_assets_tenant_status ON fixed_assets (tenant_id, telemetry_status);

CREATE TABLE telematics_alarms (
    alarm_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    serial_no VARCHAR(64) NOT NULL,
    alarm_type VARCHAR(40) NOT NULL,
    severity VARCHAR(24) NOT NULL,
    message VARCHAR(300) NOT NULL,
    work_order_no VARCHAR(64),
    status VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_telematics_alarms_tenant ON telematics_alarms (tenant_id);
CREATE INDEX idx_telematics_alarms_serial ON telematics_alarms (serial_no);

CREATE TABLE warranty_claims (
    claim_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    serial_no VARCHAR(64) NOT NULL,
    model_name VARCHAR(120) NOT NULL,
    dealer_code VARCHAR(32) NOT NULL,
    dealer_name VARCHAR(160) NOT NULL,
    status VARCHAR(32) NOT NULL,
    failure_code VARCHAR(40) NOT NULL,
    summary_zh VARCHAR(260) NOT NULL,
    summary_en VARCHAR(260) NOT NULL,
    claimed_amount_cad NUMERIC(12, 2) NOT NULL,
    approved_amount_cad NUMERIC(12, 2),
    parts_cost_cad NUMERIC(12, 2) NOT NULL,
    labor_cost_cad NUMERIC(12, 2) NOT NULL,
    risk_score INTEGER NOT NULL,
    photo_redacted BOOLEAN NOT NULL,
    upstream_proxy_claim_no VARCHAR(64),
    override_reason VARCHAR(300),
    appeal_note VARCHAR(300),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_warranty_claims_tenant ON warranty_claims (tenant_id);
CREATE INDEX idx_warranty_claims_tenant_status ON warranty_claims (tenant_id, status);

CREATE TABLE sales_transactions (
    invoice_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    dealer_code VARCHAR(32) NOT NULL,
    track VARCHAR(32) NOT NULL,
    description_zh VARCHAR(240) NOT NULL,
    description_en VARCHAR(240) NOT NULL,
    amount_cad NUMERIC(14, 2) NOT NULL,
    house_account_carveout BOOLEAN NOT NULL,
    posting_date DATE NOT NULL
);

CREATE INDEX idx_sales_transactions_tenant_dealer ON sales_transactions (tenant_id, dealer_code);

CREATE TABLE oem_factory_portal_state (
    portal_key VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    proxy_claim_no VARCHAR(64) NOT NULL,
    proxy_claim_status VARCHAR(40) NOT NULL,
    proxy_claim_note VARCHAR(300),
    purchase_order_no VARCHAR(64) NOT NULL,
    po_stage VARCHAR(40) NOT NULL,
    qc_certificate_no VARCHAR(64),
    shipping_mark_code VARCHAR(64),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_oem_portal_tenant ON oem_factory_portal_state (tenant_id);

CREATE TABLE trade_orders (
    trade_key VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    downstream_rfq_no VARCHAR(64) NOT NULL,
    upstream_rfq_no VARCHAR(64) NOT NULL,
    rfq_converted BOOLEAN NOT NULL,
    upstream_po_no VARCHAR(64) NOT NULL,
    downstream_so_no VARCHAR(64) NOT NULL,
    payment_milestone_step INTEGER NOT NULL,
    fx_cad_per_usd NUMERIC(8, 4) NOT NULL,
    ocean_bl_no VARCHAR(64) NOT NULL,
    container_no VARCHAR(64) NOT NULL,
    customs_status VARCHAR(32) NOT NULL,
    intake_completed BOOLEAN NOT NULL,
    minted_sn_range VARCHAR(80),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_trade_orders_tenant ON trade_orders (tenant_id);
