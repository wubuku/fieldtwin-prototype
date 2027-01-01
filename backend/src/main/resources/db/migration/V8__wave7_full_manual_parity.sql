-- ============================================================================
-- FieldTwin Flyway Migration V8 (Wave 7: Full Manual Parity)
-- Adds support tables for BOM inbox candidates, append-only inventory variances
-- and mobile field operation events. Compatible with PostgreSQL 16+ and H2.
-- ============================================================================

CREATE TABLE bom_inbox_candidates (
    candidate_id            VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    product_code            VARCHAR(64) NOT NULL,
    source_type             VARCHAR(32) NOT NULL,
    file_name               VARCHAR(255) NOT NULL,
    submitted_by            VARCHAR(64) NOT NULL,
    confidence_pct          NUMERIC(5, 2) NOT NULL DEFAULT 0,
    status                  VARCHAR(32) NOT NULL DEFAULT 'PENDING_REVIEW',
    decision_note           VARCHAR(300),
    decided_by              VARCHAR(64),
    created_at              TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_bom_inbox_tenant ON bom_inbox_candidates (tenant_id, status);

CREATE TABLE inventory_variances (
    variance_id             VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    count_plan_no           VARCHAR(64) NOT NULL,
    inv_item_id             VARCHAR(64),
    product_code            VARCHAR(64),
    facility_code           VARCHAR(64),
    system_qty              NUMERIC(12, 2) NOT NULL DEFAULT 0,
    counted_qty             NUMERIC(12, 2) NOT NULL DEFAULT 0,
    variance_qty            NUMERIC(12, 2) NOT NULL DEFAULT 0,
    reason_code             VARCHAR(32) NOT NULL DEFAULT 'SHRINKAGE',
    status                  VARCHAR(32) NOT NULL DEFAULT 'POSTED_APPEND_ONLY',
    noted_by                VARCHAR(64) NOT NULL,
    created_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_inventory_variances_tenant ON inventory_variances (tenant_id, count_plan_no);

CREATE TABLE mobile_field_events (
    event_id                VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    event_type              VARCHAR(64) NOT NULL,
    asset_serial            VARCHAR(64) NOT NULL,
    actor_role              VARCHAR(32) NOT NULL,
    payload_json            TEXT,
    created_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_mobile_field_events_tenant ON mobile_field_events (tenant_id, created_at);

INSERT INTO bom_inbox_candidates (
    candidate_id, tenant_id, product_code, source_type, file_name,
    submitted_by, confidence_pct, status, decision_note, decided_by,
    created_at, updated_at
) VALUES (
    'BOM-CAND-LH750K-001', 'blueforce', 'LH-750K', 'EMAIL_ATTACHMENT',
    'LH-750K_Indirect_Heater_BOM_v3.xlsx', 'p4_engineering', 94.50,
    'PENDING_REVIEW', NULL, NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
);

INSERT INTO inventory_variances (
    variance_id, tenant_id, count_plan_no, inv_item_id, product_code,
    facility_code, system_qty, counted_qty, variance_qty, reason_code,
    status, noted_by, created_at
) VALUES (
    'VAR-2026-1201', 'blueforce', 'PI-2026-Q4-PH01', 'INV-DLR001-CTRL',
    'CMP-CTRL-IG200', 'FAC-AB-REDDEER-14', 6.00, 5.00, -1.00, 'SHRINKAGE',
    'POSTED_APPEND_ONLY', 'p12', CURRENT_TIMESTAMP
);

INSERT INTO mobile_field_events (
    event_id, tenant_id, event_type, asset_serial, actor_role, payload_json, created_at
) VALUES
    ('MFE-2026-0001', 'blueforce', 'TIME_ENTRY_CHECKIN', 'BF-G100-2024-88412', 'p6', '{"hours":1.5,"workOrderNo":"WE-2026-0891"}', CURRENT_TIMESTAMP),
    ('MFE-2026-0002', 'blueforce', 'PM_500H_COMPLIANT', 'BF-G100-2024-88412', 'p6', '{"meterHours":1502.0,"filterLot":"LOT-FLT-2026-09"}', CURRENT_TIMESTAMP),
    ('MFE-2026-0003', 'blueforce', 'METER_REPLACED', 'BF-G100-2024-88412', 'p6', '{"oldFinalHours":1420.0,"newMeterHours":380.0,"trueAccumulatedHours":1800.0}', CURRENT_TIMESTAMP),
    ('MFE-2026-0004', 'blueforce', 'SUBCONTRACTOR_HANDOVER_READY', 'PH-G100-2024-88412', 'p6_sub', '{"workOrderNo":"WE-2026-0891","status":"SUBCONTRACTOR_HANDOVER_READY"}', CURRENT_TIMESTAMP),
    ('MFE-2026-0005', 'blueforce', 'EU_PDI_SIGNED', 'PH-G100-2024-88412', 'eu', '{"pdiDate":"2026-12-30","warrantyClockStart":"24m/2000h"}', CURRENT_TIMESTAMP);
