-- FieldTwin Domain Workflows Schema (Flyway V3)
-- Expands core backend persistence to P2 Channel, P3 Finance ERP, P5 PDI & Subcontractors,
-- P8 Subrogation Arbitration, P11 RMA Lab, P12 Parts Core/AOG, EU QR Portal,
-- OPS Elevation Governance, and P6 Mobile Offline Sync Queue.
-- Compatible with PostgreSQL 16+ and H2 (MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE).

CREATE TABLE channel_agreements (
    agreement_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    dealer_code VARCHAR(32) NOT NULL,
    version_tag VARCHAR(24) NOT NULL,
    status VARCHAR(32) NOT NULL,
    provenance_verified BOOLEAN NOT NULL,
    wcb_hold BOOLEAN NOT NULL,
    force_majeure_code VARCHAR(64),
    force_majeure_active BOOLEAN NOT NULL,
    terminated_dealer_code VARCHAR(32),
    successor_dealer_code VARCHAR(32),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_channel_agreements_tenant ON channel_agreements (tenant_id);

CREATE TABLE erp_outbox_events (
    event_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    event_type VARCHAR(48) NOT NULL,
    aggregate_ref VARCHAR(64) NOT NULL,
    status VARCHAR(32) NOT NULL,
    retry_count INTEGER NOT NULL,
    amount_cad NUMERIC(14, 2) NOT NULL,
    fx_rate_usd_cad NUMERIC(8, 4) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_erp_outbox_tenant_status ON erp_outbox_events (tenant_id, status);

CREATE TABLE pdi_inspections (
    pdi_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    serial_no VARCHAR(64) NOT NULL,
    dealer_code VARCHAR(32) NOT NULL,
    checklist_completed BOOLEAN NOT NULL,
    status VARCHAR(32) NOT NULL,
    activated_at TIMESTAMP WITH TIME ZONE,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_pdi_inspections_tenant ON pdi_inspections (tenant_id);

CREATE TABLE subcontractor_assignments (
    assignment_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    work_order_no VARCHAR(64) NOT NULL,
    serial_no VARCHAR(64) NOT NULL,
    subcontractor_name VARCHAR(120) NOT NULL,
    status VARCHAR(40) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_subcontractor_assignments_tenant ON subcontractor_assignments (tenant_id);

CREATE TABLE subrogation_cases (
    case_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    claim_no VARCHAR(64) NOT NULL,
    upstream_oem_code VARCHAR(40) NOT NULL,
    status VARCHAR(40) NOT NULL,
    claimed_recovery_cad NUMERIC(12, 2) NOT NULL,
    counter_offer_cad NUMERIC(12, 2),
    pricing_redacted_for_oem BOOLEAN NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_subrogation_cases_tenant ON subrogation_cases (tenant_id);

CREATE TABLE rma_inspections (
    rma_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    claim_no VARCHAR(64) NOT NULL,
    serial_no VARCHAR(64) NOT NULL,
    dock_status VARCHAR(40) NOT NULL,
    lab_verdict VARCHAR(40) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_rma_inspections_tenant ON rma_inspections (tenant_id);

CREATE TABLE parts_core_backorders (
    order_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    part_no VARCHAR(64) NOT NULL,
    dealer_code VARCHAR(32) NOT NULL,
    aog_status VARCHAR(40) NOT NULL,
    core_refund_status VARCHAR(40) NOT NULL,
    debit_memo_no VARCHAR(64) NOT NULL,
    dispute_status VARCHAR(32) NOT NULL,
    dispute_note VARCHAR(300),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_parts_core_backorders_tenant ON parts_core_backorders (tenant_id);

CREATE TABLE end_user_tickets (
    ticket_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    serial_no VARCHAR(64) NOT NULL,
    scenario_type VARCHAR(32) NOT NULL,
    status VARCHAR(32) NOT NULL,
    custody_status VARCHAR(32) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_end_user_tickets_tenant ON end_user_tickets (tenant_id);

CREATE TABLE ops_elevation_sessions (
    session_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    operator_code VARCHAR(64) NOT NULL,
    mode VARCHAR(24) NOT NULL,
    ttl_minutes INTEGER NOT NULL,
    status VARCHAR(24) NOT NULL,
    revoked_once BOOLEAN NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT chk_elevation_max_30m CHECK (ttl_minutes > 0 AND ttl_minutes <= 30)
);

CREATE INDEX idx_ops_elevation_tenant ON ops_elevation_sessions (tenant_id);

CREATE TABLE mobile_offline_queue (
    queue_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    serial_no VARCHAR(64) NOT NULL,
    part_no VARCHAR(64) NOT NULL,
    sync_status VARCHAR(32) NOT NULL,
    client_version INTEGER NOT NULL,
    server_version INTEGER NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_mobile_offline_queue_tenant ON mobile_offline_queue (tenant_id, sync_status);
