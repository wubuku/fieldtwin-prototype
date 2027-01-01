-- FieldTwin Deterministic Rule Engine & Append-Only Settlement Ledger (Flyway V4)
-- Supports server-side zero-LLM Warranty Adjudication, Dual-Track Rebate & Seasonal Quota Evaluation,
-- Immutable Rule Evaluation Audit Logs, and Append-Only Settlement Documents.
-- Compatible with PostgreSQL 16+ and H2 (MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE).

CREATE TABLE agreement_versions (
    version_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    agreement_no VARCHAR(64) NOT NULL,
    version_no INTEGER NOT NULL,
    schema_version VARCHAR(24) NOT NULL,
    status VARCHAR(32) NOT NULL,
    currency VARCHAR(8) NOT NULL,
    effective_from DATE NOT NULL,
    effective_to DATE NOT NULL,
    rule_json TEXT NOT NULL,
    clause_provenance_json TEXT,
    row_version INTEGER NOT NULL DEFAULT 1,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_agreement_versions_tenant ON agreement_versions (tenant_id, agreement_no);

CREATE TABLE claim_line_items (
    line_item_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    claim_no VARCHAR(64) NOT NULL,
    line_code VARCHAR(64) NOT NULL,
    line_type VARCHAR(24) NOT NULL,
    catalog_match_status VARCHAR(32) NOT NULL,
    part_category VARCHAR(40),
    component_group VARCHAR(40),
    claimed_qty NUMERIC(10, 2) NOT NULL,
    claimed_unit_rate NUMERIC(12, 2) NOT NULL,
    srt_standard_hours NUMERIC(8, 2),
    approved_qty NUMERIC(10, 2) NOT NULL,
    approved_amount_cad NUMERIC(12, 2) NOT NULL,
    status VARCHAR(32) NOT NULL,
    reason_code VARCHAR(64) NOT NULL,
    pass_through_oem VARCHAR(64),
    rma_required BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_claim_line_items_claim ON claim_line_items (tenant_id, claim_no);

CREATE TABLE rule_evaluation_logs (
    eval_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    domain_type VARCHAR(32) NOT NULL,
    aggregate_ref VARCHAR(64) NOT NULL,
    agreement_no VARCHAR(64) NOT NULL,
    schema_version VARCHAR(24) NOT NULL,
    verdict VARCHAR(48) NOT NULL,
    approval_tier_required VARCHAR(32),
    base_approved_cad NUMERIC(14, 2),
    override_delta_cad NUMERIC(14, 2),
    total_approved_cad NUMERIC(14, 2),
    trace_json TEXT NOT NULL,
    evaluated_by VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_rule_eval_logs_tenant ON rule_evaluation_logs (tenant_id, domain_type, created_at);

CREATE TABLE settlement_documents (
    doc_no VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    doc_type VARCHAR(32) NOT NULL,
    reference_no VARCHAR(64) NOT NULL,
    dealer_code VARCHAR(32) NOT NULL,
    currency VARCHAR(8) NOT NULL,
    amount_cad NUMERIC(14, 2) NOT NULL,
    fx_rate_applied NUMERIC(8, 4) NOT NULL,
    status VARCHAR(32) NOT NULL,
    reversed_doc_no VARCHAR(64),
    memo_note VARCHAR(300),
    created_by VARCHAR(64) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_settlement_docs_tenant ON settlement_documents (tenant_id, created_at);
