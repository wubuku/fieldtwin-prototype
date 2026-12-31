-- =============================================================================
-- FieldTwin V6.0 Incremental PostgreSQL DDL (Third-Person Party-Aligned)
-- Modular SaaS Multi-Tenancy, GPS Telemetry Core, Double-Blind Agency Isolation,
-- and Principal-Led Two-Way Trade Upstream (Non-Marketplace)
--
-- Extends V5.4+ (84 core tables in 04-postgresql-ddl-draft.sql + 2 control-plane
-- tables in 04b-platform-control-plane-ddl-phase2.sql) without breaking any
-- existing OFBiz table, FORCE RLS policy, or trigger.
-- Grand total across 04 + 04b + 04c: 100 tables + 1 sanitized view.
-- Unified session GUCs: app.tenant_id & app.scoped_party_id (strictly aligned with 04 DDL).
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- GROUP 0: Multi-Tenant Business Mode Extension on `tenants`
-- ("BlueForce" is Tenant #1 with business_mode = 'MASTER_DISTRIBUTOR', never hardcoded)
-- -----------------------------------------------------------------------------
ALTER TABLE tenants
  ADD COLUMN IF NOT EXISTS business_mode VARCHAR(32) NOT NULL DEFAULT 'MASTER_DISTRIBUTOR'
    CHECK (business_mode IN ('MASTER_DISTRIBUTOR', 'DIRECT_OEM', 'DEALER_OPERATOR')),
  ADD COLUMN IF NOT EXISTS principal_party_id UUID REFERENCES parties(party_id),
  ADD COLUMN IF NOT EXISTS brand_display_name VARCHAR(120),
  ADD COLUMN IF NOT EXISTS default_masking_enabled BOOLEAN NOT NULL DEFAULT TRUE;

-- -----------------------------------------------------------------------------
-- GROUP 1: Tenant Modular Entitlements & Product-Line Profiles
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tenant_module_entitlements (
  tenant_id         UUID NOT NULL REFERENCES tenants(tenant_id),
  module_code       VARCHAR(64) NOT NULL,
  enabled           BOOLEAN NOT NULL DEFAULT FALSE,
  config_jsonb      JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by        UUID NOT NULL,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, module_code),
  FOREIGN KEY (tenant_id, updated_by) REFERENCES user_logins(tenant_id, user_login_id)
);

CREATE TABLE IF NOT EXISTS product_line_module_profiles (
  tenant_id           UUID NOT NULL REFERENCES tenants(tenant_id),
  product_category_id UUID NOT NULL,
  profile_code        VARCHAR(64) NOT NULL,
  enabled_modules     TEXT[] NOT NULL DEFAULT ARRAY['CORE_ASSET_REGISTRY','CORE_WARRANTY_CLAIMS','CORE_DEALER_PORTAL'],
  requires_gps_hours  BOOLEAN NOT NULL DEFAULT TRUE,
  requires_pdi        BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, product_category_id),
  FOREIGN KEY (tenant_id, product_category_id) REFERENCES product_categories(tenant_id, product_category_id)
);

-- -----------------------------------------------------------------------------
-- GROUP 2: Core GPS Location, Hour-Meter & DTC Alarm Telemetry
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS telematics_devices (
  telematics_device_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES tenants(tenant_id),
  fixed_asset_id       UUID NOT NULL,
  owner_party_id       UUID NOT NULL, -- Dynamically bound to active tenant's principal_party_id
  imei_or_esn          VARCHAR(64) NOT NULL,
  provider_code        VARCHAR(32) NOT NULL,
  status_id                   VARCHAR(32) NOT NULL DEFAULT 'ONLINE'
    CHECK (status_id IN ('ONLINE', 'ALARM', 'OFFLINE', 'DECOMMISSIONED')),
  heartbeat_stale_after_hours SMALLINT NOT NULL DEFAULT 72 CHECK (heartbeat_stale_after_hours > 0),
  last_heartbeat_at           TIMESTAMPTZ,
  created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
  FOREIGN KEY (tenant_id, owner_party_id) REFERENCES parties(tenant_id, party_id),
  UNIQUE (tenant_id, imei_or_esn)
);

CREATE TABLE IF NOT EXISTS telematics_snapshots (
  snapshot_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         UUID NOT NULL REFERENCES tenants(tenant_id),
  fixed_asset_id    UUID NOT NULL,
  recorded_at       TIMESTAMPTZ NOT NULL,
  latitude          NUMERIC(9,6),
  longitude         NUMERIC(9,6),
  engine_hours      NUMERIC(10,2) NOT NULL CHECK (engine_hours >= 0),
  battery_voltage   NUMERIC(5,2),
  fuel_level_pct    NUMERIC(5,2),
  online_status     VARCHAR(16) NOT NULL DEFAULT 'ONLINE',
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id)
);

CREATE INDEX IF NOT EXISTS idx_telematics_snapshots_asset_time
  ON telematics_snapshots (tenant_id, fixed_asset_id, recorded_at DESC);

CREATE TABLE IF NOT EXISTS telematics_alarms (
  alarm_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                UUID NOT NULL REFERENCES tenants(tenant_id),
  fixed_asset_id           UUID NOT NULL,
  alarm_category           VARCHAR(32) NOT NULL DEFAULT 'DTC_FAULT'
    CHECK (alarm_category IN ('DTC_FAULT', 'STALE_HEARTBEAT', 'METER_ROLLBACK_SUSPECTED', 'GEOFENCE_BREACH')),
  dtc_code                 VARCHAR(32) NOT NULL,
  severity                 VARCHAR(16) NOT NULL CHECK (severity IN ('INFO', 'WARNING', 'CRITICAL')),
  triggered_at             TIMESTAMPTZ NOT NULL,
  cleared_at               TIMESTAMPTZ,
  linked_warranty_claim_id UUID,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
  FOREIGN KEY (tenant_id, linked_warranty_claim_id) REFERENCES warranty_claims(tenant_id, claim_id)
);

-- -----------------------------------------------------------------------------
-- GROUP 3: Double-Blind Agency Isolation & Media Redaction
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS identity_masking_policies (
  policy_id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                        UUID NOT NULL REFERENCES tenants(tenant_id),
  viewer_role_code                 VARCHAR(64) NOT NULL,
  mask_downstream_party            BOOLEAN NOT NULL DEFAULT TRUE,
  mask_upstream_party              BOOLEAN NOT NULL DEFAULT TRUE,
  mask_gps_location                BOOLEAN NOT NULL DEFAULT TRUE,
  allow_telemetry_hours_and_dtc    BOOLEAN NOT NULL DEFAULT TRUE,
  require_media_redaction          BOOLEAN NOT NULL DEFAULT TRUE,
  disable_house_account_carveout   BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at                       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, viewer_role_code)
);

CREATE TABLE IF NOT EXISTS party_external_aliases (
  tenant_id         UUID NOT NULL REFERENCES tenants(tenant_id),
  internal_party_id UUID NOT NULL,
  audience_scope    VARCHAR(32) NOT NULL CHECK (audience_scope IN ('UPSTREAM_OEM', 'DOWNSTREAM_DEALER')),
  alias_code        VARCHAR(32) NOT NULL, -- e.g., DLR-001, SITE-014B, OEM-A, OEM-B
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, internal_party_id, audience_scope),
  FOREIGN KEY (tenant_id, internal_party_id) REFERENCES parties(tenant_id, party_id) ON DELETE CASCADE,
  UNIQUE (tenant_id, audience_scope, alias_code)
);

-- Double-blind proxy submission envelope over isomorphic warranty_claims + claim_assocs
CREATE TABLE IF NOT EXISTS upstream_warranty_submissions (
  submission_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES tenants(tenant_id),
  downstream_claim_id  UUID NOT NULL,
  upstream_claim_id    UUID, -- optional link to isomorphic upstream warranty_claims row (via claim_assocs)
  principal_party_id   UUID NOT NULL, -- Current tenant acting as Principal (e.g. BlueForce)
  target_oem_party_id  UUID NOT NULL,
  masked_dealer_code   VARCHAR(32) NOT NULL,
  masked_site_code     VARCHAR(32) NOT NULL,
  meter_source         VARCHAR(24) NOT NULL DEFAULT 'GPS_TELEMETRY'
    CHECK (meter_source IN ('GPS_TELEMETRY', 'OCR_PHOTO', 'MANUAL_ENTRY')),
  submitted_hours      NUMERIC(10,2),
  upstream_status_id   VARCHAR(32) NOT NULL DEFAULT 'PENDING_OEM_REVIEW',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, downstream_claim_id) REFERENCES warranty_claims(tenant_id, claim_id),
  FOREIGN KEY (tenant_id, upstream_claim_id) REFERENCES warranty_claims(tenant_id, claim_id),
  FOREIGN KEY (tenant_id, principal_party_id) REFERENCES parties(tenant_id, party_id),
  FOREIGN KEY (tenant_id, target_oem_party_id) REFERENCES parties(tenant_id, party_id)
);

CREATE TABLE IF NOT EXISTS media_redaction_records (
  redaction_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                  UUID NOT NULL REFERENCES tenants(tenant_id),
  source_data_resource_id    UUID NOT NULL,
  redacted_data_resource_id  UUID NOT NULL, -- Stored in PG BYTEA data_resource_blobs
  redaction_boxes_jsonb      JSONB NOT NULL DEFAULT '[]'::jsonb,
  exif_stripped              BOOLEAN NOT NULL DEFAULT TRUE CHECK (exif_stripped = TRUE),
  approved_by_user_login_id  UUID NOT NULL,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (source_data_resource_id, tenant_id) REFERENCES data_resources(data_resource_id, tenant_id),
  FOREIGN KEY (redacted_data_resource_id, tenant_id) REFERENCES data_resources(data_resource_id, tenant_id),
  FOREIGN KEY (tenant_id, approved_by_user_login_id) REFERENCES user_logins(tenant_id, user_login_id)
);

-- Column-level sanitized projection view for Upstream OEMs (OEM A / OEM B):
-- Strictly omits latitude, longitude, dealer real name, and site real name.
CREATE OR REPLACE VIEW v_oem_telemetry_sanitized AS
SELECT
  s.tenant_id,
  s.fixed_asset_id,
  s.recorded_at,
  s.engine_hours,
  s.online_status,
  a.dtc_code,
  a.severity AS alarm_severity
FROM telematics_snapshots s
LEFT JOIN telematics_alarms a
  ON a.tenant_id = s.tenant_id
 AND a.fixed_asset_id = s.fixed_asset_id
 AND a.cleared_at IS NULL;

-- -----------------------------------------------------------------------------
-- GROUP 4: Phase D Principal-Led Two-Way Trade (Third-Person Order & M:N Link Model)
-- Replaces first-person 1:1 trade_order_pairs so 1-to-many splits, many-to-1
-- consolidations, dropships, and single-sided direct-OEM orders work natively.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS trade_rfqs (
  rfq_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES tenants(tenant_id),
  from_party_id        UUID NOT NULL, -- requesting / buying Party
  to_party_id          UUID NOT NULL, -- quoting / supplying Party
  product_id           UUID NOT NULL,
  quantity             INTEGER NOT NULL CHECK (quantity > 0),
  currency_uom_id      VARCHAR(12) NOT NULL DEFAULT 'CAD',
  quoted_unit_amount   NUMERIC(14,2),
  status_id            VARCHAR(32) NOT NULL DEFAULT 'OPEN',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (from_party_id <> to_party_id),
  FOREIGN KEY (tenant_id, from_party_id) REFERENCES parties(tenant_id, party_id),
  FOREIGN KEY (tenant_id, to_party_id) REFERENCES parties(tenant_id, party_id),
  FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id)
);

CREATE TABLE IF NOT EXISTS trade_orders (
  order_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES tenants(tenant_id),
  order_no             VARCHAR(64) NOT NULL,
  from_party_id        UUID NOT NULL, -- buying / placing Party
  to_party_id          UUID NOT NULL, -- selling / supplying Party
  currency_uom_id      VARCHAR(12) NOT NULL DEFAULT 'USD',
  total_amount         NUMERIC(14,2) CHECK (total_amount IS NULL OR total_amount >= 0),
  fx_rate_snapshot     NUMERIC(10,4),
  status_id            VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (from_party_id <> to_party_id),
  FOREIGN KEY (tenant_id, from_party_id) REFERENCES parties(tenant_id, party_id),
  FOREIGN KEY (tenant_id, to_party_id) REFERENCES parties(tenant_id, party_id),
  UNIQUE (tenant_id, order_id),
  UNIQUE (tenant_id, order_no)
);

CREATE TABLE IF NOT EXISTS trade_order_links (
  link_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES tenants(tenant_id),
  source_order_id      UUID NOT NULL, -- e.g. upstream procurement order
  target_order_id      UUID NOT NULL, -- e.g. downstream sales order
  link_type_id         VARCHAR(32) NOT NULL DEFAULT 'BACK_TO_BACK'
    CHECK (link_type_id IN ('BACK_TO_BACK', 'SPLIT_ALLOCATION', 'CONSOLIDATED_SOURCING', 'DROPSHIP')),
  allocated_qty        INTEGER CHECK (allocated_qty IS NULL OR allocated_qty > 0),
  min_gross_margin_pct NUMERIC(5,2) NOT NULL DEFAULT 15.00 CHECK (min_gross_margin_pct >= 0),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (source_order_id <> target_order_id),
  FOREIGN KEY (tenant_id, source_order_id) REFERENCES trade_orders(tenant_id, order_id) ON DELETE CASCADE,
  FOREIGN KEY (tenant_id, target_order_id) REFERENCES trade_orders(tenant_id, order_id) ON DELETE CASCADE,
  UNIQUE (tenant_id, source_order_id, target_order_id, link_type_id)
);

CREATE TABLE IF NOT EXISTS order_payment_milestones (
  milestone_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES tenants(tenant_id),
  order_id             UUID NOT NULL,
  step_seq             SMALLINT NOT NULL CHECK (step_seq BETWEEN 1 AND 10),
  milestone_code       VARCHAR(32) NOT NULL,
  amount               NUMERIC(14,2) NOT NULL,
  currency_uom_id      VARCHAR(12) NOT NULL DEFAULT 'USD',
  status_id            VARCHAR(24) NOT NULL DEFAULT 'PENDING'
    CHECK (status_id IN ('PENDING', 'PAID', 'CLEARED')),
  settled_at           TIMESTAMPTZ,
  FOREIGN KEY (tenant_id, order_id) REFERENCES trade_orders(tenant_id, order_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ocean_shipments (
  ocean_shipment_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            UUID NOT NULL REFERENCES tenants(tenant_id),
  order_id             UUID NOT NULL,
  bill_of_lading_no    VARCHAR(64) NOT NULL,
  container_no         VARCHAR(32) NOT NULL,
  port_of_loading      VARCHAR(64) NOT NULL,
  port_of_discharge    VARCHAR(64) NOT NULL,
  customs_status_id    VARCHAR(32) NOT NULL DEFAULT 'IN_TRANSIT'
    CHECK (customs_status_id IN ('BOOKED', 'IN_TRANSIT', 'ARRIVED_PORT', 'CUSTOMS_HOLD', 'CUSTOMS_CLEARED', 'INTAKEN_TO_ASSETS')),
  minted_asset_count   INTEGER NOT NULL DEFAULT 0,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, order_id) REFERENCES trade_orders(tenant_id, order_id)
);

-- -----------------------------------------------------------------------------
-- Enforce PostgreSQL FORCE ROW LEVEL SECURITY across all 14 new V6.0 tables
-- Unified session GUC: app.tenant_id (aligned with 04-postgresql-ddl-draft.sql)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'tenant_module_entitlements',
    'product_line_module_profiles',
    'telematics_devices',
    'telematics_snapshots',
    'telematics_alarms',
    'identity_masking_policies',
    'party_external_aliases',
    'upstream_warranty_submissions',
    'media_redaction_records',
    'trade_rfqs',
    'trade_orders',
    'trade_order_links',
    'order_payment_milestones',
    'ocean_shipments'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I USING (tenant_id = current_setting(''app.tenant_id'', true)::uuid) WITH CHECK (tenant_id = current_setting(''app.tenant_id'', true)::uuid)',
      tbl || '_tenant_isolation',
      tbl
    );
  END LOOP;
END $$;

COMMIT;
