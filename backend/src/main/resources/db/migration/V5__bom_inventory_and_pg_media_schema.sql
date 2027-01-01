-- ============================================================================
-- FieldTwin Flyway Migration V5:
-- Wave 4 — Unified Product, Temporal BOM / ECN, SRT, FSB Lots, Inventory
-- Transfers & Zero-S3 PostgreSQL BYTEA Media / Redaction Store (+9 tables)
-- ============================================================================

CREATE TABLE products (
    product_code            VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    product_name            VARCHAR(255) NOT NULL,
    product_type            VARCHAR(32) NOT NULL DEFAULT 'GOOD',
    maturity_level          VARCHAR(8) NOT NULL DEFAULT 'L3',
    is_serialized           BOOLEAN NOT NULL DEFAULT FALSE,
    category_tag            VARCHAR(64) NOT NULL,
    warranty_obligor_code   VARCHAR(64) NOT NULL,
    standard_unit_cost_cad  NUMERIC(14, 2) NOT NULL DEFAULT 0,
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_assocs (
    assoc_id                VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    parent_product_code     VARCHAR(64) NOT NULL,
    child_product_code      VARCHAR(64) NOT NULL,
    assoc_type              VARCHAR(32) NOT NULL DEFAULT 'PRODUCT_COMPONENT',
    callout_code            VARCHAR(16),
    mesh_node_id            VARCHAR(128),
    quantity                NUMERIC(10, 2) NOT NULL DEFAULT 1,
    ecn_code                VARCHAR(64),
    from_date               VARCHAR(32) NOT NULL,
    thru_date               VARCHAR(32),
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE standard_repair_times (
    srt_id                  VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    product_code            VARCHAR(64) NOT NULL,
    srt_code                VARCHAR(64) NOT NULL,
    operation_name          VARCHAR(255) NOT NULL,
    standard_hours          NUMERIC(6, 2) NOT NULL,
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_lots (
    lot_code                VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    product_code            VARCHAR(64) NOT NULL,
    supplier_code           VARCHAR(64) NOT NULL,
    recall_status           VARCHAR(32) NOT NULL DEFAULT 'CLEAR',
    fsb_campaign_code       VARCHAR(64),
    affected_units          INTEGER NOT NULL DEFAULT 0,
    ack_status              VARCHAR(32) NOT NULL DEFAULT 'PENDING_ACK',
    acknowledged_by         VARCHAR(64),
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE inventory_items (
    inv_item_id             VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    product_code            VARCHAR(64) NOT NULL,
    facility_code           VARCHAR(64) NOT NULL,
    owner_party_code        VARCHAR(64) NOT NULL,
    lot_code                VARCHAR(64),
    qoh                     NUMERIC(12, 2) NOT NULL DEFAULT 0,
    atp                     NUMERIC(12, 2) NOT NULL DEFAULT 0,
    unit_cost_cad           NUMERIC(14, 2) NOT NULL DEFAULT 0,
    min_stock_threshold     NUMERIC(12, 2) NOT NULL DEFAULT 0,
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE inventory_transfers (
    transfer_id             VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    inv_item_id             VARCHAR(64) NOT NULL,
    from_facility_code      VARCHAR(64) NOT NULL,
    to_facility_code        VARCHAR(64) NOT NULL,
    quantity                NUMERIC(12, 2) NOT NULL,
    status                  VARCHAR(32) NOT NULL DEFAULT 'IXF_COMPLETE',
    notes                   VARCHAR(512),
    updated_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE data_resources (
    resource_id             VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    resource_scope          VARCHAR(32) NOT NULL,
    owner_party_code        VARCHAR(64),
    resource_name           VARCHAR(255) NOT NULL,
    mime_type               VARCHAR(128) NOT NULL,
    byte_size               BIGINT NOT NULL,
    content_sha256          VARCHAR(64) NOT NULL,
    client_submission_id    VARCHAR(64),
    exif_stripped           BOOLEAN NOT NULL DEFAULT FALSE,
    created_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE data_resource_blobs (
    resource_id             VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    content_bytes           BYTEA NOT NULL,
    created_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE media_redaction_records (
    redaction_id            VARCHAR(64) PRIMARY KEY,
    tenant_id               VARCHAR(64) NOT NULL,
    source_resource_id      VARCHAR(64) NOT NULL,
    redacted_resource_id    VARCHAR(64) NOT NULL,
    exif_stripped           BOOLEAN NOT NULL DEFAULT TRUE,
    blur_regions_json       VARCHAR(1024) NOT NULL,
    status                  VARCHAR(32) NOT NULL DEFAULT 'EXIF_STRIPPED',
    redacted_by             VARCHAR(64) NOT NULL,
    created_at              TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX idx_products_tenant ON products(tenant_id);
CREATE INDEX idx_product_assocs_parent ON product_assocs(tenant_id, parent_product_code);
CREATE INDEX idx_srt_tenant_product ON standard_repair_times(tenant_id, product_code);
CREATE INDEX idx_product_lots_tenant ON product_lots(tenant_id, recall_status);
CREATE INDEX idx_inventory_items_tenant ON inventory_items(tenant_id, owner_party_code);
CREATE INDEX idx_inventory_transfers_tenant ON inventory_transfers(tenant_id, inv_item_id);
CREATE INDEX idx_data_resources_tenant ON data_resources(tenant_id, resource_scope);
CREATE UNIQUE INDEX uq_data_resources_client_sub ON data_resources(tenant_id, client_submission_id);
