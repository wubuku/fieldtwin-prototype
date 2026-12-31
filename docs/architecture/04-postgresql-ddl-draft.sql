-- ============================================================================
-- FieldTwin SaaS — V5.4 (R35) Phase 1 MVP PostgreSQL DDL (PostgreSQL 16+)
-- Apache OFBiz Core + ofbiz-plugins/assetmaint + FFV Deep Archaeology
-- (PartyFixedAssetAssignment, WorkEffort, WorkEffortPartyAssignment, WorkEffortStatus,
--  WorkEffortGoodStandard, TimeEntry, Shipment, ShipmentItem, ShipmentRouteSegment, ShipmentStatus,
--  ProductFeature, ProductFeatureAppl, AgreementProductAppl, ProductCategory,
--  ProductCategoryMember, FacilityAssoc, PhysicalInventory, InventoryItemVariance, Lot,
--  FacilityParty, InventoryTransfer, CustRequestParty, ShipmentReceipt, ContactMech,
--  PartyContactMech, FacilityContactMech, ProductPrice, SupplierProduct, FacilityLocation,
--  ProductFacility, ItemIssuance, InventoryItemDetail, PartyIdentification,
--  FixedAssetRegistration, GeoPoint, ProductMaint, CustRequestStatus, ReturnStatus,
--  CommunicationEvent)
-- Aligned with:
--   - 05-user-personas-and-domain-model-reflection.md
--   - 20-product-bom-decoupling-plan-r15.md
--   - 22-3d-twin-pg-storage-and-ui-polish-r17.md
--   - 23-architecture-and-ui-polish-r19.md
--   - 24-ofbiz-domain-alignment-and-ui-polish-r20.md
--   - 25-architecture-and-ui-polish-r21.md
--   - 26-ffv-ofbiz-archaeology-and-polish-r22.md
--   - 27-ffv-deep-archaeology-and-polish-r23.md
--   - 28-ffv-archaeology-v44-and-ui-polish-r24.md
--   - 29-ofbiz-ffv-archaeology-v45-and-ui-polish-r25.md
--   - 30-ofbiz-ffv-archaeology-v46-and-ui-polish-r26.md
--   - 31-ofbiz-ffv-archaeology-v47-and-ui-polish-r27.md
--   - 32-ofbiz-ffv-archaeology-v48-and-ui-polish-r28.md
--   - 33-ofbiz-plugins-ffv-deep-archaeology-v49-and-ui-polish-r29.md
--   - 34-ofbiz-ffv-archaeology-v50-and-ui-polish-r30.md
--   - 35-ofbiz-ffv-archaeology-v51-and-ui-polish-r31.md
--   - 36-ofbiz-ffv-archaeology-v52-and-ui-polish-r32.md
--   - 37-first-principles-gap-analysis-and-remediation.md
--   - 38-r33-remediation-v53-and-ui-polish-r34.md
--   - 39-r35-empty-cup-deep-audit-and-remediation.md
--   (6 core modules + 4 AI/integration platform tables inside ONE FieldTwin Bounded Context; 84 tables = tenants + 83 tenant tables; Zero AWS S3 in Phase 1).
--
-- Key V4.0–V5.2 Apache OFBiz Canonical Alignments (No Reinventing the Wheel):
--   1. OFBiz Party & ContactMech Model (party-entitymodel.xml + framework/security + FFV TPCH):
--      parties (Party + PartyGroup/Person/AutomatedAgent) + party_roles (PartyRole)
--      + temporal party_relationships (PartyRelationship) + user_logins (UserLogin)
--      + user_login_security_groups (UserLoginSecurityGroup; PLATFORM_OPS isolated in 04b)
--      + party_identifications (PartyIdentification) + contact_mechs (ContactMech TPCH)
--      + party_contact_mechs (PartyContactMech with purpose).
--   2. OFBiz Agreement & Geo Hierarchy Model (party-entitymodel.xml + common/geo):
--      geos (Geo) + geo_assocs (GeoAssoc hierarchical territories/basins)
--      + geo_points (OFBiz GeoPoint from framework/common/entitydef/entitymodel.xml & FFV GeoPoint.yaml)
--      + agreements (Agreement) + agreement_versions (temporal AgreementItem slices with btree_gist)
--      + agreement_terms (AgreementTerm) + agreement_geographical_appls + agreement_product_appls
--      + warranty_policy_templates.
--   3. OFBiz Unified Content/DataResource PG-First Binary Store (content-entitymodel.xml):
--      data_resources (DataResource, PG_BYTEA|EXTERNAL_URI, SHA-256 ETag) +
--      data_resource_blobs (OtherDataResource 1:1 BYTEA STORAGE EXTERNAL) +
--      product_contents (ProductContent) + claim_contents (CustRequestContent).
--   4. OFBiz Product, Category, Feature, GoodIdentification, ProductPrice, SupplierProduct & Temporal BOM:
--      products (Product) + product_categories (ProductCategory x FFV) + product_category_members (ProductCategoryMember)
--      + product_features (ProductFeature) + product_feature_appls (ProductFeatureAppl: cold-climate/voltage/CSA options)
--      + good_identifications (GoodIdentification) + product_assocs (ProductAssoc)
--      + product_prices (ProductPrice 6-part key: LIST_PRICE, DEALER_NET, WARRANTY_REIMB, DEFAULT_COST, AVERAGE_COST)
--      + supplier_products (SupplierProduct 5-part key x FFV SupplierProduct.yaml: Tier-1 vendor SKU, lead time & subrogation cost)
--      + standard_repair_times (WorkEffort ROU_TASK) + product_maints (ProductMaint 250h/500h/1000h PM templates).
--   5. OFBiz Facility, Lot, Inventory, Variance, Transfer, FixedAsset, WorkEffort, TimeEntry & Maint:
--      facilities (Facility) + facility_contact_mechs (FacilityContactMech) + facility_parties (FacilityParty)
--      + facility_assocs (FacilityAssoc x FFV: warehouse <-> mobile truck <-> pad topology)
--      + facility_locations (FacilityLocation) + product_facilities (ProductFacility safety stock)
--      + lots (Lot x FFV Lot.yaml: batch recall & expiration traceability) + fixed_assets (FixedAsset)
--      + inventory_items (InventoryItem with FK -> lots) + fixed_asset_idents (FixedAssetIdent)
--      + fixed_asset_registrations (FixedAssetRegistration) + party_fixed_asset_assignments (PartyFixedAssetAssignment: temporal rental/lessee/custodian history)
--      + asset_warranty_coverages + fixed_asset_meters (FixedAssetMeter) + fixed_asset_geo_points (FixedAssetGeoPoint)
--      + work_efforts (WorkEffort x assetmaint x FFV: field repair / PM / PDI work orders)
--      + work_effort_party_assignments (WorkEffortPartyAssignment x assetmaint: temporal tech/subcontractor dispatch)
--      + work_effort_statuses (WorkEffortStatus: append-only work-order lifecycle audit trail)
--      + work_effort_good_standards (WorkEffortGoodStandard x FFV: planned spare parts vs. issued/claimed)
--      + time_entries (TimeEntry: actual labor hours)
--      + fixed_asset_maints (FixedAssetMaint -> schedule_work_effort_id) + item_issuances (ItemIssuance -> work_effort_id)
--      + inventory_transfers (InventoryTransfer x FFV) + physical_inventories (PhysicalInventory x FFV)
--      + inventory_item_variances (InventoryItemVariance append-only) + inventory_item_details (InventoryItemDetail immutable ledger).
--   6. OFBiz CustRequestParty/Status, Return/RMA, Shipment/RouteSegment/Status, ShipmentReceipt, Dated FX & Alerts:
--      warranty_claims (CustRequest -> work_effort_id) + cust_request_parties (CustRequestParty) + claim_line_items (CustRequestItem)
--      + cust_request_statuses (CustRequestStatus) + return_headers (ReturnHeader: CUSTOMER_RETURN & VENDOR_RETURN)
--      + return_items (ReturnItem) + return_statuses (ReturnStatus)
--      + shipments (Shipment x FFV) + shipment_items (ShipmentItem) + shipment_route_segments (ShipmentRouteSegment)
--      + shipment_statuses (ShipmentStatus append-only) + shipment_receipts (ShipmentReceipt -> shipment_id / shipment_item_id);
--      uom_conversions_dated (UomConversionDated); document_number_generators;
--      settlement_documents (Invoice projection); communication_events (CommunicationEvent).
--   7. Production Multi-Tenancy & Optimistic Concurrency: 83/83 tenant tables protected by Read/Write-Split
--      3-tier FORCE RLS using unified third-person session GUCs app.tenant_id & app.scoped_party_id (+ app.access_scope)
--      (Read: 13 Tier A + 53 Tier B + 17 Tier C;
--      Write: 54 Tenant-internal-write-only + 23 partner/recipient-controlled + 6 field-appendable; 332 discrete policies, 0 FOR ALL,
--      strictly Acyclic DAG — zero recursion) + row_version on 12 mutable core aggregates (REST If-Match / MCP expectedVersion:
--      412 Precondition Failed vs. 409 Conflict).
--   8. End-to-End Ledger Immutability & Dealer Claim Guard: 11 append-only tables guarded by prevent_ledger_mutation() + 1 dealer-mutation guard trigger guard_warranty_claim_dealer_mutation() (12 triggers total)
--      (sales_transactions, rule_evaluation_logs, settlement_documents, claim_adjudication_overrides,
--      inventory_item_variances, inventory_item_details, return_statuses, cust_request_statuses,
--      shipment_statuses, shipment_receipts, work_effort_statuses).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist"; -- required for EXCLUDE USING gist on agreement_versions date ranges

-- ============================================================================
-- 1. Identity & Org Boundary — OFBiz Party & ContactMech Model (Module 1: 8 tenant tables)
--    (contact_mechs & party_contact_mechs placed right after geo_points for single-pass FK resolution)
-- ============================================================================

CREATE TABLE tenants (
    tenant_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_code         VARCHAR(64) NOT NULL UNIQUE,
    legal_name          VARCHAR(255) NOT NULL,
    default_currency    CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (default_currency IN ('USD', 'CAD')),
    status              VARCHAR(32) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- OFBiz Party (+ PartyGroup / Person / AutomatedAgent unified projection)
CREATE TABLE parties (
    party_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    party_type_id           VARCHAR(24) NOT NULL CHECK (party_type_id IN ('PARTY_GROUP', 'PERSON', 'AUTOMATED_AGENT')),
    party_class             VARCHAR(32) NOT NULL CHECK (party_class IN (
                                'TENANT_PRINCIPAL', 'CHANNEL_PARTNER', 'COMPONENT_OEM', 'END_USER', 'INDIVIDUAL', 'SYSTEM_AGENT'
                            )), -- denormalized RLS/query visibility projection (authoritative business roles live in party_roles)
    party_code              VARCHAR(64) NOT NULL, -- e.g. 'OEM-A', 'DLR-001', 'OEM-B'
    display_name            VARCHAR(255) NOT NULL,
    legal_name              VARCHAR(255),
    first_name              VARCHAR(128), -- optional Person given name
    last_name               VARCHAR(128), -- optional Person family name
    erp_external_id         VARCHAR(128),
    primary_geo_id          VARCHAR(64), -- e.g. 'CA-AB', 'CA-SK', 'US-TX'
    preferred_currency_uom  CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (preferred_currency_uom IN ('USD', 'CAD')),
    email                   VARCHAR(255),
    extra_properties        JSONB NOT NULL DEFAULT '{}'::jsonb, -- extensible regional/industry metadata without schema churn
    status_id               VARCHAR(32) NOT NULL DEFAULT 'PARTY_ENABLED'
                            CHECK (status_id IN ('PARTY_ENABLED', 'PARTY_SUSPENDED', 'PARTY_DISABLED')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, party_id),
    UNIQUE (tenant_id, party_code)
);

CREATE INDEX idx_parties_class ON parties (tenant_id, party_class);

-- OFBiz PartyRole (temporal multi-role binding; a single Party may hold DEALER + RENTAL_HOUSE + SERVICING_DEALER)
CREATE TABLE party_roles (
    party_role_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    party_id                UUID NOT NULL REFERENCES parties(party_id) ON DELETE CASCADE,
    role_type_id            VARCHAR(48) NOT NULL CHECK (role_type_id IN (
                                'TENANT_PRINCIPAL', 'HOST_OEM', 'MASTER_DISTRIBUTOR', 'DEALER', 'RENTAL_HOUSE',
                                'SERVICING_DEALER', 'COMPONENT_OEM', 'END_USER', 'SUBCONTRACTOR', 'INDIVIDUAL', 'SYSTEM_AGENT'
                            )),
    from_date               DATE NOT NULL DEFAULT CURRENT_DATE,
    thru_date               DATE,
    status_id               VARCHAR(32) NOT NULL DEFAULT 'PARTYROLE_ACTIVE'
                            CHECK (status_id IN ('PARTYROLE_ACTIVE', 'PARTYROLE_SUSPENDED', 'PARTYROLE_INACTIVE')),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, party_id, role_type_id, from_date)
);

CREATE UNIQUE INDEX uq_party_roles_active
    ON party_roles (tenant_id, party_id, role_type_id)
    WHERE thru_date IS NULL;

-- OFBiz PartyRelationship (pure temporal org/channel relationship; RBAC grants live in user_login_security_groups)
CREATE TABLE party_relationships (
    relationship_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    party_id_from               UUID NOT NULL REFERENCES parties(party_id) ON DELETE CASCADE, -- e.g. Organization (OEM or Dealer)
    party_id_to                 UUID NOT NULL REFERENCES parties(party_id) ON DELETE CASCADE, -- e.g. Person / Subcontractor / Partner Dealer
    role_type_id_from           VARCHAR(48) NOT NULL,
    role_type_id_to             VARCHAR(48) NOT NULL,
    party_relationship_type_id  VARCHAR(32) NOT NULL CHECK (party_relationship_type_id IN (
                                    'EMPLOYMENT', 'SUBCONTRACTOR_ASSIGNMENT', 'DISTRIBUTION_CHANNEL', 'PARTNER_ACCESS'
                                )),
    is_subcontractor            BOOLEAN NOT NULL DEFAULT FALSE,
    from_date                   DATE NOT NULL DEFAULT CURRENT_DATE,
    thru_date                   DATE,
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'PARTYREL_ACTIVE'
                                CHECK (status_id IN ('PARTYREL_ACTIVE', 'PARTYREL_INACTIVE')),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (party_id_from <> party_id_to),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, party_id_from, party_id_to, role_type_id_from, role_type_id_to, party_relationship_type_id, from_date)
);

CREATE INDEX idx_party_relationships_rls ON party_relationships (tenant_id, party_id_from, party_id_to);

-- OFBiz UserLogin (cleanly separates SSO/service credentials from Party;
-- anonymous QR H5 guests do NOT create parties rows until registered; superseded_by_user_login_id supports guest/SSO account merge)
CREATE TABLE user_logins (
    user_login_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    party_id                    UUID NOT NULL REFERENCES parties(party_id) ON DELETE CASCADE,
    external_auth_id            VARCHAR(255) NOT NULL, -- SSO sub / service principal identity (routed via 04b platform_user_tenant_bindings)
    is_system                   BOOLEAN NOT NULL DEFAULT FALSE,
    status_id                   VARCHAR(24) NOT NULL DEFAULT 'ACTIVE'
                                CHECK (status_id IN ('ACTIVE', 'INVITED', 'SUSPENDED', 'REVOKED', 'MERGED')),
    disabled_at                 TIMESTAMPTZ,
    last_login_at               TIMESTAMPTZ,
    superseded_by_user_login_id UUID REFERENCES user_logins(user_login_id),
    last_locale                 VARCHAR(16) NOT NULL DEFAULT 'en-CA',
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (superseded_by_user_login_id IS NULL OR (status_id = 'MERGED' AND superseded_by_user_login_id <> user_login_id)),
    UNIQUE (tenant_id, user_login_id),
    UNIQUE (tenant_id, external_auth_id)
);

-- OFBiz UserLoginSecurityGroup (decouples RBAC grants, pricing visibility & approval caps from PartyRelationship;
-- cross-tenant PLATFORM_OPS is strictly isolated in 04b platform_user_tenant_bindings)
CREATE TABLE user_login_security_groups (
    user_login_security_group_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                    UUID NOT NULL REFERENCES tenants(tenant_id),
    user_login_id                UUID NOT NULL,
    security_group_code          VARCHAR(48) NOT NULL CHECK (security_group_code IN (
                                     -- Layer 1A: Equipment OEM login roles
                                     'OEM_WARRANTY_ADJUDICATOR', 'OEM_WARRANTY_DIRECTOR', 'OEM_CHANNEL_MANAGER',
                                     'OEM_FINANCE_AR', 'OEM_SERVICE_ENG_ADMIN', 'OEM_RMA_INSPECTOR',
                                     -- Layer 1B: Dealer / Rental House login roles
                                     'DEALER_SERVICE_MANAGER', 'FIELD_SERVICE_TECH',
                                     'DEALER_PRINCIPAL', 'DEALER_FINANCE_PARTS',
                                     -- Layer 1C: Tenant IT admin
                                     'TENANT_IT_ADMIN',
                                     -- Layer 2: External partner & system roles
                                     'COMPONENT_OEM_SUBROGATION_RO', 'END_USER_PORTAL_GUEST', 'SYSTEM_AGENT_PIPELINE'
                                 )),
    scope_party_id               UUID, -- optional Dealer / OEM / Partner Party scope for this RBAC grant
    territory_scope              TEXT[],
    can_view_pricing             BOOLEAN NOT NULL DEFAULT FALSE,
    max_override_amount          NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (max_override_amount >= 0),
    from_date                    DATE NOT NULL DEFAULT CURRENT_DATE,
    thru_date                    DATE,
    status_id                    VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'
                                 CHECK (status_id IN ('ACTIVE', 'REVOKED')),
    created_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, user_login_id) REFERENCES user_logins(tenant_id, user_login_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, scope_party_id) REFERENCES parties(tenant_id, party_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE NULLS NOT DISTINCT (tenant_id, user_login_id, security_group_code, scope_party_id, from_date)
);

CREATE INDEX idx_ulsg_login_active ON user_login_security_groups (tenant_id, user_login_id, status_id);
CREATE INDEX idx_ulsg_scope_party ON user_login_security_groups (tenant_id, scope_party_id) WHERE scope_party_id IS NOT NULL;

-- OFBiz PartyIdentification (party-entitymodel.xml): Temporal & verifiable statutory tax/safety IDs (CRA GST/HST BN, AB WCB, COR, EIN, DUNS)
CREATE TABLE party_identifications (
    party_identification_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                    UUID NOT NULL REFERENCES tenants(tenant_id),
    party_id                     UUID NOT NULL,
    party_identification_type_id VARCHAR(32) NOT NULL CHECK (party_identification_type_id IN (
                                     'CA_GST_BN', 'AB_WCB_NO', 'CA_COR_CERT',
                                     'US_EIN', 'DUNS', 'OEM_DEALER_LICENSE'
                                 )),
    id_value                     VARCHAR(64) NOT NULL,
    verified                     BOOLEAN NOT NULL DEFAULT FALSE,
    verified_by_user_login_id    UUID,
    verified_at                  TIMESTAMPTZ,
    from_date                    DATE NOT NULL DEFAULT CURRENT_DATE,
    thru_date                    DATE,
    created_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, party_id) REFERENCES parties(tenant_id, party_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, verified_by_user_login_id) REFERENCES user_logins(tenant_id, user_login_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    CHECK (NOT verified OR (verified_by_user_login_id IS NOT NULL AND verified_at IS NOT NULL)),
    UNIQUE (tenant_id, party_id, party_identification_type_id, from_date)
);
CREATE UNIQUE INDEX uq_party_identifications_active
    ON party_identifications (tenant_id, party_id, party_identification_type_id)
    WHERE thru_date IS NULL;
CREATE INDEX idx_party_idents_lookup ON party_identifications (tenant_id, party_identification_type_id, id_value);

-- ============================================================================
-- 2. Unified Content / DataResource Store — OFBiz Content Model (PG-First)
--    Zero AWS S3 in Phase 1; serves 3D .glb, CAD, Agreement PDFs & Field Photos
-- ============================================================================

-- OFBiz DataResource (unified metadata for catalog 3D/CAD, signed agreement PDFs & field claim evidence)
CREATE TABLE data_resources (
    data_resource_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    resource_scope          VARCHAR(24) NOT NULL CHECK (resource_scope IN (
                                'CATALOG_SHARED', 'AGREEMENT_SCOPED', 'CLAIM_SCOPED', 'TENANT_INTERNAL'
                            )),
    owner_party_id   UUID REFERENCES parties(party_id), -- NULL for CATALOG_SHARED / TENANT_INTERNAL; dealer party for AGREEMENT_SCOPED / CLAIM_SCOPED
    client_submission_id    UUID, -- offline mobile idempotency key for CLAIM_SCOPED uploads
    storage_provider        VARCHAR(24) NOT NULL DEFAULT 'PG_BYTEA'
                            CHECK (storage_provider IN ('PG_BYTEA', 'EXTERNAL_URI')),
    object_info_uri         TEXT, -- populated only when storage_provider = 'EXTERNAL_URI'
    data_resource_name      VARCHAR(255) NOT NULL,
    mime_type_id            VARCHAR(128) NOT NULL,
    byte_size               BIGINT NOT NULL CHECK (byte_size > 0),
    content_sha256          CHAR(64) NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
    viewer_config_json      JSONB NOT NULL DEFAULT '{}'::jsonb, -- camera presets, explosion scrub, PBR tone mapping for 3D GLB
    uploaded_by_user_login  UUID REFERENCES user_logins(user_login_id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (data_resource_id, tenant_id),
    UNIQUE (tenant_id, client_submission_id),
    CONSTRAINT chk_data_resource_storage CHECK (
        (storage_provider = 'PG_BYTEA' AND object_info_uri IS NULL AND (
            (resource_scope IN ('CATALOG_SHARED', 'TENANT_INTERNAL') AND byte_size <= 52428800)
            OR (resource_scope IN ('AGREEMENT_SCOPED', 'CLAIM_SCOPED') AND byte_size <= 20971520)
        ))
        OR (storage_provider = 'EXTERNAL_URI' AND NULLIF(BTRIM(object_info_uri), '') IS NOT NULL)
    ),
    CONSTRAINT chk_data_resource_scope_owner CHECK (
        (resource_scope IN ('CATALOG_SHARED', 'TENANT_INTERNAL') AND owner_party_id IS NULL)
        OR (resource_scope IN ('AGREEMENT_SCOPED', 'CLAIM_SCOPED') AND owner_party_id IS NOT NULL)
    )
);

CREATE INDEX idx_data_resources_scope ON data_resources (tenant_id, resource_scope, owner_party_id);

-- OFBiz OtherDataResource (isolated 1:1 PG BYTEA blob table; STORAGE EXTERNAL keeps TOAST off metadata scans)
CREATE TABLE data_resource_blobs (
    data_resource_id        UUID PRIMARY KEY,
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    data_resource_content   BYTEA NOT NULL,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (data_resource_id, tenant_id)
        REFERENCES data_resources (data_resource_id, tenant_id) ON DELETE CASCADE
);

ALTER TABLE data_resource_blobs ALTER COLUMN data_resource_content SET STORAGE EXTERNAL;

-- ============================================================================
-- 3. Agreement, Geo Hierarchy & Rule Engine — OFBiz Agreement × Geo (Module 2: 9 tenant tables; agreement_product_appls placed after products)
-- ============================================================================

-- OFBiz Geo (hierarchical territories: COUNTRY -> PROVINCE/STATE -> OILFIELD_BASIN / SALES_TERRITORY)
CREATE TABLE geos (
    tenant_id           UUID NOT NULL REFERENCES tenants(tenant_id),
    geo_id              VARCHAR(32) NOT NULL, -- e.g. 'CA', 'CA-AB', 'CA-BC-NE', 'CA-AB-NEBC', 'CA-AB-FMM'
    geo_type_id         VARCHAR(32) NOT NULL CHECK (geo_type_id IN (
                            'COUNTRY', 'PROVINCE', 'STATE', 'OILFIELD_BASIN', 'SALES_TERRITORY'
                        )),
    geo_name            VARCHAR(128) NOT NULL,
    geo_code            VARCHAR(32),
    abbreviation        VARCHAR(32),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, geo_id)
);

-- OFBiz GeoAssoc (territory containment graph, e.g. CA-AB-NEBC -> CA-AB, CA-BC-NE)
CREATE TABLE geo_assocs (
    tenant_id           UUID NOT NULL REFERENCES tenants(tenant_id),
    geo_id              VARCHAR(32) NOT NULL,
    geo_id_to           VARCHAR(32) NOT NULL,
    geo_assoc_type_id   VARCHAR(32) NOT NULL DEFAULT 'REGIONS'
                        CHECK (geo_assoc_type_id IN ('REGIONS', 'GROUP_MEMBER')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, geo_id, geo_id_to, geo_assoc_type_id),
    FOREIGN KEY (tenant_id, geo_id) REFERENCES geos(tenant_id, geo_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, geo_id_to) REFERENCES geos(tenant_id, geo_id) ON DELETE CASCADE,
    CHECK (geo_id <> geo_id_to)
);

-- OFBiz GeoPoint (framework/common/entitydef/entitymodel.xml:283 & FFV dddml/GeoPoint.yaml:2)
-- Canonical GPS pad & asset coordinates; replaces inline lat/lng/elevation on facilities.
CREATE TABLE geo_points (
    geo_point_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id              UUID NOT NULL REFERENCES tenants(tenant_id),
    geo_point_type_enum_id VARCHAR(32) NOT NULL,
    description            VARCHAR(255),
    data_source_id         VARCHAR(64),
    latitude               NUMERIC(10, 6) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude              NUMERIC(10, 6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    elevation              NUMERIC(10, 2) CHECK (elevation IS NULL OR elevation >= 0),
    elevation_uom_id       VARCHAR(16),
    information            TEXT,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, geo_point_id),
    UNIQUE (tenant_id, latitude, longitude)
);

-- OFBiz Agreement (supersedes distribution_agreements)

-- Canonical Apache OFBiz ContactMech (FFV TPCH single-table pattern: POSTAL_ADDRESS / TELECOM_NUMBER / EMAIL_ADDRESS / WEB_ADDRESS)
CREATE TABLE contact_mechs (
    contact_mech_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    owner_party_id          UUID NOT NULL REFERENCES parties(party_id),
    contact_mech_type_id    VARCHAR(32) NOT NULL CHECK (contact_mech_type_id IN (
                                'POSTAL_ADDRESS', 'TELECOM_NUMBER', 'EMAIL_ADDRESS', 'WEB_ADDRESS'
                            )),
    info_string             VARCHAR(255), -- email or URL
    ask_for_name            VARCHAR(128),
    address1                VARCHAR(255),
    address2                VARCHAR(255),
    city                    VARCHAR(128),
    state_province_geo_id   VARCHAR(32),
    postal_code             VARCHAR(32),
    country_geo_id          VARCHAR(32),
    geo_point_id            UUID,
    country_code            VARCHAR(16),
    area_code               VARCHAR(16),
    contact_number          VARCHAR(64),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, owner_party_id) REFERENCES parties(tenant_id, party_id),
    FOREIGN KEY (tenant_id, geo_point_id) REFERENCES geo_points(tenant_id, geo_point_id),
    UNIQUE (tenant_id, contact_mech_id)
);

CREATE INDEX idx_contact_mechs_tenant_owner ON contact_mechs (tenant_id, owner_party_id, contact_mech_type_id);

-- Canonical Apache OFBiz PartyContactMech (+ purpose type for temporal B2B billing/shipping/dispatch bindings)
CREATE TABLE party_contact_mechs (
    party_contact_mech_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL REFERENCES tenants(tenant_id),
    party_id                        UUID NOT NULL REFERENCES parties(party_id) ON DELETE CASCADE,
    contact_mech_id                 UUID NOT NULL REFERENCES contact_mechs(contact_mech_id) ON DELETE CASCADE,
    contact_mech_purpose_type_id    VARCHAR(48) NOT NULL CHECK (contact_mech_purpose_type_id IN (
                                        'BILLING_LOCATION', 'SHIPPING_LOCATION', 'PRIMARY_EMAIL',
                                        'AP_REMITTANCE_EMAIL', 'DISPATCH_24X7_PHONE', 'RMA_RETURN_DOCK'
                                    )),
    from_date                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                       TIMESTAMPTZ,
    verified                        BOOLEAN NOT NULL DEFAULT FALSE,
    allow_solicitation              BOOLEAN NOT NULL DEFAULT TRUE,
    comments                        TEXT,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, party_id) REFERENCES parties(tenant_id, party_id),
    FOREIGN KEY (tenant_id, contact_mech_id) REFERENCES contact_mechs(tenant_id, contact_mech_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, party_id, contact_mech_id, contact_mech_purpose_type_id, from_date)
);

CREATE INDEX idx_party_contact_mechs_tenant_party ON party_contact_mechs (tenant_id, party_id, contact_mech_purpose_type_id);

CREATE TABLE agreements (
    agreement_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(tenant_id),
    agreement_code      VARCHAR(64) NOT NULL, -- e.g. 'AGR-CA-2026-PH01'
    agreement_type_id   VARCHAR(32) NOT NULL DEFAULT 'DISTRIBUTION_AGREEMENT'
                        CHECK (agreement_type_id IN ('DISTRIBUTION_AGREEMENT', 'COMMISSION_AGREEMENT')),
    party_id_from       UUID NOT NULL REFERENCES parties(party_id), -- Equipment OEM
    party_id_to         UUID NOT NULL REFERENCES parties(party_id), -- Dealer / Rental House
    role_type_id_from   VARCHAR(48) NOT NULL DEFAULT 'TENANT_PRINCIPAL',
    role_type_id_to     VARCHAR(48) NOT NULL DEFAULT 'DEALER',
    exclusivity_type    VARCHAR(32) NOT NULL CHECK (exclusivity_type IN ('EXCLUSIVE', 'NON_EXCLUSIVE', 'SEMI_EXCLUSIVE')),
    currency_uom_id     CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (currency_uom_id IN ('USD', 'CAD')),
    status_id           VARCHAR(32) NOT NULL DEFAULT 'AGR_ACTIVE'
                        CHECK (status_id IN ('AGR_DRAFT', 'AGR_ACTIVE', 'AGR_TERMINATED')),
    from_date           DATE NOT NULL DEFAULT CURRENT_DATE,
    thru_date           DATE,
    row_version         INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, agreement_id),
    UNIQUE (tenant_id, agreement_code),
    CHECK (party_id_from <> party_id_to),
    CHECK (thru_date IS NULL OR thru_date >= from_date)
);

-- OFBiz temporal AgreementItem version slice + FieldTwin Deterministic Rule Engine
CREATE TABLE agreement_versions (
    version_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    agreement_id                UUID NOT NULL REFERENCES agreements(agreement_id) ON DELETE CASCADE,
    version_no                  INT NOT NULL CHECK (version_no >= 1),
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'DRAFT'
                                CHECK (status_id IN ('DRAFT', 'ACTIVE', 'SUPERSEDED')),
    effective_from              DATE NOT NULL,
    effective_to                DATE NOT NULL,
    discount_mode               VARCHAR(32) NOT NULL CHECK (discount_mode IN ('OFF_INVOICE', 'RETROACTIVE_REBATE', 'HYBRID')),
    tier_calc_method            VARCHAR(32) NOT NULL CHECK (tier_calc_method IN ('INCREMENTAL', 'CLIFF_RETROACTIVE', 'MIXED_BY_PROGRAM')),
    attainment_basis            VARCHAR(32) NOT NULL CHECK (attainment_basis IN ('PO_DATE', 'SHIP_DATE', 'INVOICE_DATE', 'PAID_DATE')),
    approved_labor_rate         NUMERIC(12, 2) NOT NULL CHECK (approved_labor_rate >= 0),
    travel_fee_cap              NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (travel_fee_cap >= 0),
    source_data_resource_id     UUID REFERENCES data_resources(data_resource_id) ON DELETE SET NULL, -- signed PDF in PG
    compiled_rule_json          JSONB NOT NULL,
    clause_provenance_json      JSONB NOT NULL DEFAULT '{}'::jsonb, -- R33/V5.3: JSON Pointer -> PDF page/section/quote/confidence/review_status
    drafted_by_user_login_id    UUID REFERENCES user_logins(user_login_id),
    activated_by_user_login_id  UUID REFERENCES user_logins(user_login_id),
    activated_at                TIMESTAMPTZ,
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, version_id),
    UNIQUE (agreement_id, version_no),
    CHECK (effective_to >= effective_from),
    CHECK (discount_mode <> 'HYBRID' OR tier_calc_method = 'MIXED_BY_PROGRAM'),
    CHECK (status_id <> 'ACTIVE' OR (activated_by_user_login_id IS NOT NULL AND clause_provenance_json <> '{}'::jsonb)),
    EXCLUDE USING gist (
        agreement_id WITH =,
        daterange(effective_from, effective_to, '[]') WITH &&
    ) WHERE (status_id = 'ACTIVE')
);

-- OFBiz AgreementTerm (supersedes discount_tiers; unifies volume tiers, payment terms, labor/travel/grace terms)
CREATE TABLE agreement_terms (
    agreement_term_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(tenant_id),
    version_id          UUID NOT NULL REFERENCES agreement_versions(version_id) ON DELETE CASCADE,
    term_type_id        VARCHAR(48) NOT NULL CHECK (term_type_id IN (
                            'VOLUME_DISCOUNT_TIER', 'FIN_PAYMENT_TERM', 'WARRANTY_DURATION_MONTHS',
                            'WARRANTY_MAX_HOURS', 'STOCK_GRACE_MONTHS', 'PARTS_STOCK_MINIMUM',
                            'CURE_PERIOD_DAYS', 'LABOR_RATE_CAP', 'TRAVEL_FEE_CAP',
                            'WEAR_EXCLUSION', 'PASS_THROUGH_OEM'
                        )),
    term_code           VARCHAR(32) NOT NULL,
    description         VARCHAR(255) NOT NULL,
    min_value           NUMERIC(18, 4) CHECK (min_value IS NULL OR min_value >= 0),
    max_value           NUMERIC(18, 4) CHECK (max_value IS NULL OR (min_value IS NOT NULL AND max_value > min_value)),
    min_quantity        INT CHECK (min_quantity IS NULL OR min_quantity >= 0),
    term_value          NUMERIC(18, 4), -- e.g. discount_rate_pct or dollar cap
    term_days           INT CHECK (term_days IS NULL OR term_days >= 0),
    text_value          TEXT,
    term_payload_json   JSONB NOT NULL DEFAULT '{}'::jsonb,
    UNIQUE (version_id, term_type_id, term_code)
);

-- OFBiz AgreementGeographicalApplic (normalizes territory applicability via FK -> geos)
CREATE TABLE agreement_geographical_appls (
    appl_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(tenant_id),
    version_id          UUID NOT NULL REFERENCES agreement_versions(version_id) ON DELETE CASCADE,
    geo_id              VARCHAR(32) NOT NULL, -- FK -> geos e.g. 'CA-AB-NEBC', 'CA-AB', 'CA-SK'
    FOREIGN KEY (tenant_id, geo_id) REFERENCES geos(tenant_id, geo_id),
    UNIQUE (version_id, geo_id)
);

-- FieldTwin shared baseline warranty policy templates (Tier C catalog)
CREATE TABLE warranty_policy_templates (
    template_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    policy_code             VARCHAR(64) NOT NULL,
    duration_months         INT NOT NULL CHECK (duration_months > 0),
    max_engine_hours        INT NOT NULL CHECK (max_engine_hours > 0),
    stock_grace_months      INT NOT NULL DEFAULT 6 CHECK (stock_grace_months >= 0),
    wear_exclusion_json     JSONB NOT NULL DEFAULT '[]'::jsonb,
    pass_through_oems_json  JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, policy_code)
);

-- ============================================================================
-- 4. Transaction & Quota Ledger (Module 3: 2 tenant tables — Append-Only)
-- ============================================================================

CREATE TABLE annual_quotas (
    quota_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    agreement_id                UUID NOT NULL REFERENCES agreements(agreement_id),
    channel_party_id             UUID NOT NULL REFERENCES parties(party_id),
    period_label                VARCHAR(32) NOT NULL, -- e.g. 'FY2026'
    period_start                DATE NOT NULL,
    period_end                  DATE NOT NULL,
    minimum_target_amount       NUMERIC(18, 4) NOT NULL CHECK (minimum_target_amount >= 0),
    minimum_target_units        INT CHECK (minimum_target_units IS NULL OR minimum_target_units >= 0),
    minimum_parts_stock_amount  NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (minimum_parts_stock_amount >= 0),
    current_parts_stock_amount  NUMERIC(18, 4) NOT NULL DEFAULT 0 CHECK (current_parts_stock_amount >= 0),
    ytd_qualifying_amount       NUMERIC(18, 4) NOT NULL DEFAULT 0,
    ytd_qualifying_units        INT NOT NULL DEFAULT 0,
    current_tier_term_id        UUID REFERENCES agreement_terms(agreement_term_id),
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'ACTIVE'
                                CHECK (status_id IN ('ACTIVE', 'AT_RISK', 'CURE_PERIOD', 'MET', 'BUY_UP_SETTLED', 'DOWNGRADED')),
    cure_deadline               DATE,
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, agreement_id, period_label),
    CHECK (period_end >= period_start),
    CHECK (cure_deadline IS NULL OR cure_deadline >= period_end)
);

CREATE TABLE sales_transactions (
    tx_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    channel_party_id         UUID NOT NULL REFERENCES parties(party_id),
    agreement_id            UUID NOT NULL REFERENCES agreements(agreement_id),
    applied_version_id      UUID REFERENCES agreement_versions(version_id),
    erp_doc_no              VARCHAR(128) NOT NULL,
    tx_type                 VARCHAR(32) NOT NULL CHECK (tx_type IN ('ORDER', 'INVOICE', 'CREDIT_RETURN')),
    item_category           VARCHAR(32) NOT NULL CHECK (item_category IN ('WHOLEGOODS', 'PARTS', 'ACCESSORIES', 'DEMO_UNIT', 'CLEARANCE')),
    unit_count              INT NOT NULL DEFAULT 0,
    gross_amount            NUMERIC(18, 4) NOT NULL,
    discount_amount         NUMERIC(18, 4) NOT NULL DEFAULT 0,
    net_amount              NUMERIC(18, 4) NOT NULL,
    currency_uom_id         CHAR(3) NOT NULL CHECK (currency_uom_id IN ('USD', 'CAD')),
    tx_date                 DATE NOT NULL,
    is_house_account        BOOLEAN NOT NULL DEFAULT FALSE,
    qualifies_for_tier      BOOLEAN NOT NULL DEFAULT TRUE,
    applied_tier_term_id    UUID REFERENCES agreement_terms(agreement_term_id),
    reversal_of_tx_id       UUID REFERENCES sales_transactions(tx_id),
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, erp_doc_no, tx_type),
    CHECK (net_amount = gross_amount - discount_amount),
    CHECK (
        (tx_type = 'CREDIT_RETURN' AND net_amount <= 0)
        OR (tx_type IN ('ORDER', 'INVOICE') AND net_amount >= 0)
    )
);

CREATE INDEX idx_sales_tx_dealer_date ON sales_transactions (tenant_id, channel_party_id, tx_date);

-- ============================================================================
-- 5. Unified Product, Category, Feature, Pricing, Supplier, Facility, Lot, Inventory, Variance, Transfer, FixedAsset, WorkEffort, TimeEntry & Maint Twin
--    (Module 4: 38 more -> 40 tenant tables with DataResource; plus Module 2 bridge agreement_product_appls; L0 -> L1 -> L2 -> L3)
-- ============================================================================

-- OFBiz Product (no static finished-good vs part enum; composition role derived from product_assocs)
CREATE TABLE products (
    product_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    product_code                VARCHAR(128) NOT NULL, -- e.g. 'G100-T4F', 'BF-4LTHB7P', 'ST-4420-12V', 'LH-750K'
    product_name                VARCHAR(255) NOT NULL,
    product_type_id             VARCHAR(24) NOT NULL DEFAULT 'GOOD' CHECK (product_type_id IN ('GOOD', 'SERVICE')),
    is_serialized               BOOLEAN NOT NULL DEFAULT FALSE,
    category_tags               TEXT[] NOT NULL DEFAULT '{}',
    default_template_id         UUID REFERENCES warranty_policy_templates(template_id),
    warranty_obligor_party_id   UUID REFERENCES parties(party_id), -- primary Tier-1 Component OEM Party; multi-supplier terms in supplier_products
    standard_unit_cost          NUMERIC(14, 4) CHECK (standard_unit_cost IS NULL OR standard_unit_cost >= 0), -- legacy fallback; canonical dated prices in product_prices
    specs_json                  JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, product_id),
    UNIQUE (tenant_id, product_code)
);

CREATE INDEX idx_products_category_tags ON products USING GIN (category_tags);

-- Canonical Apache OFBiz AgreementProductAppl (party-entitymodel.xml; logical Module 2 bridge placed after products for single-pass FK resolution):
-- Product-level contractual net price override & rebate-qualification carve-out per temporal AgreementVersion.
CREATE TABLE agreement_product_appls (
    agreement_product_appl_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    version_id                  UUID NOT NULL REFERENCES agreement_versions(version_id) ON DELETE CASCADE,
    product_id                  UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    price                       NUMERIC(14, 4) CHECK (price IS NULL OR price >= 0),
    currency_uom_id             CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (currency_uom_id IN ('USD', 'CAD')),
    qualifies_for_rebate        BOOLEAN NOT NULL DEFAULT TRUE,
    comments                    TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, version_id) REFERENCES agreement_versions(tenant_id, version_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id) ON DELETE CASCADE,
    UNIQUE (tenant_id, version_id, product_id)
);

CREATE INDEX idx_agreement_product_appls_ver ON agreement_product_appls (tenant_id, version_id, product_id);

-- Canonical Apache OFBiz ProductCategory (product-entitymodel.xml) x FFV ProductCategory.yaml:
-- Formal hierarchical product taxonomy (equipment families, wear-and-tear blacklist, dealer parts criticality & recall groups).
CREATE TABLE product_categories (
    product_category_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    product_category_code       VARCHAR(64) NOT NULL CHECK (NULLIF(BTRIM(product_category_code), '') IS NOT NULL),
    product_category_type_id    VARCHAR(32) NOT NULL CHECK (product_category_type_id IN (
                                    'EQUIPMENT_FAMILY', 'WEAR_AND_TEAR_BLACKLIST', 'PARTS_CRITICALITY',
                                    'RECALL_GROUP', 'CATALOG_GROUP'
                                )),
    primary_parent_category_id  UUID,
    category_name               VARCHAR(128) NOT NULL,
    description                 TEXT,
    show_in_select              BOOLEAN NOT NULL DEFAULT TRUE,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, product_category_id),
    UNIQUE (tenant_id, product_category_code),
    FOREIGN KEY (tenant_id, primary_parent_category_id) REFERENCES product_categories(tenant_id, product_category_id),
    CHECK (primary_parent_category_id IS NULL OR primary_parent_category_id <> product_category_id)
);

CREATE INDEX idx_product_categories_type ON product_categories (tenant_id, product_category_type_id);

-- Canonical Apache OFBiz ProductCategoryMember (product-entitymodel.xml):
-- Temporal many-to-many membership assigning Products to ProductCategories.
CREATE TABLE product_category_members (
    product_category_member_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    product_category_id         UUID NOT NULL REFERENCES product_categories(product_category_id) ON DELETE CASCADE,
    product_id                  UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    from_date                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                   TIMESTAMPTZ,
    sequence_num                INT NOT NULL DEFAULT 0,
    quantity                    NUMERIC(12, 4) CHECK (quantity IS NULL OR quantity > 0),
    comments                    TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, product_category_id) REFERENCES product_categories(tenant_id, product_category_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id) ON DELETE CASCADE,
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, product_category_id, product_id, from_date)
);

CREATE INDEX idx_product_category_members_prod ON product_category_members (tenant_id, product_id, product_category_id);

-- Canonical Apache OFBiz ProductFeature (product-entitymodel.xml):
-- Structured industrial equipment configuration options (Arctic -40C cold-climate kit, 480V/600V, CSA/HazLoc, double-wall containment).
CREATE TABLE product_features (
    product_feature_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    product_feature_code        VARCHAR(64) NOT NULL CHECK (NULLIF(BTRIM(product_feature_code), '') IS NOT NULL),
    product_feature_type_id     VARCHAR(32) NOT NULL CHECK (product_feature_type_id IN (
                                    'COLD_CLIMATE_KIT', 'VOLTAGE_CONFIG', 'SAFETY_CERT',
                                    'ENVIRONMENTAL_CONTAINMENT', 'POWER_OPTION'
                                )),
    description                 VARCHAR(255) NOT NULL,
    uom_id                      VARCHAR(16),
    number_specified            NUMERIC(12, 4),
    id_code                     VARCHAR(64),
    abbrev                      VARCHAR(32),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, product_feature_id),
    UNIQUE (tenant_id, product_feature_code)
);

CREATE INDEX idx_product_features_type ON product_features (tenant_id, product_feature_type_id);

-- Canonical Apache OFBiz ProductFeatureAppl (product-entitymodel.xml):
-- Temporal assignment of ProductFeatures to Products (STANDARD / OPTIONAL / REQUIRED / SELECTABLE).
CREATE TABLE product_feature_appls (
    product_feature_appl_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    product_id                  UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    product_feature_id          UUID NOT NULL REFERENCES product_features(product_feature_id) ON DELETE CASCADE,
    product_feature_appl_type_id VARCHAR(32) NOT NULL CHECK (product_feature_appl_type_id IN (
                                    'STANDARD_FEATURE', 'OPTIONAL_FEATURE', 'REQUIRED_FEATURE', 'SELECTABLE_FEATURE'
                                )),
    from_date                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                   TIMESTAMPTZ,
    sequence_num                INT NOT NULL DEFAULT 0,
    amount                      NUMERIC(14, 4) CHECK (amount IS NULL OR amount >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, product_feature_id) REFERENCES product_features(tenant_id, product_feature_id) ON DELETE CASCADE,
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, product_id, product_feature_id, from_date)
);

CREATE INDEX idx_product_feature_appls_prod ON product_feature_appls (tenant_id, product_id, product_feature_appl_type_id);

-- OFBiz GoodIdentification (replaces unindexed alt_identifiers_json for cross-system part/SKU reverse lookup)
CREATE TABLE good_identifications (
    ident_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    product_id                  UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    good_identification_type_id VARCHAR(32) NOT NULL CHECK (good_identification_type_id IN (
                                    'OEM_PART_NO', 'SUPPLIER_PART_NO', 'DEALER_SKU',
                                    'ERP_ITEM_NO', 'GTIN', 'UPC', 'HS_CODE'
                                )),
    id_value                    VARCHAR(128) NOT NULL CHECK (NULLIF(BTRIM(id_value), '') IS NOT NULL),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, product_id, good_identification_type_id, id_value)
);

CREATE INDEX idx_good_identifications_lookup ON good_identifications (tenant_id, good_identification_type_id, id_value);

-- OFBiz ProductContent (temporal link from Product to unified PG DataResource)
CREATE TABLE product_contents (
    product_content_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    product_id              UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    data_resource_id        UUID NOT NULL REFERENCES data_resources(data_resource_id) ON DELETE CASCADE,
    product_content_type_id VARCHAR(32) NOT NULL CHECK (product_content_type_id IN (
                                'EXPLODED_3D_GLB', 'PREVIEW_IMAGE', 'CAD_STEP', 'CAD_FBX',
                                'CAD_BLEND', 'SPEC_SHEET_PDF', 'WIRING_DIAGRAM', 'MANUAL_PDF', 'WARRANTY'
                            )),
    is_primary              BOOLEAN NOT NULL DEFAULT FALSE,
    from_date               DATE NOT NULL DEFAULT CURRENT_DATE,
    thru_date               DATE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, product_id, data_resource_id, product_content_type_id, from_date)
);

CREATE UNIQUE INDEX idx_product_contents_primary
    ON product_contents (tenant_id, product_id, product_content_type_id)
    WHERE is_primary = TRUE AND thru_date IS NULL;

-- OFBiz ProductAssoc (optional many-to-many temporal BOM / substitute / accessory graph)
CREATE TABLE product_assocs (
    assoc_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    product_id              UUID NOT NULL REFERENCES products(product_id),
    product_id_to           UUID NOT NULL REFERENCES products(product_id),
    product_assoc_type_id   VARCHAR(32) NOT NULL CHECK (product_assoc_type_id IN (
                                'PRODUCT_COMPONENT', 'ENGINEER_COMPONENT', 'MANUF_COMPONENT',
                                'PRODUCT_SUBSTITUTE', 'PRODUCT_OBSOLESCENCE',
                                'PRODUCT_ACCESSORY', 'PRODUCT_REPAIR_SRV'
                            )),
    from_date               DATE NOT NULL DEFAULT CURRENT_DATE,
    thru_date               DATE,
    quantity                NUMERIC(12, 4) NOT NULL DEFAULT 1 CHECK (quantity > 0),
    uom_code                VARCHAR(16) NOT NULL DEFAULT 'EA',
    sequence_num            INT NOT NULL DEFAULT 0,
    callout_code            VARCHAR(16), -- optional 3D exploded-view callout badge ('01'..'12')
    data_resource_id        UUID REFERENCES data_resources(data_resource_id) ON DELETE SET NULL,
    mesh_node_id            VARCHAR(128),
    mesh_binding_json       JSONB NOT NULL DEFAULT '{}'::jsonb,
    instruction             TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (product_id <> product_id_to),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, product_id, product_id_to, product_assoc_type_id, from_date)
);

CREATE INDEX idx_product_assocs_parent ON product_assocs (tenant_id, product_id, product_assoc_type_id);
CREATE INDEX idx_product_assocs_child ON product_assocs (tenant_id, product_id_to);
CREATE INDEX idx_product_assocs_active ON product_assocs (tenant_id, product_id, product_assoc_type_id, from_date) WHERE thru_date IS NULL;
CREATE INDEX idx_product_assocs_callout_active ON product_assocs (tenant_id, product_id, callout_code) WHERE thru_date IS NULL AND callout_code IS NOT NULL;

-- Canonical Apache OFBiz ProductPrice (product-entitymodel.xml:2506):
-- Multi-currency, dated catalog / dealer-net / warranty-reimbursement / OEM-cost price schedule.
-- Tier B RLS restricts dealer sessions strictly to LIST_PRICE / DEALER_NET / WARRANTY_REIMB, hiding OEM DEFAULT_COST & AVERAGE_COST.
CREATE TABLE product_prices (
    product_price_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    product_id                  UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    product_price_type_id       VARCHAR(32) NOT NULL CHECK (product_price_type_id IN (
                                    'LIST_PRICE', 'DEALER_NET', 'WARRANTY_REIMB', 'DEFAULT_COST', 'AVERAGE_COST'
                                )),
    product_price_purpose_id    VARCHAR(32) NOT NULL DEFAULT 'PURCHASE' CHECK (product_price_purpose_id IN (
                                    'PURCHASE', 'WARRANTY_CLAIM', 'COMPONENT_PRICE', 'DEALER_STOCK_VALUATION'
                                )),
    currency_uom_id             CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (currency_uom_id IN ('USD', 'CAD')),
    product_store_group_id      VARCHAR(32) NOT NULL DEFAULT '_NA_', -- e.g. '_NA_', 'CA_OILFIELD', 'US_GULF'
    from_date                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                   TIMESTAMPTZ,
    price                       NUMERIC(14, 4) NOT NULL CHECK (price >= 0),
    term_uom_id                 VARCHAR(16) NOT NULL DEFAULT 'EA',
    tax_in_price                BOOLEAN NOT NULL DEFAULT FALSE,
    created_by_user_login_id    UUID REFERENCES user_logins(user_login_id),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, product_id, product_price_type_id, product_price_purpose_id, currency_uom_id, product_store_group_id, from_date)
);

CREATE INDEX idx_product_prices_lookup
    ON product_prices (tenant_id, product_id, product_price_type_id, currency_uom_id, from_date DESC);

-- Canonical Apache OFBiz SupplierProduct (product-entitymodel.xml:4832 x FFV SupplierProduct.yaml):
-- Temporal Tier-1 Component OEM supply catalog (Kubota / Kohler / ComAp / Nidec vendor SKU, lead time, MOQ & OEM upstream price).
CREATE TABLE supplier_products (
    supplier_product_seq_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    product_id                  UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    party_id                    UUID NOT NULL REFERENCES parties(party_id), -- Tier-1 Component OEM / supplier Party
    available_from_date         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    available_thru_date         TIMESTAMPTZ,
    supplier_pref_order_id      VARCHAR(24) NOT NULL DEFAULT '10_MAIN_SUPPL' CHECK (supplier_pref_order_id IN (
                                    '10_MAIN_SUPPL', '20_ALT_SUPPL', '90_OBSOLETE'
                                )),
    minimum_order_quantity      NUMERIC(12, 2) NOT NULL DEFAULT 1 CHECK (minimum_order_quantity > 0),
    quantity_uom_id             VARCHAR(16) NOT NULL DEFAULT 'EA',
    currency_uom_id             CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (currency_uom_id IN ('USD', 'CAD')),
    last_price                  NUMERIC(14, 4) CHECK (last_price IS NULL OR last_price >= 0),
    shipping_price              NUMERIC(14, 4) CHECK (shipping_price IS NULL OR shipping_price >= 0),
    standard_lead_time_days     NUMERIC(8, 2) CHECK (standard_lead_time_days IS NULL OR standard_lead_time_days >= 0),
    supplier_product_id         VARCHAR(128) NOT NULL CHECK (NULLIF(BTRIM(supplier_product_id), '') IS NOT NULL),
    supplier_product_name       VARCHAR(255),
    can_drop_ship               BOOLEAN NOT NULL DEFAULT FALSE,
    agreement_id                UUID,
    comments                    TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id),
    FOREIGN KEY (tenant_id, party_id) REFERENCES parties(tenant_id, party_id),
    FOREIGN KEY (tenant_id, agreement_id) REFERENCES agreements(tenant_id, agreement_id),
    CHECK (available_thru_date IS NULL OR available_thru_date >= available_from_date),
    UNIQUE (tenant_id, product_id, party_id, currency_uom_id, minimum_order_quantity, available_from_date)
);

CREATE INDEX idx_supplier_products_prod ON supplier_products (tenant_id, product_id, supplier_pref_order_id);
CREATE INDEX idx_supplier_products_party_sku ON supplier_products (tenant_id, party_id, supplier_product_id);

-- OFBiz WorkEffort (ROU_TASK) + WorkEffortGoodStandard SRT template projection (optional; uncoupled for L0)
CREATE TABLE standard_repair_times (
    srt_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                 UUID NOT NULL REFERENCES tenants(tenant_id),
    product_id                UUID NOT NULL REFERENCES products(product_id),
    context_parent_product_id UUID REFERENCES products(product_id),
    srt_code                  VARCHAR(64) NOT NULL, -- maps to WorkEffort.workEffortId template code
    operation_name            VARCHAR(255) NOT NULL,
    standard_hours            NUMERIC(6, 2) NOT NULL CHECK (standard_hours > 0),
    CHECK (context_parent_product_id IS NULL OR context_parent_product_id <> product_id),
    UNIQUE NULLS NOT DISTINCT (tenant_id, product_id, context_parent_product_id, srt_code)
);

-- OFBiz ProductMaint (product-entitymodel.xml:3251 & assetmaint/ProductForms.xml:116):
-- 250h/500h/1000h preventive maintenance templates driving FixedAssetMaint schedules.
CREATE TABLE product_maints (
    product_maint_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id              UUID NOT NULL REFERENCES tenants(tenant_id),
    product_id             UUID NOT NULL REFERENCES products(product_id),
    product_maint_seq_id   VARCHAR(20) NOT NULL,
    product_maint_type_id  VARCHAR(32) NOT NULL CHECK (product_maint_type_id IN (
                               'PREVENTIVE_250H', 'PREVENTIVE_500H', 'PREVENTIVE_1000H',
                               'PDI_INSPECTION', 'ANNUAL_CERTIFICATION'
                           )),
    maint_name             VARCHAR(120) NOT NULL,
    interval_quantity      NUMERIC(10, 2) CHECK (interval_quantity IS NULL OR interval_quantity > 0),
    interval_uom_id        VARCHAR(16) NOT NULL DEFAULT 'TF_hr',
    interval_meter_type_id VARCHAR(32) NOT NULL DEFAULT 'MOTOR_TIME'
                           CHECK (interval_meter_type_id IN ('MOTOR_TIME', 'ODOMETER', 'USE_COUNT', 'TACHOMETER')),
    repeat_count           INTEGER CHECK (repeat_count IS NULL OR repeat_count >= 0),
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, product_id, product_maint_seq_id)
);
CREATE INDEX idx_product_maints_template ON product_maints (tenant_id, product_id, product_maint_type_id);

-- OFBiz Facility + geo_point_id FK -> geo_points (OEM warehouses, RMA inspection centers, dealer yards, service shops & oilfield pads)
CREATE TABLE facilities (
    facility_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    facility_code               VARCHAR(64) NOT NULL, -- e.g. 'FAC-AB-REDDEER-14', 'FAC-OEM-RMA-EDM'
    facility_type_id            VARCHAR(32) NOT NULL CHECK (facility_type_id IN (
                                    'OEM_WAREHOUSE', 'DEALER_YARD', 'SERVICE_SHOP',
                                    'OILFIELD_PAD', 'RMA_INSPECTION_CENTER', 'COMPONENT_OEM_RETURN_DOCK'
                                )),
    owner_party_id              UUID NOT NULL REFERENCES parties(party_id),
    facility_name               VARCHAR(255) NOT NULL,
    geo_id                      VARCHAR(32), -- FK -> geos e.g. 'CA-AB', 'CA-AB-FMM'
    geo_point_id                UUID, -- canonical OFBiz Facility.geoPointId -> geo_points
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'FACILITY_ACTIVE'
                                CHECK (status_id IN ('FACILITY_ACTIVE', 'FACILITY_INACTIVE')),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, geo_id) REFERENCES geos(tenant_id, geo_id),
    primary_contact_mech_id     UUID, -- canonical OFBiz ContactMech for shipping dock / dispatch contact
    FOREIGN KEY (tenant_id, geo_point_id) REFERENCES geo_points(tenant_id, geo_point_id),
    FOREIGN KEY (tenant_id, primary_contact_mech_id) REFERENCES contact_mechs(tenant_id, contact_mech_id),
    UNIQUE (tenant_id, facility_id),
    UNIQUE (tenant_id, facility_code)
);

CREATE INDEX idx_facilities_owner_type ON facilities (tenant_id, owner_party_id, facility_type_id);
CREATE INDEX idx_facilities_geo ON facilities (tenant_id, geo_id);
CREATE INDEX idx_facilities_geo_point ON facilities (tenant_id, geo_point_id) WHERE geo_point_id IS NOT NULL;

-- Canonical Apache OFBiz FacilityContactMech (+ FacilityContactMechPurpose, product-entitymodel.xml:1158-1208 x FFV FacilityContactMech.yaml):
-- Multi-purpose temporal contact bindings (shipping dock, RMA return dock, 24x7 pad dispatch phone + radio/bay extension) per Facility.
CREATE TABLE facility_contact_mechs (
    facility_contact_mech_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL REFERENCES tenants(tenant_id),
    facility_id                     UUID NOT NULL REFERENCES facilities(facility_id) ON DELETE CASCADE,
    contact_mech_id                 UUID NOT NULL REFERENCES contact_mechs(contact_mech_id) ON DELETE CASCADE,
    contact_mech_purpose_type_id    VARCHAR(48) NOT NULL CHECK (contact_mech_purpose_type_id IN (
                                        'SHIPPING_LOCATION', 'RMA_RETURN_DOCK', 'BILLING_LOCATION',
                                        'PRIMARY_PHONE', 'DISPATCH_24X7_PHONE', 'PRIMARY_EMAIL'
                                    )),
    extension                       VARCHAR(32), -- dock bay or oilfield radio channel extension
    from_date                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                       TIMESTAMPTZ,
    comments                        TEXT,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, contact_mech_id) REFERENCES contact_mechs(tenant_id, contact_mech_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, facility_id, contact_mech_id, contact_mech_purpose_type_id, from_date)
);

CREATE INDEX idx_facility_contact_mechs_fac
    ON facility_contact_mechs (tenant_id, facility_id, contact_mech_purpose_type_id);

-- Canonical Apache OFBiz FacilityParty (product-entitymodel.xml:1232):
-- Temporal assignment of facility managers, RMA inspectors, service managers, field techs & pad operators per Facility.
CREATE TABLE facility_parties (
    facility_party_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    facility_id                 UUID NOT NULL REFERENCES facilities(facility_id) ON DELETE CASCADE,
    party_id                    UUID NOT NULL REFERENCES parties(party_id) ON DELETE CASCADE,
    role_type_id                VARCHAR(32) NOT NULL CHECK (role_type_id IN (
                                    'FACILITY_MANAGER', 'RMA_INSPECTOR', 'SERVICE_MANAGER',
                                    'FIELD_TECH', 'SITE_OPERATOR'
                                )),
    from_date                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                   TIMESTAMPTZ,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, party_id) REFERENCES parties(tenant_id, party_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, facility_id, party_id, role_type_id, from_date)
);

CREATE INDEX idx_facility_parties_lookup
    ON facility_parties (tenant_id, facility_id, role_type_id);
CREATE INDEX idx_facility_parties_party
    ON facility_parties (tenant_id, party_id);

-- Canonical Apache OFBiz / FFV FacilityAssoc (FFV dddml/FacilityAssoc.yaml):
-- Temporal directed facility topology (e.g. Dealer Yard -> Mobile Service Truck home/replenish, Pad -> Hub, RMA routing).
CREATE TABLE facility_assocs (
    facility_assoc_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    facility_id                 UUID NOT NULL REFERENCES facilities(facility_id) ON DELETE CASCADE,
    facility_id_to              UUID NOT NULL REFERENCES facilities(facility_id) ON DELETE CASCADE,
    facility_assoc_type_id      VARCHAR(32) NOT NULL CHECK (facility_assoc_type_id IN (
                                    'SUB_FACILITY', 'REPLENISH_SOURCE', 'MOBILE_TRUCK_HOME', 'RMA_ROUTING_DEST'
                                )),
    from_date                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                   TIMESTAMPTZ,
    sequence_num                INT NOT NULL DEFAULT 0,
    reason                      VARCHAR(255),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, facility_id_to) REFERENCES facilities(tenant_id, facility_id) ON DELETE CASCADE,
    CHECK (facility_id <> facility_id_to),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, facility_id, facility_id_to, facility_assoc_type_id, from_date)
);

CREATE INDEX idx_facility_assocs_from ON facility_assocs (tenant_id, facility_id, facility_assoc_type_id);
CREATE INDEX idx_facility_assocs_to ON facility_assocs (tenant_id, facility_id_to, facility_assoc_type_id);

-- OFBiz FixedAsset (supersedes equipment_assets; adds parent_fixed_asset_id & current_facility_id)

-- Canonical Apache OFBiz FacilityLocation (x FFV FacilityLocation.yaml: structured warehouse/yard bin hierarchy)
CREATE TABLE facility_locations (
    facility_location_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    facility_id             UUID NOT NULL REFERENCES facilities(facility_id) ON DELETE CASCADE,
    location_seq_id         VARCHAR(20) NOT NULL, -- e.g. 'A01-S02-L01', 'B02-S01-L02'
    location_type_enum_id   VARCHAR(32) NOT NULL DEFAULT 'FLT_PICKLOC' CHECK (location_type_enum_id IN (
                                'FLT_PICKLOC', 'FLT_BULK', 'FLT_RMA_HOLD', 'FLT_YARD_BAY'
                            )),
    area_id                 VARCHAR(20),
    aisle_id                VARCHAR(20),
    section_id              VARCHAR(20),
    level_id                VARCHAR(20),
    position_id             VARCHAR(20),
    geo_point_id            UUID,
    active                  BOOLEAN NOT NULL DEFAULT TRUE,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, geo_point_id) REFERENCES geo_points(tenant_id, geo_point_id),
    UNIQUE (tenant_id, facility_id, location_seq_id)
);

CREATE INDEX idx_facility_locations_tenant_fac ON facility_locations (tenant_id, facility_id, location_type_enum_id);

-- Canonical Apache OFBiz ProductFacility (per-facility contractual safety stock & reorder policy)
CREATE TABLE product_facilities (
    product_facility_id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    product_id                  UUID NOT NULL REFERENCES products(product_id) ON DELETE CASCADE,
    facility_id                 UUID NOT NULL REFERENCES facilities(facility_id) ON DELETE CASCADE,
    minimum_stock               NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (minimum_stock >= 0),
    reorder_quantity            NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (reorder_quantity >= 0),
    days_to_ship                INTEGER CHECK (days_to_ship IS NULL OR days_to_ship >= 0),
    replenish_method_enum_id    VARCHAR(32) DEFAULT 'REORDER_MIN_MAX',
    last_inventory_count        NUMERIC(12, 2),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id),
    UNIQUE (tenant_id, product_id, facility_id)
);

CREATE INDEX idx_product_facilities_tenant_fac ON product_facilities (tenant_id, facility_id, product_id);

CREATE TABLE fixed_assets (
    fixed_asset_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL REFERENCES tenants(tenant_id),
    fixed_asset_type_id             VARCHAR(32) NOT NULL DEFAULT 'PRODUCTION_EQUIPMENT'
                                    CHECK (fixed_asset_type_id IN ('PRODUCTION_EQUIPMENT', 'RENTAL_EQUIPMENT', 'MAJOR_COMPONENT')),
    parent_fixed_asset_id           UUID REFERENCES fixed_assets(fixed_asset_id), -- optional parent whole-unit for serialized engine/alternator
    instance_of_product_id          UUID NOT NULL REFERENCES products(product_id),
    serial_number                   VARCHAR(128) NOT NULL,
    build_revision                  VARCHAR(32),
    selling_party_id         UUID NOT NULL REFERENCES parties(party_id),
    custodian_party_id UUID REFERENCES parties(party_id),
    end_user_party_id               UUID REFERENCES parties(party_id), -- optional End-User / House Account Party
    current_facility_id             UUID REFERENCES facilities(facility_id), -- physical pad, yard, or service shop
    lifecycle_status                VARCHAR(32) NOT NULL DEFAULT 'MANUFACTURED'
                                    CHECK (lifecycle_status IN (
                                        'MANUFACTURED', 'IN_DEALER_STOCK', 'IN_RENTAL_FLEET',
                                        'IN_SERVICE', 'WARRANTY_EXPIRED', 'DECOMMISSIONED'
                                    )),
    manufactured_at                 DATE NOT NULL,
    shipped_to_channel_at            DATE,
    in_service_at                   DATE,
    stock_grace_limit_months        INT NOT NULL DEFAULT 6 CHECK (stock_grace_limit_months >= 0),
    latest_meter_value              NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (latest_meter_value >= 0),
    latest_meter_verified_at        TIMESTAMPTZ,
    jobsite_geo_id                  VARCHAR(64),
    row_version                     INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, fixed_asset_id),
    UNIQUE (tenant_id, serial_number),
    CHECK (parent_fixed_asset_id IS NULL OR parent_fixed_asset_id <> fixed_asset_id),
    CHECK (shipped_to_channel_at IS NULL OR shipped_to_channel_at >= manufactured_at)
);

CREATE INDEX idx_fixed_assets_selling_status ON fixed_assets (tenant_id, selling_party_id, lifecycle_status);
CREATE INDEX idx_fixed_assets_facility ON fixed_assets (tenant_id, current_facility_id) WHERE current_facility_id IS NOT NULL;

-- Canonical Apache OFBiz PartyFixedAssetAssignment (accounting-entitymodel.xml):
-- Temporal rental-fleet / lessee / custodian / subcontractor custody history on fixed_assets
-- (replaces ad-hoc custody logs; mirrors OFBiz 4-part natural key partyId + roleTypeId + fixedAssetId + fromDate).
CREATE TABLE party_fixed_asset_assignments (
    party_fixed_asset_assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL REFERENCES tenants(tenant_id),
    party_id                        UUID NOT NULL REFERENCES parties(party_id),
    role_type_id                    VARCHAR(48) NOT NULL CHECK (role_type_id IN (
                                        'RENTAL_HOUSE', 'LESSEE', 'CUSTODIAN',
                                        'SUBCONTRACTOR', 'OPERATOR', 'SERVICING_DEALER'
                                    )),
    fixed_asset_id                  UUID NOT NULL REFERENCES fixed_assets(fixed_asset_id) ON DELETE CASCADE,
    from_date                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                       TIMESTAMPTZ,
    allocated_date                  TIMESTAMPTZ,
    status_id                       VARCHAR(32) NOT NULL DEFAULT 'FA_ASGN_ASSIGNED' CHECK (status_id IN (
                                        'FA_ASGN_REQUESTED', 'FA_ASGN_ASSIGNED',
                                        'FA_ASGN_RETURNED', 'FA_ASGN_CANCELLED'
                                    )),
    comments                        TEXT,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, party_id) REFERENCES parties(tenant_id, party_id),
    FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, party_id, role_type_id, fixed_asset_id, from_date)
);

CREATE INDEX idx_pfaa_asset_active ON party_fixed_asset_assignments (tenant_id, fixed_asset_id, from_date DESC)
    WHERE thru_date IS NULL;
CREATE INDEX idx_pfaa_party_role ON party_fixed_asset_assignments (tenant_id, party_id, role_type_id, status_id);

-- Canonical Apache OFBiz Lot (product-entitymodel.xml:2349) x FFV Lot.yaml:
-- Formal manufacturing/supplier batch master for safety recall tracking, shelf-life expiration & defect lot tracing.
CREATE TABLE lots (
    lot_id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    lot_code                    VARCHAR(64) NOT NULL CHECK (NULLIF(BTRIM(lot_code), '') IS NOT NULL),
    product_id                  UUID NOT NULL REFERENCES products(product_id),
    supplier_party_id           UUID REFERENCES parties(party_id),
    quantity                    NUMERIC(12, 2) CHECK (quantity IS NULL OR quantity >= 0),
    creation_date               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expiration_date             TIMESTAMPTZ,
    recall_status               VARCHAR(24) NOT NULL DEFAULT 'CLEAR' CHECK (recall_status IN (
                                    'CLEAR', 'MONITOR', 'RECALLED'
                                )),
    notes                       TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id),
    FOREIGN KEY (tenant_id, supplier_party_id) REFERENCES parties(tenant_id, party_id),
    CHECK (expiration_date IS NULL OR expiration_date >= creation_date),
    UNIQUE (tenant_id, lot_id),
    UNIQUE (tenant_id, lot_code)
);

CREATE INDEX idx_lots_product_recall ON lots (tenant_id, product_id, recall_status);

-- OFBiz InventoryItem (FFV-aligned: backs P12 $75K minimum dealer spare parts stock covenant, parts aging & Lot FK)
CREATE TABLE inventory_items (
    inventory_item_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    inventory_item_type_id      VARCHAR(32) NOT NULL DEFAULT 'NON_SERIAL_INV_ITEM'
                                CHECK (inventory_item_type_id IN ('NON_SERIAL_INV_ITEM', 'SERIALIZED_INV_ITEM')),
    product_id                  UUID NOT NULL REFERENCES products(product_id),
    facility_id                 UUID NOT NULL REFERENCES facilities(facility_id),
    owner_party_id              UUID NOT NULL REFERENCES parties(party_id),
    fixed_asset_id              UUID REFERENCES fixed_assets(fixed_asset_id) ON DELETE SET NULL,
    lot_id                      UUID, -- canonical OFBiz InventoryItem.lotId -> lots(tenant_id, lot_id)
    location_seq_id             VARCHAR(20), -- canonical OFBiz FacilityLocation.locationSeqId
    bin_number                  VARCHAR(32), -- legacy display label
    quantity_on_hand_total      NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (quantity_on_hand_total >= 0),
    available_to_promise_total  NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (available_to_promise_total >= 0),
    unit_cost                   NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
    currency_uom_id             CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (currency_uom_id IN ('USD', 'CAD')),
    datetime_received           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (available_to_promise_total <= quantity_on_hand_total),
    CHECK (
        (inventory_item_type_id = 'NON_SERIAL_INV_ITEM' AND fixed_asset_id IS NULL)
        OR (inventory_item_type_id = 'SERIALIZED_INV_ITEM' AND fixed_asset_id IS NOT NULL AND quantity_on_hand_total <= 1)
    ),
    FOREIGN KEY (tenant_id, lot_id) REFERENCES lots(tenant_id, lot_id),
    FOREIGN KEY (tenant_id, facility_id, location_seq_id) REFERENCES facility_locations(tenant_id, facility_id, location_seq_id),
    UNIQUE (tenant_id, inventory_item_id)
);

CREATE INDEX idx_inventory_items_owner_facility ON inventory_items (tenant_id, owner_party_id, facility_id);
CREATE INDEX idx_inventory_items_product ON inventory_items (tenant_id, product_id);
CREATE INDEX idx_inventory_items_lot ON inventory_items (tenant_id, lot_id) WHERE lot_id IS NOT NULL;

-- OFBiz FixedAssetIdent (replaces ad-hoc engine_serial_number + major_component_serials_json)
CREATE TABLE fixed_asset_idents (
    ident_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    fixed_asset_id              UUID NOT NULL REFERENCES fixed_assets(fixed_asset_id) ON DELETE CASCADE,
    fixed_asset_ident_type_id   VARCHAR(32) NOT NULL CHECK (fixed_asset_ident_type_id IN (
                                    'SERIAL_NUMBER', 'ENGINE_SERIAL', 'ALTERNATOR_SERIAL',
                                    'AIR_END_SERIAL', 'AXLE_SERIAL', 'ECU_SERIAL', 'VIN', 'TELEMATICS_ID'
                                )),
    id_value                    VARCHAR(128) NOT NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, fixed_asset_id, fixed_asset_ident_type_id)
);

-- OFBiz FixedAssetRegistration (accounting-entitymodel.xml): CSA electrical, EPA Tier 4 Final, trailer plate & ABSA fuel tank compliance
CREATE TABLE fixed_asset_registrations (
    fixed_asset_registration_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    fixed_asset_id              UUID NOT NULL,
    registration_type_id        VARCHAR(32) NOT NULL CHECK (registration_type_id IN (
                                    'CSA_ELECTRICAL', 'EPA_TIER4_FINAL', 'TRAILER_PLATE', 'ABSA_FUEL_TANK'
                                )),
    from_date                   TIMESTAMPTZ NOT NULL,
    thru_date                   TIMESTAMPTZ,
    registration_date           TIMESTAMPTZ,
    gov_agency_party_id         UUID REFERENCES parties(party_id),
    registration_number         VARCHAR(64),
    license_number              VARCHAR(64),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
    UNIQUE (tenant_id, fixed_asset_id, registration_type_id, from_date),
    CHECK (thru_date IS NULL OR thru_date >= from_date)
);
CREATE INDEX idx_fa_registrations_expiry ON fixed_asset_registrations (tenant_id, fixed_asset_id, thru_date);

CREATE INDEX idx_fixed_asset_idents_lookup ON fixed_asset_idents (tenant_id, fixed_asset_ident_type_id, id_value);

-- FieldTwin Oilfield Extension: locks dual-clock warranty snapshot at PDI / IN_RENTAL_FLEET date
CREATE TABLE asset_warranty_coverages (
    coverage_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    fixed_asset_id              UUID NOT NULL REFERENCES fixed_assets(fixed_asset_id) ON DELETE CASCADE,
    template_id                 UUID REFERENCES warranty_policy_templates(template_id),
    coverage_scope              VARCHAR(32) NOT NULL DEFAULT 'WHOLE_MACHINE'
                                CHECK (coverage_scope IN ('WHOLE_MACHINE', 'COMPONENT_OEM', 'REPLACED_PART')),
    effective_start_date        DATE NOT NULL,
    expires_at_date             DATE NOT NULL,
    max_engine_hours            INT NOT NULL CHECK (max_engine_hours > 0),
    policy_snapshot_json        JSONB NOT NULL,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (expires_at_date >= effective_start_date)
);

CREATE INDEX idx_asset_warranty_coverages_asset ON asset_warranty_coverages (tenant_id, fixed_asset_id);

-- OFBiz FixedAssetMeter + ProductMeterType (supersedes meter_readings; supports MOTOR_TIME, ODOMETER, USE_COUNT)
CREATE TABLE fixed_asset_meters (
    meter_reading_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    fixed_asset_id              UUID NOT NULL REFERENCES fixed_assets(fixed_asset_id),
    product_meter_type_id       VARCHAR(32) NOT NULL DEFAULT 'MOTOR_TIME'
                                CHECK (product_meter_type_id IN ('MOTOR_TIME', 'ODOMETER', 'USE_COUNT', 'TACHOMETER')),
    client_submission_id        UUID, -- offline mobile idempotency key
    meter_value                 NUMERIC(10, 2) NOT NULL CHECK (meter_value >= 0),
    reading_source              VARCHAR(32) NOT NULL CHECK (reading_source IN ('MANUAL_PHOTO', 'ERP_IMPORT', 'IOT_TELEMATICS')),
    ocr_confidence              NUMERIC(4, 3) CHECK (ocr_confidence IS NULL OR (ocr_confidence >= 0 AND ocr_confidence <= 1)),
    maint_hist_seq_id           VARCHAR(20), -- OFBiz FixedAssetMeter.maintHistSeqId
    evidence_data_resource_id   UUID,
    recorded_by_user_login_id   UUID REFERENCES user_logins(user_login_id),
    reading_date                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, evidence_data_resource_id) REFERENCES data_resources(tenant_id, data_resource_id) ON DELETE SET NULL,
    UNIQUE (tenant_id, client_submission_id)
);

CREATE INDEX idx_fixed_asset_meters_time ON fixed_asset_meters (tenant_id, fixed_asset_id, product_meter_type_id, reading_date DESC);

-- OFBiz FixedAssetGeoPoint (accounting-entitymodel.xml:735): temporal GPS pad & asset location history
CREATE TABLE fixed_asset_geo_points (
    fixed_asset_geo_point_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                UUID NOT NULL REFERENCES tenants(tenant_id),
    fixed_asset_id           UUID NOT NULL,
    geo_point_id             UUID NOT NULL,
    from_date                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                TIMESTAMPTZ,
    recorded_by_party_id     UUID REFERENCES parties(party_id),
    created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
    FOREIGN KEY (tenant_id, geo_point_id) REFERENCES geo_points(tenant_id, geo_point_id),
    UNIQUE (tenant_id, fixed_asset_id, geo_point_id, from_date),
    CHECK (thru_date IS NULL OR thru_date >= from_date)
);
CREATE INDEX idx_fa_geo_points_history ON fixed_asset_geo_points (tenant_id, fixed_asset_id, from_date DESC);

-- Canonical Apache OFBiz WorkEffort (workeffort-entitymodel.xml x ofbiz-plugins/assetmaint x FFV WorkEffort.yaml):
-- Executable field repair, PDI commissioning, PM & warranty inspection work orders (bridges FixedAssetMaint, ItemIssuance & CustRequest).
CREATE TABLE work_efforts (
    work_effort_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    work_effort_code            VARCHAR(64) NOT NULL CHECK (NULLIF(BTRIM(work_effort_code), '') IS NOT NULL),
    work_effort_type_id         VARCHAR(32) NOT NULL CHECK (work_effort_type_id IN (
                                    'MAINTENANCE', 'FIELD_REPAIR', 'PDI_COMMISSIONING', 'WARRANTY_INSPECTION'
                                )),
    current_status_id           VARCHAR(32) NOT NULL DEFAULT 'WE_SCHEDULED' CHECK (current_status_id IN (
                                    'WE_SCHEDULED', 'WE_IN_PROGRESS', 'WE_COMPLETED', 'WE_CANCELLED'
                                )),
    work_effort_name            VARCHAR(255) NOT NULL,
    description                 TEXT,
    servicing_party_id   UUID NOT NULL REFERENCES parties(party_id),
    fixed_asset_id              UUID REFERENCES fixed_assets(fixed_asset_id),
    facility_id                 UUID REFERENCES facilities(facility_id),
    estimated_start_date        TIMESTAMPTZ,
    estimated_completion_date   TIMESTAMPTZ,
    actual_start_date           TIMESTAMPTZ,
    actual_completion_date      TIMESTAMPTZ,
    estimated_milli_seconds     NUMERIC(14, 2) CHECK (estimated_milli_seconds IS NULL OR estimated_milli_seconds >= 0),
    actual_milli_seconds        NUMERIC(14, 2) CHECK (actual_milli_seconds IS NULL OR actual_milli_seconds >= 0),
    client_submission_id        UUID,
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, servicing_party_id) REFERENCES parties(tenant_id, party_id),
    FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id),
    CHECK (estimated_completion_date IS NULL OR estimated_start_date IS NULL OR estimated_completion_date >= estimated_start_date),
    CHECK (actual_completion_date IS NULL OR actual_start_date IS NULL OR actual_completion_date >= actual_start_date),
    UNIQUE (tenant_id, work_effort_id),
    UNIQUE (tenant_id, work_effort_code),
    UNIQUE (tenant_id, client_submission_id)
);

CREATE INDEX idx_work_efforts_dealer_status ON work_efforts (tenant_id, servicing_party_id, current_status_id);
CREATE INDEX idx_work_efforts_asset ON work_efforts (tenant_id, fixed_asset_id) WHERE fixed_asset_id IS NOT NULL;

-- Canonical Apache OFBiz WorkEffortPartyAssignment (workeffort-entitymodel.xml + assetmaint FixedAssetMaintWorkEffortAndPartyAssignment):
-- Temporal technician / subcontractor / service manager dispatch & acceptance on work_efforts.
CREATE TABLE work_effort_party_assignments (
    work_effort_party_assignment_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL REFERENCES tenants(tenant_id),
    work_effort_id                  UUID NOT NULL REFERENCES work_efforts(work_effort_id) ON DELETE CASCADE,
    party_id                        UUID NOT NULL REFERENCES parties(party_id),
    role_type_id                    VARCHAR(48) NOT NULL CHECK (role_type_id IN (
                                        'FIELD_TECH', 'SUBCONTRACTOR', 'SERVICE_MANAGER', 'RMA_INSPECTOR'
                                    )),
    from_date                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                       TIMESTAMPTZ,
    assigned_by_user_login_id       UUID REFERENCES user_logins(user_login_id),
    status_id                       VARCHAR(32) NOT NULL DEFAULT 'PRTYASGN_ASSIGNED' CHECK (status_id IN (
                                        'PRTYASGN_OFFERED', 'PRTYASGN_ASSIGNED', 'PRTYASGN_ACCEPTED',
                                        'PRTYASGN_COMPLETED', 'PRTYASGN_UNASSIGNED'
                                    )),
    status_date_time                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    facility_id                     UUID REFERENCES facilities(facility_id),
    availability_status_id          VARCHAR(32) CHECK (
                                        availability_status_id IS NULL OR availability_status_id IN (
                                            'WEPA_AV_AVAILABLE', 'WEPA_AV_BUSY', 'WEPA_AV_AWAY'
                                        )
                                    ),
    comments                        TEXT,
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, work_effort_id) REFERENCES work_efforts(tenant_id, work_effort_id),
    FOREIGN KEY (tenant_id, party_id) REFERENCES parties(tenant_id, party_id),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, work_effort_id, party_id, role_type_id, from_date)
);

CREATE INDEX idx_wepa_work_effort ON work_effort_party_assignments (tenant_id, work_effort_id, status_id);
CREATE INDEX idx_wepa_party_active ON work_effort_party_assignments (tenant_id, party_id, from_date DESC)
    WHERE thru_date IS NULL;

-- Canonical Apache OFBiz WorkEffortStatus (workeffort-entitymodel.xml):
-- Append-only work-order lifecycle state transition audit trail (guarded by prevent_ledger_mutation()).
CREATE TABLE work_effort_statuses (
    work_effort_status_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    work_effort_id          UUID NOT NULL REFERENCES work_efforts(work_effort_id) ON DELETE CASCADE,
    status_id               VARCHAR(32) NOT NULL CHECK (status_id IN (
                                'WE_SCHEDULED', 'WE_IN_PROGRESS', 'WE_COMPLETED', 'WE_CANCELLED'
                            )),
    status_datetime         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    set_by_user_login_id    UUID NOT NULL REFERENCES user_logins(user_login_id),
    reason                  TEXT,
    FOREIGN KEY (tenant_id, work_effort_id) REFERENCES work_efforts(tenant_id, work_effort_id),
    FOREIGN KEY (tenant_id, set_by_user_login_id) REFERENCES user_logins(tenant_id, user_login_id),
    UNIQUE (tenant_id, work_effort_id, status_id, status_datetime)
);

CREATE INDEX idx_we_statuses_work_effort ON work_effort_statuses (tenant_id, work_effort_id, status_datetime DESC);

-- Canonical Apache OFBiz WorkEffortGoodStandard (workeffort-entitymodel.xml + FFV WorkEffortGoodStandard.yaml):
-- Structured planned spare parts & required tools on work_efforts for planned-vs-issued (item_issuances) & planned-vs-claimed (claim_line_items) comparison.
CREATE TABLE work_effort_good_standards (
    work_effort_good_standard_id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL REFERENCES tenants(tenant_id),
    work_effort_id                  UUID NOT NULL REFERENCES work_efforts(work_effort_id) ON DELETE CASCADE,
    product_id                      UUID NOT NULL REFERENCES products(product_id),
    work_effort_good_std_type_id    VARCHAR(32) NOT NULL DEFAULT 'WEGS_PROD_NEEDED' CHECK (work_effort_good_std_type_id IN (
                                        'WEGS_PROD_NEEDED', 'WEGS_PROD_CONSUMED', 'WEGS_TOOL_REQUIRED'
                                    )),
    from_date                       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                       TIMESTAMPTZ,
    status_id                       VARCHAR(32) NOT NULL DEFAULT 'WEGS_CREATED' CHECK (status_id IN (
                                        'WEGS_CREATED', 'WEGS_COMPLETED', 'WEGS_CANCELLED'
                                    )),
    estimated_quantity              NUMERIC(12, 2) NOT NULL CHECK (estimated_quantity > 0),
    estimated_cost                  NUMERIC(14, 4) CHECK (estimated_cost IS NULL OR estimated_cost >= 0),
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, work_effort_id) REFERENCES work_efforts(tenant_id, work_effort_id),
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, work_effort_id, product_id, work_effort_good_std_type_id, from_date)
);

CREATE INDEX idx_wegs_work_effort ON work_effort_good_standards (tenant_id, work_effort_id, work_effort_good_std_type_id);
CREATE INDEX idx_wegs_product ON work_effort_good_standards (tenant_id, product_id);

-- Canonical Apache OFBiz TimeEntry (workeffort-entitymodel.xml x ofbiz-plugins/assetmaint):
-- Field technician actual labor & travel hour entries (compared against SRT standard_hours during adjudication).
CREATE TABLE time_entries (
    time_entry_id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    work_effort_id              UUID NOT NULL REFERENCES work_efforts(work_effort_id) ON DELETE CASCADE,
    party_id                    UUID NOT NULL REFERENCES parties(party_id),
    rate_type_id                VARCHAR(32) NOT NULL DEFAULT 'STANDARD_LABOR' CHECK (rate_type_id IN (
                                    'STANDARD_LABOR', 'COLD_WEATHER_EXTRACTION', 'OVERTIME_FIELD', 'TRAVEL_TIME'
                                )),
    from_date                   TIMESTAMPTZ NOT NULL,
    thru_date                   TIMESTAMPTZ,
    hours                       NUMERIC(6, 2) NOT NULL CHECK (hours > 0),
    comments                    TEXT,
    client_submission_id        UUID,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, work_effort_id) REFERENCES work_efforts(tenant_id, work_effort_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, party_id) REFERENCES parties(tenant_id, party_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, client_submission_id)
);

CREATE INDEX idx_time_entries_we ON time_entries (tenant_id, work_effort_id, from_date DESC);

-- OFBiz FixedAssetMaint (accounting-entitymodel.xml): PDI commissioning & 250h/500h/1000h preventive maintenance logs
CREATE TABLE fixed_asset_maints (
    maint_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    fixed_asset_id              UUID NOT NULL REFERENCES fixed_assets(fixed_asset_id) ON DELETE CASCADE,
    maint_hist_seq_id           VARCHAR(32) NOT NULL,
    servicing_party_id   UUID NOT NULL REFERENCES parties(party_id),
    product_maint_type_id       VARCHAR(32) NOT NULL CHECK (product_maint_type_id IN (
                                    'PDI_COMMISSIONING', 'PREVENTIVE_250H', 'PREVENTIVE_500H', 'PREVENTIVE_1000H',
                                    'UNSCHEDULED_REPAIR', 'RECALL_CAMPAIGN'
                                )),
    product_maint_seq_id        VARCHAR(20), -- optional link to product_maints template semantics
    schedule_work_effort_id     UUID REFERENCES work_efforts(work_effort_id), -- canonical OFBiz FixedAssetMaint.scheduleWorkEffortId
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'FAM_CREATED'
                                CHECK (status_id IN ('FAM_CREATED', 'FAM_IN_PROCESS', 'FAM_COMPLETED', 'FAM_CANCELLED')),
    interval_meter_type_id      VARCHAR(32) NOT NULL DEFAULT 'MOTOR_TIME'
                                CHECK (interval_meter_type_id IN ('MOTOR_TIME', 'ODOMETER', 'USE_COUNT', 'TACHOMETER')),
    interval_quantity           NUMERIC(10, 2) CHECK (interval_quantity IS NULL OR interval_quantity >= 0),
    interval_uom_id             VARCHAR(16) NOT NULL DEFAULT 'TF_hr',
    actual_meter_reading        NUMERIC(10, 2) CHECK (actual_meter_reading IS NULL OR actual_meter_reading >= 0),
    performed_at                TIMESTAMPTZ,
    performed_by_party_id       UUID REFERENCES parties(party_id), -- objective business performer (Party; allows proxy entry without a UserLogin)
    recorded_by_user_login_id   UUID REFERENCES user_logins(user_login_id), -- system audit actor
    evidence_data_resource_id   UUID,
    client_submission_id        UUID,
    notes                       TEXT,
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, fixed_asset_id, maint_hist_seq_id),
    FOREIGN KEY (tenant_id, schedule_work_effort_id) REFERENCES work_efforts(tenant_id, work_effort_id),
    FOREIGN KEY (tenant_id, evidence_data_resource_id) REFERENCES data_resources(tenant_id, data_resource_id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX idx_fixed_asset_maints_client_sub
    ON fixed_asset_maints (tenant_id, client_submission_id)
    WHERE client_submission_id IS NOT NULL;
CREATE INDEX idx_fixed_asset_maints_asset ON fixed_asset_maints (tenant_id, fixed_asset_id, performed_at DESC);

-- Canonical Apache OFBiz ItemIssuance (shipment-entitymodel.xml:44 & ofbiz-plugins/assetmaint/entitydef/entitymodel.xml:95 x FFV ItemIssuance.yaml):
-- Formal spare-part issuance document linking dealer InventoryItem stock deductions to FixedAsset / FixedAssetMaint / WorkEffort field repairs.
CREATE TABLE item_issuances (
    item_issuance_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    inventory_item_id           UUID NOT NULL REFERENCES inventory_items(inventory_item_id),
    fixed_asset_id              UUID NOT NULL REFERENCES fixed_assets(fixed_asset_id),
    maint_hist_seq_id           VARCHAR(32), -- optional composite link to fixed_asset_maints
    work_effort_id              UUID REFERENCES work_efforts(work_effort_id), -- canonical OFBiz assetmaint ItemIssuance.workEffortId
    issued_date_time            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    issued_by_user_login_id     UUID REFERENCES user_logins(user_login_id),
    quantity                    NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
    cancel_quantity             NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (cancel_quantity >= 0 AND cancel_quantity <= quantity),
    notes                       TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, inventory_item_id) REFERENCES inventory_items(tenant_id, inventory_item_id),
    FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
    FOREIGN KEY (tenant_id, fixed_asset_id, maint_hist_seq_id) REFERENCES fixed_asset_maints(tenant_id, fixed_asset_id, maint_hist_seq_id),
    FOREIGN KEY (tenant_id, work_effort_id) REFERENCES work_efforts(tenant_id, work_effort_id),
    UNIQUE (tenant_id, item_issuance_id)
);

CREATE INDEX idx_item_issuances_inv ON item_issuances (tenant_id, inventory_item_id, issued_date_time DESC);
CREATE INDEX idx_item_issuances_maint ON item_issuances (tenant_id, fixed_asset_id, maint_hist_seq_id);

-- Canonical Apache OFBiz InventoryTransfer (product-entitymodel.xml:2270) x FFV InventoryTransfer.yaml:
-- Formal inter-facility spare-part transfer order (e.g. Dealer Yard -> Mobile Service Van / Remote Oilfield Pad).
CREATE TABLE inventory_transfers (
    inventory_transfer_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'IXF_REQUESTED' CHECK (status_id IN (
                                    'IXF_REQUESTED', 'IXF_SCHEDULED', 'IXF_EN_ROUTE',
                                    'IXF_COMPLETE', 'IXF_CANCELLED'
                                )),
    inventory_item_id           UUID NOT NULL REFERENCES inventory_items(inventory_item_id),
    facility_id                 UUID NOT NULL REFERENCES facilities(facility_id),
    location_seq_id             VARCHAR(20),
    facility_id_to              UUID NOT NULL REFERENCES facilities(facility_id),
    location_seq_id_to          VARCHAR(20),
    item_issuance_id            UUID REFERENCES item_issuances(item_issuance_id),
    send_date                   TIMESTAMPTZ,
    receive_date                TIMESTAMPTZ,
    comments                    TEXT,
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, inventory_item_id) REFERENCES inventory_items(tenant_id, inventory_item_id),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, facility_id_to) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, facility_id, location_seq_id) REFERENCES facility_locations(tenant_id, facility_id, location_seq_id),
    FOREIGN KEY (tenant_id, facility_id_to, location_seq_id_to) REFERENCES facility_locations(tenant_id, facility_id, location_seq_id),
    FOREIGN KEY (tenant_id, item_issuance_id) REFERENCES item_issuances(tenant_id, item_issuance_id),
    CHECK (facility_id <> facility_id_to OR location_seq_id IS DISTINCT FROM location_seq_id_to),
    CHECK (receive_date IS NULL OR send_date IS NULL OR receive_date >= send_date),
    UNIQUE (tenant_id, inventory_transfer_id)
);

CREATE INDEX idx_inventory_transfers_item ON inventory_transfers (tenant_id, inventory_item_id, status_id);
CREATE INDEX idx_inventory_transfers_fac_to ON inventory_transfers (tenant_id, facility_id_to, status_id);

-- Canonical Apache OFBiz PhysicalInventory (product-entitymodel.xml) x FFV PhysicalInventory.yaml:
-- Formal cycle-count / dealer $75K minimum parts stocking covenant audit session header.
CREATE TABLE physical_inventories (
    physical_inventory_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    physical_inventory_code     VARCHAR(64) NOT NULL CHECK (NULLIF(BTRIM(physical_inventory_code), '') IS NOT NULL),
    facility_id                 UUID NOT NULL REFERENCES facilities(facility_id),
    physical_inventory_date     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    party_id                    UUID REFERENCES parties(party_id), -- auditor / counter Party
    general_comments            TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, party_id) REFERENCES parties(tenant_id, party_id),
    UNIQUE (tenant_id, physical_inventory_id),
    UNIQUE (tenant_id, physical_inventory_code)
);

CREATE INDEX idx_physical_inventories_fac ON physical_inventories (tenant_id, facility_id, physical_inventory_date DESC);

-- Canonical Apache OFBiz InventoryItemVariance (product-entitymodel.xml) x FFV PhysicalInventory.yaml:
-- Append-only physical count variance record (shrinkage, damaged, expired lot, found stock) backing CYCLE_COUNT_ADJUST.
CREATE TABLE inventory_item_variances (
    inventory_item_variance_id  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    physical_inventory_id       UUID NOT NULL REFERENCES physical_inventories(physical_inventory_id) ON DELETE CASCADE,
    inventory_item_id           UUID NOT NULL REFERENCES inventory_items(inventory_item_id),
    variance_reason_id          VARCHAR(32) NOT NULL CHECK (variance_reason_id IN (
                                    'VAR_LOST', 'VAR_STOLEN', 'VAR_FOUND', 'VAR_DAMAGED',
                                    'VAR_EXPIRED_LOT', 'VAR_COUNT_ADJUST'
                                )),
    available_to_promise_var    NUMERIC(12, 2) NOT NULL DEFAULT 0,
    quantity_on_hand_var        NUMERIC(12, 2) NOT NULL DEFAULT 0,
    comments                    TEXT,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, physical_inventory_id) REFERENCES physical_inventories(tenant_id, physical_inventory_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, inventory_item_id) REFERENCES inventory_items(tenant_id, inventory_item_id),
    CHECK (available_to_promise_var <> 0 OR quantity_on_hand_var <> 0),
    UNIQUE (tenant_id, physical_inventory_id, inventory_item_id)
);

CREATE INDEX idx_inv_item_variances_item ON inventory_item_variances (tenant_id, inventory_item_id, created_at DESC);

-- OFBiz InventoryItemDetail (product-entitymodel.xml) x FFV InventoryItem.yaml (immutable: true):
-- Append-only spare parts stock ledger with composite trace links to FixedAssetMaint, ItemIssuance, InventoryTransfer, PhysicalInventory & ShipmentReceipt.
CREATE TABLE inventory_item_details (
    inventory_item_detail_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                    UUID NOT NULL REFERENCES tenants(tenant_id),
    inventory_item_id            UUID NOT NULL,
    inventory_item_detail_seq_id VARCHAR(20) NOT NULL,
    effective_date               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    quantity_on_hand_diff        NUMERIC(12, 2) NOT NULL DEFAULT 0,
    available_to_promise_diff    NUMERIC(12, 2) NOT NULL DEFAULT 0,
    unit_cost                    NUMERIC(12, 2) CHECK (unit_cost IS NULL OR unit_cost >= 0),
    fixed_asset_id               UUID,
    maint_hist_seq_id            VARCHAR(32),
    item_issuance_id             UUID,
    inventory_transfer_id        UUID,
    physical_inventory_id        UUID,
    receipt_id                   UUID, -- FK -> shipment_receipts added via ALTER TABLE after shipment_receipts
    return_id                    UUID,
    return_item_seq_id           VARCHAR(20),
    reason_enum_id               VARCHAR(32) NOT NULL CHECK (reason_enum_id IN (
                                     'STOCK_RECEIPT', 'WARRANTY_CONSUMPTION', 'MAINT_CONSUMPTION',
                                     'RMA_RETURN_RECEIPT', 'CYCLE_COUNT_ADJUST', 'DEALER_TRANSFER'
                                 )),
    description                  TEXT,
    created_at                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, inventory_item_id) REFERENCES inventory_items(tenant_id, inventory_item_id),
    FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
    FOREIGN KEY (tenant_id, fixed_asset_id, maint_hist_seq_id) REFERENCES fixed_asset_maints(tenant_id, fixed_asset_id, maint_hist_seq_id),
    FOREIGN KEY (tenant_id, item_issuance_id) REFERENCES item_issuances(tenant_id, item_issuance_id),
    FOREIGN KEY (tenant_id, inventory_transfer_id) REFERENCES inventory_transfers(tenant_id, inventory_transfer_id),
    FOREIGN KEY (tenant_id, physical_inventory_id) REFERENCES physical_inventories(tenant_id, physical_inventory_id),
    UNIQUE (tenant_id, inventory_item_id, inventory_item_detail_seq_id)
);

CREATE INDEX idx_inv_item_details_time ON inventory_item_details (tenant_id, inventory_item_id, effective_date DESC);
CREATE INDEX idx_inv_item_details_transfer ON inventory_item_details (tenant_id, inventory_transfer_id) WHERE inventory_transfer_id IS NOT NULL;
CREATE INDEX idx_inv_item_details_phys_inv ON inventory_item_details (tenant_id, physical_inventory_id) WHERE physical_inventory_id IS NOT NULL;
CREATE INDEX idx_inv_item_details_receipt ON inventory_item_details (tenant_id, receipt_id) WHERE receipt_id IS NOT NULL;

-- ============================================================================
-- 6. Warranty, CustRequestParty/Status, Overrides, Return/RMA, Shipment & ShipmentReceipt (Module 5: 15 tenant tables)
-- ============================================================================

CREATE TABLE rule_evaluation_logs (
    eval_log_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    eval_domain             VARCHAR(32) NOT NULL CHECK (eval_domain IN ('TIER_REBATE', 'ANNUAL_QUOTA', 'WARRANTY_CLAIM')),
    subject_id              UUID NOT NULL,
    version_id              UUID NOT NULL REFERENCES agreement_versions(version_id),
    input_payload           JSONB NOT NULL,
    matched_rules           JSONB NOT NULL,
    output_breakdown        JSONB NOT NULL,
    evaluated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_rule_eval_logs_version ON rule_evaluation_logs (tenant_id, version_id);
CREATE INDEX idx_rule_eval_logs_subject ON rule_evaluation_logs (tenant_id, eval_domain, subject_id);

-- OFBiz CustRequest (RF_WARRANTY_CLAIM) + FieldTwin Adjudication State Machine
CREATE TABLE warranty_claims (
    claim_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    claim_number                VARCHAR(64) NOT NULL,
    client_submission_id        UUID, -- offline mobile idempotency key
    servicing_party_id          UUID NOT NULL REFERENCES parties(party_id),
    claimant_party_id           UUID REFERENCES parties(party_id), -- third-person claiming Party (defaults to servicing_party_id or Master Distributor on upstream proxy)
    obligor_party_id            UUID REFERENCES parties(party_id), -- third-person warranting/obligor Party (Tenant Principal, Host OEM, or Component OEM)
    agreement_id                UUID NOT NULL REFERENCES agreements(agreement_id),
    applied_version_id          UUID REFERENCES agreement_versions(version_id),
    applied_coverage_id         UUID REFERENCES asset_warranty_coverages(coverage_id),
    fixed_asset_id              UUID NOT NULL REFERENCES fixed_assets(fixed_asset_id),
    work_effort_id              UUID REFERENCES work_efforts(work_effort_id), -- canonical OFBiz CustRequestWorkEffort link
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'DRAFT'
                                CHECK (status_id IN (
                                    'DRAFT', 'SUBMITTED', 'AI_PRE_SCREENING', 'RULE_EVALUATED',
                                    'AUTO_REJECTED', 'AUTO_APPROVED', 'PENDING_HUMAN_REVIEW',
                                    'PENDING_SECOND_APPROVAL', 'APPROVED', 'PARTIALLY_APPROVED',
                                    'REJECTED', 'APPEALED', 'AWAITING_RMA', 'SETTLED'
                                )),
    appeal_count                INTEGER NOT NULL DEFAULT 0 CHECK (appeal_count >= 0),
    appealed_at                 TIMESTAMPTZ,
    failure_date                DATE NOT NULL,
    repair_completed_date       DATE,
    reported_meter_value        NUMERIC(10, 2) NOT NULL CHECK (reported_meter_value >= 0),
    verified_meter_value        NUMERIC(10, 2) CHECK (verified_meter_value IS NULL OR verified_meter_value >= 0),
    dtc_fault_code              VARCHAR(64),
    technician_notes            TEXT,
    ai_extracted_summary        JSONB,
    ai_ocr_min_confidence       NUMERIC(4, 3) CHECK (ai_ocr_min_confidence IS NULL OR (ai_ocr_min_confidence >= 0 AND ai_ocr_min_confidence <= 1)),
    base_approved_amount        NUMERIC(14, 4) NOT NULL DEFAULT 0,
    override_delta_amount       NUMERIC(14, 4) NOT NULL DEFAULT 0,
    total_claimed_amount        NUMERIC(14, 4) NOT NULL DEFAULT 0,
    total_approved_amount       NUMERIC(14, 4) NOT NULL DEFAULT 0,
    currency_uom_id             CHAR(3) NOT NULL CHECK (currency_uom_id IN ('USD', 'CAD')),
    latest_eval_log_id          UUID REFERENCES rule_evaluation_logs(eval_log_id),
    submitted_by_user_login_id  UUID REFERENCES user_logins(user_login_id),
    reviewed_by_user_login_id   UUID REFERENCES user_logins(user_login_id),
    review_comment              TEXT,
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, claim_id),
    UNIQUE (tenant_id, claim_number),
    UNIQUE (tenant_id, client_submission_id),
    CHECK (total_approved_amount = base_approved_amount + override_delta_amount),
    CHECK (repair_completed_date IS NULL OR repair_completed_date >= failure_date),
    CHECK (status_id <> 'APPEALED' OR (appeal_count >= 1 AND appealed_at IS NOT NULL))
);

CREATE INDEX idx_warranty_claims_status ON warranty_claims (tenant_id, status_id, created_at DESC);
CREATE INDEX idx_warranty_claims_servicing ON warranty_claims (tenant_id, servicing_party_id);
CREATE INDEX idx_warranty_claims_asset ON warranty_claims (tenant_id, fixed_asset_id);

-- Third-person isomorphic multi-tier claim linkage (supports Dealer->MasterDistributor->HostOEM/ComponentOEM chains)
CREATE TABLE claim_assocs (
    claim_assoc_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    claim_id_from               UUID NOT NULL, -- e.g. downstream claim
    claim_id_to                 UUID NOT NULL, -- e.g. upstream proxy or subrogation claim
    claim_assoc_type_id         VARCHAR(32) NOT NULL CHECK (claim_assoc_type_id IN (
                                    'PROXY_UPSTREAM_OF', 'SUBROGATION_FOR', 'SPLIT_FROM', 'SUPERSEDES'
                                )),
    notes                       TEXT,
    created_by_user_login_id    UUID REFERENCES user_logins(user_login_id),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (claim_id_from <> claim_id_to),
    FOREIGN KEY (tenant_id, claim_id_from) REFERENCES warranty_claims(tenant_id, claim_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, claim_id_to) REFERENCES warranty_claims(tenant_id, claim_id) ON DELETE CASCADE,
    UNIQUE (tenant_id, claim_id_from, claim_id_to, claim_assoc_type_id)
);
CREATE INDEX idx_claim_assocs_from ON claim_assocs (tenant_id, claim_id_from);
CREATE INDEX idx_claim_assocs_to ON claim_assocs (tenant_id, claim_id_to);

-- Canonical Apache OFBiz CustRequestParty (order-entitymodel.xml:1994):
-- Temporal assignment of adjudicators, four-eyes directors, Tier-1 subrogation contacts, field techs & end-user witnesses per claim.
CREATE TABLE cust_request_parties (
    cust_request_party_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    claim_id                    UUID NOT NULL REFERENCES warranty_claims(claim_id) ON DELETE CASCADE,
    party_id                    UUID NOT NULL REFERENCES parties(party_id) ON DELETE CASCADE,
    role_type_id                VARCHAR(32) NOT NULL CHECK (role_type_id IN (
                                    'CLAIM_ADJUDICATOR', 'FOUR_EYES_DIRECTOR',
                                    'SUBROGATION_CONTACT', 'FIELD_TECH', 'END_USER_WITNESS'
                                )),
    from_date                   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    thru_date                   TIMESTAMPTZ,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, claim_id) REFERENCES warranty_claims(tenant_id, claim_id),
    FOREIGN KEY (tenant_id, party_id) REFERENCES parties(tenant_id, party_id),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, claim_id, party_id, role_type_id, from_date)
);

CREATE INDEX idx_cust_request_parties_claim ON cust_request_parties (tenant_id, claim_id, role_type_id);
CREATE INDEX idx_cust_request_parties_party ON cust_request_parties (tenant_id, party_id);

-- OFBiz CustRequestItem + FieldTwin L0->L3 fallback matching (RMA columns cleanly extracted to return_headers/return_items)
CREATE TABLE claim_line_items (
    line_id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    claim_id                    UUID NOT NULL REFERENCES warranty_claims(claim_id) ON DELETE CASCADE,
    line_type                   VARCHAR(24) NOT NULL CHECK (line_type IN ('PART', 'LABOR', 'TRAVEL')),
    product_id                  UUID REFERENCES products(product_id), -- nullable for UNCATALOGED L0 parts
    claimed_part_number         VARCHAR(128),
    catalog_match_status        VARCHAR(24) NOT NULL DEFAULT 'CATALOG_MATCHED'
                                CHECK (catalog_match_status IN ('BOM_MATCHED', 'CATALOG_MATCHED', 'WHOLE_UNIT', 'UNCATALOGED')),
    srt_id                      UUID REFERENCES standard_repair_times(srt_id),
    description                 VARCHAR(255) NOT NULL,
    claimed_qty                 NUMERIC(10, 2) NOT NULL CHECK (claimed_qty >= 0),
    claimed_unit_rate           NUMERIC(14, 4) NOT NULL CHECK (claimed_unit_rate >= 0),
    claimed_amount              NUMERIC(14, 4) NOT NULL CHECK (claimed_amount >= 0),
    approved_qty                NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (approved_qty >= 0),
    approved_unit_rate          NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (approved_unit_rate >= 0),
    approved_amount             NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (approved_amount >= 0),
    adjudication_status         VARCHAR(32) NOT NULL DEFAULT 'PENDING'
                                CHECK (adjudication_status IN ('PENDING', 'APPROVED', 'TRUNCATED', 'REJECTED', 'PASS_THROUGH')),
    reason_code                 VARCHAR(64),
    rma_required                BOOLEAN NOT NULL DEFAULT FALSE,
    warranty_obligor_party_id   UUID REFERENCES parties(party_id), -- Tier-1 Component OEM Party FK
    UNIQUE (tenant_id, line_id),
    CHECK (
        line_type <> 'PART'
        OR (catalog_match_status = 'UNCATALOGED' AND NULLIF(BTRIM(claimed_part_number), '') IS NOT NULL)
        OR (catalog_match_status IN ('BOM_MATCHED', 'CATALOG_MATCHED', 'WHOLE_UNIT') AND product_id IS NOT NULL)
    )
);

CREATE INDEX idx_claim_line_items_claim ON claim_line_items (tenant_id, claim_id);

-- OFBiz CustRequestContent (links warranty_claims to unified PG data_resources; replaces claim_evidences)
CREATE TABLE claim_contents (
    claim_content_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    claim_id                    UUID NOT NULL REFERENCES warranty_claims(claim_id) ON DELETE CASCADE,
    data_resource_id            UUID NOT NULL,
    client_submission_id        UUID, -- offline mobile idempotency key
    evidence_type               VARCHAR(32) NOT NULL CHECK (evidence_type IN (
                                    'WORK_ORDER_PDF', 'HOUR_METER_PHOTO', 'NAMEPLATE_PHOTO',
                                    'FAILED_PART_PHOTO', 'MAINTENANCE_LOG', 'VOICE_MEMO',
                                    'WEATHER_LOG', 'EMERGENCY_LOG', 'PREAUTH_WAIVER'
                                )),
    ocr_extracted_json          JSONB,
    ocr_confidence              NUMERIC(4, 3) CHECK (ocr_confidence IS NULL OR (ocr_confidence >= 0 AND ocr_confidence <= 1)),
    uploaded_by_user_login_id   UUID REFERENCES user_logins(user_login_id),
    uploaded_at                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, client_submission_id),
    UNIQUE (claim_id, data_resource_id),
    FOREIGN KEY (tenant_id, data_resource_id) REFERENCES data_resources(tenant_id, data_resource_id) ON DELETE CASCADE
);

CREATE INDEX idx_claim_contents_resource ON claim_contents (tenant_id, data_resource_id);

-- FieldTwin Four-Eyes Audit Ledger (append-only)
CREATE TABLE claim_adjudication_overrides (
    override_id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                       UUID NOT NULL REFERENCES tenants(tenant_id),
    claim_id                        UUID NOT NULL REFERENCES warranty_claims(claim_id) ON DELETE CASCADE,
    base_amount                     NUMERIC(14, 4) NOT NULL,
    override_delta                  NUMERIC(14, 4) NOT NULL,
    reason_code                     VARCHAR(64) NOT NULL,
    policy_ref                      VARCHAR(128),
    justification_note              TEXT NOT NULL,
    requires_second_signoff         BOOLEAN NOT NULL DEFAULT FALSE,
    approved_by_user_login_id       UUID NOT NULL REFERENCES user_logins(user_login_id),
    second_approved_by_user_login_id UUID REFERENCES user_logins(user_login_id),
    created_at                      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (second_approved_by_user_login_id IS NULL OR second_approved_by_user_login_id <> approved_by_user_login_id),
    CHECK (NOT requires_second_signoff OR second_approved_by_user_login_id IS NOT NULL)
);

CREATE INDEX idx_claim_overrides_claim ON claim_adjudication_overrides (tenant_id, claim_id);

-- Canonical Apache OFBiz CustRequestStatus (order-entitymodel.xml:2032):
-- Append-only status transition audit trail for warranty_claims (CustRequest) and optional claim_line_items (CustRequestItem).
CREATE TABLE cust_request_statuses (
    cust_request_status_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    claim_id                    UUID NOT NULL REFERENCES warranty_claims(claim_id) ON DELETE CASCADE,
    claim_line_id               UUID REFERENCES claim_line_items(line_id) ON DELETE CASCADE,
    status_id                   VARCHAR(32) NOT NULL CHECK (status_id IN (
                                    'DRAFT', 'SUBMITTED', 'AI_PRE_SCREENING', 'RULE_EVALUATED',
                                    'AUTO_REJECTED', 'AUTO_APPROVED', 'PENDING_HUMAN_REVIEW',
                                    'PENDING_SECOND_APPROVAL', 'APPROVED', 'PARTIALLY_APPROVED',
                                    'REJECTED', 'APPEALED', 'AWAITING_RMA', 'SETTLED'
                                )),
    status_date                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    change_by_user_login_id     UUID NOT NULL REFERENCES user_logins(user_login_id),
    reason_code                 VARCHAR(64),
    notes                       TEXT,
    FOREIGN KEY (tenant_id, claim_id) REFERENCES warranty_claims(tenant_id, claim_id),
    FOREIGN KEY (tenant_id, claim_line_id) REFERENCES claim_line_items(tenant_id, line_id)
);

CREATE INDEX idx_cust_request_statuses_claim ON cust_request_statuses (tenant_id, claim_id, status_date DESC);

-- OFBiz ReturnHeader (decouples RMA from claim_line_items; supports Dealer->OEM CUSTOMER_RETURN & OEM->ComponentOEM VENDOR_RETURN)
CREATE TABLE return_headers (
    return_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    return_number               VARCHAR(64) NOT NULL,
    return_header_type_id       VARCHAR(24) NOT NULL CHECK (return_header_type_id IN ('CUSTOMER_RETURN', 'VENDOR_RETURN')),
    claim_id                    UUID REFERENCES warranty_claims(claim_id) ON DELETE SET NULL,
    from_party_id               UUID NOT NULL REFERENCES parties(party_id), -- Dealer (CUSTOMER_RETURN) or OEM (VENDOR_RETURN)
    to_party_id                 UUID NOT NULL REFERENCES parties(party_id), -- OEM (CUSTOMER_RETURN) or Component OEM (VENDOR_RETURN)
    destination_facility_id     UUID REFERENCES facilities(facility_id), -- physical RMA receiving warehouse / inspection dock
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'RETURN_REQUESTED'
                                CHECK (status_id IN ('RETURN_REQUESTED', 'RETURN_ACCEPTED', 'RETURN_RECEIVED', 'RETURN_COMPLETED', 'RETURN_CANCELLED')),
    supplier_rma_id             VARCHAR(128), -- Tier-1 Component OEM subrogation RMA reference
    tracking_no                 VARCHAR(128),
    rma_due_date                DATE,
    currency_uom_id             CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (currency_uom_id IN ('USD', 'CAD')),
    created_by_user_login_id    UUID REFERENCES user_logins(user_login_id),
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, return_id),
    UNIQUE (tenant_id, return_number),
    CHECK (from_party_id <> to_party_id)
);

CREATE INDEX idx_return_headers_claim ON return_headers (tenant_id, claim_id);
CREATE INDEX idx_return_headers_dest_facility ON return_headers (tenant_id, destination_facility_id) WHERE destination_facility_id IS NOT NULL;

-- OFBiz ReturnItem (3-state core inspection & clawback trigger; OEM-write-only to prevent tampering)
CREATE TABLE return_items (
    return_item_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    return_id                   UUID NOT NULL REFERENCES return_headers(return_id) ON DELETE CASCADE,
    claim_line_id               UUID REFERENCES claim_line_items(line_id) ON DELETE SET NULL,
    product_id                  UUID REFERENCES products(product_id),
    return_reason_id            VARCHAR(32) NOT NULL DEFAULT 'RTN_DEFECTIVE_ITEM',
    return_type_id              VARCHAR(32) NOT NULL DEFAULT 'RTN_CREDIT'
                                CHECK (return_type_id IN ('RTN_CREDIT', 'RTN_REPLACE', 'RTN_CLAWBACK')),
    return_quantity             NUMERIC(10, 2) NOT NULL CHECK (return_quantity > 0),
    received_quantity           NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (received_quantity >= 0),
    inspection_status           VARCHAR(32) NOT NULL DEFAULT 'PENDING_RECEIPT'
                                CHECK (inspection_status IN (
                                    'PENDING_RECEIPT', 'INSPECTION_ON_HOLD', 'VERIFIED_DEFECTIVE',
                                    'NO_FAULT_FOUND', 'NON_OEM_PART', 'OVERDUE_CLAWBACK'
                                )),
    inspected_by_party_id       UUID REFERENCES parties(party_id), -- objective inspector Party (third-person)
    recorded_by_user_login_id   UUID REFERENCES user_logins(user_login_id), -- system audit actor
    inspected_at                TIMESTAMPTZ,
    notes                       TEXT,
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (received_quantity <= return_quantity),
    CHECK (inspection_status = 'PENDING_RECEIPT' OR (inspected_by_party_id IS NOT NULL AND inspected_at IS NOT NULL)),
    UNIQUE (tenant_id, return_item_id)
);

CREATE INDEX idx_return_items_queue ON return_items (tenant_id, inspection_status, created_at DESC);
CREATE INDEX idx_return_items_return ON return_items (tenant_id, return_id);

-- Canonical Apache OFBiz ReturnStatus (append-only RMA status transition audit trail for clawback proof)
CREATE TABLE return_statuses (
    return_status_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    return_id                   UUID NOT NULL REFERENCES return_headers(return_id) ON DELETE CASCADE,
    return_item_id              UUID REFERENCES return_items(return_item_id) ON DELETE CASCADE,
    status_id                   VARCHAR(32) NOT NULL CHECK (status_id IN (
                                    'RETURN_REQUESTED', 'RETURN_ACCEPTED', 'RETURN_RECEIVED',
                                    'RETURN_COMPLETED', 'RETURN_CANCELLED', 'OVERDUE_CLAWBACK'
                                )),
    change_by_user_login_id     UUID NOT NULL REFERENCES user_logins(user_login_id),
    status_datetime             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    notes                       TEXT,
    FOREIGN KEY (tenant_id, return_id) REFERENCES return_headers(tenant_id, return_id),
    FOREIGN KEY (tenant_id, return_item_id) REFERENCES return_items(tenant_id, return_item_id)
);

CREATE INDEX idx_return_statuses_tenant_ret ON return_statuses (tenant_id, return_id, status_datetime DESC);

-- Canonical Apache OFBiz Shipment (shipment-entitymodel.xml x FFV Shipment.yaml):
-- Physical freight/RMA shipment header (SALES_SHIPMENT, SALES_RETURN, PURCHASE_RETURN subrogation, TRANSFER).
CREATE TABLE shipments (
    shipment_id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    shipment_number             VARCHAR(64) NOT NULL CHECK (NULLIF(BTRIM(shipment_number), '') IS NOT NULL),
    shipment_type_id            VARCHAR(32) NOT NULL CHECK (shipment_type_id IN (
                                    'SALES_SHIPMENT', 'SALES_RETURN', 'PURCHASE_RETURN', 'TRANSFER'
                                )),
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'SHIPMENT_INPUT' CHECK (status_id IN (
                                    'SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED',
                                    'SHIPMENT_DELIVERED', 'SHIPMENT_CANCELLED'
                                )),
    primary_return_id           UUID REFERENCES return_headers(return_id) ON DELETE SET NULL,
    origin_facility_id          UUID REFERENCES facilities(facility_id),
    destination_facility_id     UUID REFERENCES facilities(facility_id),
    from_party_id               UUID NOT NULL REFERENCES parties(party_id),
    to_party_id                 UUID NOT NULL REFERENCES parties(party_id),
    estimated_ship_date         TIMESTAMPTZ,
    estimated_arrival_date      TIMESTAMPTZ,
    currency_uom_id             CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (currency_uom_id IN ('USD', 'CAD')),
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, primary_return_id) REFERENCES return_headers(tenant_id, return_id) ON DELETE SET NULL,
    FOREIGN KEY (tenant_id, origin_facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, destination_facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, from_party_id) REFERENCES parties(tenant_id, party_id),
    FOREIGN KEY (tenant_id, to_party_id) REFERENCES parties(tenant_id, party_id),
    CHECK (from_party_id <> to_party_id),
    UNIQUE (tenant_id, shipment_id),
    UNIQUE (tenant_id, shipment_number)
);

CREATE INDEX idx_shipments_return ON shipments (tenant_id, primary_return_id) WHERE primary_return_id IS NOT NULL;
CREATE INDEX idx_shipments_type_status ON shipments (tenant_id, shipment_type_id, status_id);

-- Canonical Apache OFBiz ShipmentItem (shipment-entitymodel.xml x FFV Shipment.yaml):
-- Line items packed inside a physical Shipment (links Product, FixedAsset & Lot to ShipmentReceipt).
CREATE TABLE shipment_items (
    shipment_item_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    shipment_id                 UUID NOT NULL REFERENCES shipments(shipment_id) ON DELETE CASCADE,
    shipment_item_seq_id        VARCHAR(20) NOT NULL,
    product_id                  UUID NOT NULL REFERENCES products(product_id),
    quantity                    NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
    fixed_asset_id              UUID REFERENCES fixed_assets(fixed_asset_id),
    lot_id                      UUID REFERENCES lots(lot_id),
    shipment_content_description VARCHAR(255),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, shipment_id) REFERENCES shipments(tenant_id, shipment_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id),
    FOREIGN KEY (tenant_id, fixed_asset_id) REFERENCES fixed_assets(tenant_id, fixed_asset_id),
    FOREIGN KEY (tenant_id, lot_id) REFERENCES lots(tenant_id, lot_id),
    UNIQUE (tenant_id, shipment_item_id),
    UNIQUE (tenant_id, shipment_id, shipment_item_seq_id)
);

CREATE INDEX idx_shipment_items_ship ON shipment_items (tenant_id, shipment_id);

-- Canonical Apache OFBiz ShipmentRouteSegment (shipment-entitymodel.xml):
-- Multi-leg carrier, tracking, weight & freight cost details for oilfield hotshot / RMA return logistics.
CREATE TABLE shipment_route_segments (
    shipment_route_segment_id   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    shipment_id                 UUID NOT NULL REFERENCES shipments(shipment_id) ON DELETE CASCADE,
    route_segment_seq_id        VARCHAR(20) NOT NULL,
    origin_facility_id          UUID REFERENCES facilities(facility_id),
    dest_facility_id            UUID REFERENCES facilities(facility_id),
    carrier_party_id            UUID REFERENCES parties(party_id),
    shipment_method_type_id     VARCHAR(32) NOT NULL DEFAULT 'GROUND_FREIGHT' CHECK (shipment_method_type_id IN (
                                    'GROUND_FREIGHT', 'AIR_EXPRESS', 'HOTSHOT_OILFIELD', 'DEALER_TRUCK'
                                )),
    tracking_id_number          VARCHAR(128),
    actual_start_date           TIMESTAMPTZ,
    actual_arrival_date         TIMESTAMPTZ,
    billing_weight              NUMERIC(10, 2) CHECK (billing_weight IS NULL OR billing_weight >= 0),
    actual_transport_cost       NUMERIC(14, 4) CHECK (actual_transport_cost IS NULL OR actual_transport_cost >= 0),
    currency_uom_id             CHAR(3) NOT NULL DEFAULT 'CAD' CHECK (currency_uom_id IN ('USD', 'CAD')),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, shipment_id) REFERENCES shipments(tenant_id, shipment_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, origin_facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, dest_facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, carrier_party_id) REFERENCES parties(tenant_id, party_id),
    CHECK (actual_arrival_date IS NULL OR actual_start_date IS NULL OR actual_arrival_date >= actual_start_date),
    UNIQUE (tenant_id, shipment_id, route_segment_seq_id)
);

CREATE INDEX idx_shipment_route_segments_ship ON shipment_route_segments (tenant_id, shipment_id);

-- Canonical Apache OFBiz ShipmentStatus (shipment-entitymodel.xml):
-- Append-only shipment lifecycle milestone trail (SHIPMENT_INPUT -> PACKED -> SHIPPED -> DELIVERED).
CREATE TABLE shipment_statuses (
    shipment_status_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    shipment_id                 UUID NOT NULL REFERENCES shipments(shipment_id) ON DELETE CASCADE,
    status_id                   VARCHAR(32) NOT NULL CHECK (status_id IN (
                                    'SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED',
                                    'SHIPMENT_DELIVERED', 'SHIPMENT_CANCELLED'
                                )),
    status_date                 TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    change_by_user_login_id     UUID NOT NULL REFERENCES user_logins(user_login_id),
    notes                       TEXT,
    FOREIGN KEY (tenant_id, shipment_id) REFERENCES shipments(tenant_id, shipment_id) ON DELETE CASCADE,
    FOREIGN KEY (tenant_id, change_by_user_login_id) REFERENCES user_logins(tenant_id, user_login_id)
);

CREATE INDEX idx_shipment_statuses_ship ON shipment_statuses (tenant_id, shipment_id, status_date DESC);

-- Canonical Apache OFBiz ShipmentReceipt (shipment-entitymodel.xml:1369) x FFV ShipmentReceipt.yaml:
-- Append-only physical RMA receiving-dock inspection receipt (accepted vs rejected qty, lot & inspector proof).
CREATE TABLE shipment_receipts (
    receipt_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    inventory_item_id           UUID REFERENCES inventory_items(inventory_item_id),
    product_id                  UUID NOT NULL REFERENCES products(product_id),
    return_id                   UUID NOT NULL REFERENCES return_headers(return_id),
    return_item_id              UUID REFERENCES return_items(return_item_id),
    shipment_id                 UUID REFERENCES shipments(shipment_id),
    shipment_item_id            UUID REFERENCES shipment_items(shipment_item_id),
    facility_id                 UUID NOT NULL REFERENCES facilities(facility_id),
    lot_id                      UUID REFERENCES lots(lot_id),
    location_seq_id             VARCHAR(20),
    rejection_id                VARCHAR(32) CHECK (rejection_id IS NULL OR rejection_id IN (
                                    'VERIFIED_DEFECTIVE', 'NO_FAULT_FOUND', 'NON_OEM_PART', 'TRANSIT_DAMAGED'
                                )),
    received_by_party_id        UUID NOT NULL REFERENCES parties(party_id), -- objective receiver Party (allows dock/site proxy entry)
    recorded_by_user_login_id   UUID REFERENCES user_logins(user_login_id), -- system audit actor
    datetime_received           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    item_description            VARCHAR(255),
    quantity_accepted           NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (quantity_accepted >= 0),
    quantity_rejected           NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (quantity_rejected >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, inventory_item_id) REFERENCES inventory_items(tenant_id, inventory_item_id),
    FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, product_id),
    FOREIGN KEY (tenant_id, return_id) REFERENCES return_headers(tenant_id, return_id),
    FOREIGN KEY (tenant_id, return_item_id) REFERENCES return_items(tenant_id, return_item_id),
    FOREIGN KEY (tenant_id, shipment_id) REFERENCES shipments(tenant_id, shipment_id),
    FOREIGN KEY (tenant_id, shipment_item_id) REFERENCES shipment_items(tenant_id, shipment_item_id),
    FOREIGN KEY (tenant_id, facility_id) REFERENCES facilities(tenant_id, facility_id),
    FOREIGN KEY (tenant_id, lot_id) REFERENCES lots(tenant_id, lot_id),
    FOREIGN KEY (tenant_id, facility_id, location_seq_id) REFERENCES facility_locations(tenant_id, facility_id, location_seq_id),
    FOREIGN KEY (tenant_id, received_by_party_id) REFERENCES parties(tenant_id, party_id),
    FOREIGN KEY (tenant_id, recorded_by_user_login_id) REFERENCES user_logins(tenant_id, user_login_id),
    CHECK (quantity_accepted + quantity_rejected > 0),
    UNIQUE (tenant_id, receipt_id)
);

CREATE INDEX idx_shipment_receipts_return ON shipment_receipts (tenant_id, return_id, datetime_received DESC);
CREATE INDEX idx_shipment_receipts_facility ON shipment_receipts (tenant_id, facility_id, datetime_received DESC);

ALTER TABLE inventory_item_details
    ADD CONSTRAINT fk_inv_item_detail_receipt
    FOREIGN KEY (tenant_id, receipt_id) REFERENCES shipment_receipts(tenant_id, receipt_id);

-- ============================================================================
-- 7. Financial Settlement, Dated FX, Document Numbering & Operational Alerts (Module 6: 4 tenant tables)
-- ============================================================================

-- OFBiz UomConversionDated (dated CAD<->USD exchange rates for settlement snapshots)
CREATE TABLE uom_conversions_dated (
    conversion_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(tenant_id),
    uom_id              CHAR(3) NOT NULL CHECK (uom_id IN ('USD', 'CAD')),
    uom_id_to           CHAR(3) NOT NULL CHECK (uom_id_to IN ('USD', 'CAD')),
    from_date           DATE NOT NULL,
    thru_date           DATE,
    conversion_factor   NUMERIC(12, 6) NOT NULL CHECK (conversion_factor > 0),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (uom_id <> uom_id_to),
    CHECK (thru_date IS NULL OR thru_date >= from_date),
    UNIQUE (tenant_id, uom_id, uom_id_to, from_date)
);

-- FFV-inspired Per-Tenant Concurrency-Safe Document Number Generator (SELECT ... FOR UPDATE)
CREATE TABLE document_number_generators (
    generator_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id           UUID NOT NULL REFERENCES tenants(tenant_id),
    generator_code      VARCHAR(32) NOT NULL CHECK (generator_code IN (
                            'AGREEMENT', 'WARRANTY_CLAIM', 'RETURN_HEADER',
                            'WORK_EFFORT', 'SHIPMENT',
                            'CREDIT_MEMO', 'DEBIT_MEMO', 'REBATE_ACCRUAL'
                        )),
    prefix              VARCHAR(32) NOT NULL CHECK (NULLIF(BTRIM(prefix), '') IS NOT NULL),
    date_format         VARCHAR(32) NOT NULL DEFAULT 'YYYY',
    time_zone_id        VARCHAR(64) NOT NULL DEFAULT 'America/Edmonton',
    sequence_length     INT NOT NULL DEFAULT 4 CHECK (sequence_length BETWEEN 3 AND 10),
    last_generated_date VARCHAR(16),
    current_sequence    BIGINT NOT NULL DEFAULT 0 CHECK (current_sequence >= 0),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, generator_code)
);

-- OFBiz Invoice (CUST_RTN_INVOICE / DEBIT_MEMO / REBATE_ACCRUAL) + FieldTwin Append-Only Ledger
CREATE TABLE settlement_documents (
    doc_id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(tenant_id),
    doc_number              VARCHAR(64) NOT NULL,
    doc_type                VARCHAR(24) NOT NULL CHECK (doc_type IN ('CREDIT_MEMO', 'DEBIT_MEMO', 'REBATE_ACCRUAL')),
    party_id_from           UUID NOT NULL REFERENCES parties(party_id), -- Equipment OEM
    party_id_to             UUID NOT NULL REFERENCES parties(party_id), -- Dealer / Rental House
    source_type             VARCHAR(32) NOT NULL CHECK (source_type IN (
                                'WARRANTY_CLAIM', 'VOLUME_REBATE', 'RMA_CLAWBACK',
                                'QUOTA_ADJUSTMENT', 'HOUSE_ACCOUNT_COMMISSION'
                            )),
    source_ref_id           UUID NOT NULL,
    reversed_doc_id         UUID REFERENCES settlement_documents(doc_id),
    source_amount           NUMERIC(18, 4) NOT NULL,
    source_currency_uom     CHAR(3) NOT NULL CHECK (source_currency_uom IN ('USD', 'CAD')),
    settlement_amount       NUMERIC(18, 4) NOT NULL,
    settlement_currency_uom CHAR(3) NOT NULL CHECK (settlement_currency_uom IN ('USD', 'CAD')),
    fx_rate_snapshot        NUMERIC(12, 6) NOT NULL DEFAULT 1.000000 CHECK (fx_rate_snapshot > 0),
    fx_conversion_id        UUID REFERENCES uom_conversions_dated(conversion_id),
    rule_eval_log_id        UUID NOT NULL REFERENCES rule_evaluation_logs(eval_log_id),
    -- Read-only projection cache synced from erp_sync_outbox.sync_status (Single Source of Truth)
    erp_sync_status         VARCHAR(32) NOT NULL DEFAULT 'PENDING'
                            CHECK (erp_sync_status IN ('PENDING', 'SYNCED', 'FAILED')),
    erp_doc_id              VARCHAR(128),
    issued_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (tenant_id, doc_id),
    UNIQUE (tenant_id, doc_number),
    CHECK (
        (doc_type = 'DEBIT_MEMO' AND source_amount <= 0 AND settlement_amount <= 0)
        OR (doc_type IN ('CREDIT_MEMO', 'REBATE_ACCRUAL') AND source_amount >= 0 AND settlement_amount >= 0)
    ),
    CHECK (
        source_currency_uom <> settlement_currency_uom
        OR (fx_rate_snapshot = 1 AND settlement_amount = source_amount)
    )
);

CREATE INDEX idx_settlement_docs_dealer ON settlement_documents (tenant_id, party_id_to, issued_at DESC);

-- OFBiz CommunicationEvent (party-entitymodel.xml:732) + FFV BffNotifications: auditable operational alerts
CREATE TABLE communication_events (
    communication_event_id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    communication_event_type_id VARCHAR(32) NOT NULL CHECK (communication_event_type_id IN (
                                    'TIER_CLIFF_WARNING', 'CURE_PERIOD_ALERT', 'OVERRIDE_ESCALATION',
                                    'RMA_CLAWBACK_QUEUED', 'PARTS_AGING_ALERT',
                                    'MAINT_250H_OVERDUE', 'MAINT_500H_OVERDUE'
                                )),
    status_id                   VARCHAR(24) NOT NULL DEFAULT 'COM_ENTERED'
                                CHECK (status_id IN ('COM_ENTERED', 'COM_IN_PROGRESS', 'COM_COMPLETE', 'COM_CANCELLED')),
    party_id_from               UUID REFERENCES parties(party_id),
    party_id_to                 UUID NOT NULL REFERENCES parties(party_id),
    subject                     VARCHAR(255) NOT NULL,
    content                     TEXT NOT NULL,
    related_entity_type         VARCHAR(32) NOT NULL,
    related_entity_id           UUID NOT NULL,
    datetime_started            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at                     TIMESTAMPTZ,
    acknowledged_at             TIMESTAMPTZ,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (party_id_from IS NULL OR party_id_from <> party_id_to)
);

CREATE INDEX idx_comm_events_recipient ON communication_events
    (tenant_id, party_id_to, status_id, datetime_started DESC);

-- ============================================================================
-- 7B. AI Runtime Orchestration, Clause Provenance & External Integration Layer (V5.3 / R34: +4 tenant tables)
--     Preserves the FieldTwin Iron Law: Agent prepares BEFORE review (App Chat + MCP Server);
--     Deterministic rules adjudicate & bound exceptions; Humans sign off; Classic GUI serves as fallback.
-- ============================================================================

-- R33 Agent run audit & HITL correction flywheel table (async OCR / PDF compile / voice transcribe / RAG)
CREATE TABLE agent_runs (
    agent_run_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    run_type                    VARCHAR(40) NOT NULL CHECK (run_type IN (
                                    'CONTRACT_COMPILE', 'CLAIM_OCR_PRESCREEN', 'VOICE_TRANSCRIBE',
                                    'BOM_SEMANTIC_BIND', 'MANUAL_RAG_DIAGNOSE'
                                )),
    subject_entity_type         VARCHAR(40) NOT NULL CHECK (subject_entity_type IN (
                                    'AGREEMENT_VERSION', 'WARRANTY_CLAIM', 'CLAIM_CONTENT', 'PRODUCT'
                                )),
    subject_entity_id           UUID NOT NULL,
    input_data_resource_ids     JSONB NOT NULL DEFAULT '[]'::jsonb,
    model_id                    VARCHAR(128) NOT NULL,
    prompt_version              VARCHAR(64) NOT NULL,
    status_id                   VARCHAR(24) NOT NULL DEFAULT 'QUEUED' CHECK (status_id IN (
                                    'QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED'
                                )),
    min_confidence              NUMERIC(4, 3) CHECK (min_confidence IS NULL OR (min_confidence >= 0 AND min_confidence <= 1)),
    output_summary_json         JSONB,
    human_correction_diff_json  JSONB,
    reviewed_by_user_login_id   UUID REFERENCES user_logins(user_login_id),
    reviewed_at                 TIMESTAMPTZ,
    latency_ms                  INTEGER CHECK (latency_ms IS NULL OR latency_ms >= 0),
    error_code                  VARCHAR(64),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at                TIMESTAMPTZ,
    FOREIGN KEY (tenant_id, reviewed_by_user_login_id) REFERENCES user_logins(tenant_id, user_login_id),
    CHECK (completed_at IS NULL OR completed_at >= created_at),
    CHECK (human_correction_diff_json IS NULL OR (reviewed_by_user_login_id IS NOT NULL AND reviewed_at IS NOT NULL)),
    UNIQUE (tenant_id, agent_run_id)
);

CREATE INDEX idx_agent_runs_subject ON agent_runs (tenant_id, subject_entity_type, subject_entity_id, created_at DESC);
CREATE INDEX idx_agent_runs_status ON agent_runs (tenant_id, status_id, run_type);

-- R33 External data ingestion batch header (Excel / CSV / Email / NetSuite / QuickBooks / Salesforce)
CREATE TABLE integration_import_batches (
    batch_id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    source_system               VARCHAR(32) NOT NULL CHECK (source_system IN (
                                    'EXCEL_UPLOAD', 'EMAIL_INGEST', 'NETSUITE', 'QUICKBOOKS_ONLINE', 'SALESFORCE'
                                )),
    import_domain               VARCHAR(32) NOT NULL CHECK (import_domain IN (
                                    'SALES_TRANSACTIONS', 'FIXED_ASSETS', 'WARRANTY_CLAIMS', 'PARTS_INVENTORY'
                                )),
    source_data_resource_id     UUID REFERENCES data_resources(data_resource_id) ON DELETE SET NULL,
    status_id                   VARCHAR(32) NOT NULL DEFAULT 'STAGING' CHECK (status_id IN (
                                    'STAGING', 'VALIDATED', 'PARTIALLY_COMMITTED', 'COMMITTED', 'FAILED'
                                )),
    total_rows                  INTEGER NOT NULL DEFAULT 0 CHECK (total_rows >= 0),
    valid_rows                  INTEGER NOT NULL DEFAULT 0 CHECK (valid_rows >= 0),
    error_rows                  INTEGER NOT NULL DEFAULT 0 CHECK (error_rows >= 0),
    idempotency_key             VARCHAR(128) NOT NULL,
    created_by_user_login_id    UUID REFERENCES user_logins(user_login_id),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, source_data_resource_id) REFERENCES data_resources(tenant_id, data_resource_id) ON DELETE SET NULL,
    CHECK (valid_rows + error_rows <= total_rows),
    UNIQUE (tenant_id, batch_id),
    UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX idx_import_batches_status ON integration_import_batches (tenant_id, status_id, created_at DESC);

-- R33 Row-level staging & validation error isolation (prevents dirty rows from entering append-only ledgers)
CREATE TABLE integration_staging_rows (
    staging_row_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    batch_id                    UUID NOT NULL REFERENCES integration_import_batches(batch_id) ON DELETE CASCADE,
    row_number                  INTEGER NOT NULL CHECK (row_number >= 1),
    external_row_key            VARCHAR(128),
    raw_payload_json            JSONB NOT NULL,
    normalized_payload_json     JSONB,
    validation_status           VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (validation_status IN (
                                    'PENDING', 'VALID', 'DUPLICATE_SKIPPED', 'ERROR', 'COMMITTED'
                                )),
    error_messages_json         JSONB NOT NULL DEFAULT '[]'::jsonb,
    committed_entity_id         UUID,
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, batch_id) REFERENCES integration_import_batches(tenant_id, batch_id),
    UNIQUE (tenant_id, batch_id, row_number)
);

CREATE INDEX idx_staging_rows_batch_status ON integration_staging_rows (tenant_id, batch_id, validation_status);

-- R33 Financial settlement ERP write-back Outbox & reconciliation (12th row_version table)
CREATE TABLE erp_sync_outbox (
    outbox_id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id                   UUID NOT NULL REFERENCES tenants(tenant_id),
    settlement_doc_id           UUID NOT NULL REFERENCES settlement_documents(doc_id) ON DELETE CASCADE,
    erp_target                  VARCHAR(32) NOT NULL CHECK (erp_target IN (
                                    'NETSUITE', 'QUICKBOOKS_ONLINE', 'CSV_EXPORT'
                                )),
    sync_status                 VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (sync_status IN (
                                    'PENDING', 'EXPORTED_CSV', 'PUSHED', 'RECONCILED', 'FAILED_RETRYABLE', 'DEAD_LETTER'
                                )),
    attempt_count               INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    next_retry_at               TIMESTAMPTZ,
    external_erp_doc_id         VARCHAR(128),
    erp_reconciled_amount       NUMERIC(18, 4),
    discrepancy_amount          NUMERIC(18, 4),
    last_error_message          TEXT,
    row_version                 INTEGER NOT NULL DEFAULT 0 CHECK (row_version >= 0),
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (tenant_id, settlement_doc_id) REFERENCES settlement_documents(tenant_id, doc_id) ON DELETE CASCADE,
    CHECK (sync_status <> 'RECONCILED' OR (external_erp_doc_id IS NOT NULL AND erp_reconciled_amount IS NOT NULL)),
    UNIQUE (tenant_id, settlement_doc_id, erp_target)
);

CREATE INDEX idx_erp_outbox_status_retry ON erp_sync_outbox (tenant_id, sync_status, next_retry_at);

-- ============================================================================
-- 8. PostgreSQL Row-Level Security (RLS) — Read/Write-Split 3-Tier FORCE RLS
-- ============================================================================
-- Session GUCs set by API gateway per authenticated user_login (strictly unified across all 83 tenant tables):
--   app.tenant_id       (UUID)
--   app.scoped_party_id (UUID of external scoped Party — e.g. Dealer, Servicing Partner, or Upstream OEM;
--                        empty string for TENANT_INTERNAL operators / Tenant IT / System Agent / elevated Platform Ops)
--   app.access_scope    ('TENANT_INTERNAL' | 'EXTERNAL_SCOPED'; optional explicit hint aligned with app.scoped_party_id)
--
-- Read-isolation tiers (83/83 tenant tables): 13 Tier A + 53 Tier B + 17 Tier C.
-- Write-authority split (83/83 tenant tables = 332 discrete SELECT/INSERT/UPDATE/DELETE policies, 0 FOR ALL):
--   * 54 Tenant-internal-write-only tables: INSERT/UPDATE/DELETE require app.scoped_party_id IS NULL (Section 8.8 unified guard).
--   * 23 Dealer/Recipient-controlled writable tables:
--        warranty_claims, claim_line_items, claim_contents,
--        cust_request_statuses (servicing dealer INSERT DRAFT/SUBMITTED while parent claim DRAFT/SUBMITTED; UPDATE/DELETE OEM-only + trigger),
--        return_headers (CUSTOMER_RETURN & from_party_id = app.scoped_party_id & own claim only),
--        return_statuses (dealer INSERT RETURN_REQUESTED/RETURN_ACCEPTED on own open CUSTOMER_RETURN; UPDATE/DELETE OEM-only + trigger),
--        shipments (SALES_RETURN & from_party_id = app.scoped_party_id in INPUT/PACKED/SHIPPED; PURCHASE_RETURN strictly hidden),
--        shipment_items (dealer INSERT/UPDATE/DELETE on own open SALES_RETURN shipment),
--        shipment_route_segments (dealer INSERT/UPDATE/DELETE on own open SALES_RETURN shipment),
--        data_resources (CLAIM_SCOPED & owner_party_id = app.scoped_party_id only),
--        data_resource_blobs (parent CLAIM_SCOPED data_resource only),
--        inventory_items (owner_party_id = app.scoped_party_id & NON_SERIAL_INV_ITEM INSERT/UPDATE; DELETE OEM-only),
--        item_issuances (owner_party_id = app.scoped_party_id via inventory_items INSERT/UPDATE; DELETE OEM-only),
--        inventory_transfers (owner_party_id = app.scoped_party_id via inventory_items + both facilities visible INSERT/UPDATE; DELETE OEM-only),
--        physical_inventories (dealer INSERT/UPDATE on own facilities.owner_party_id = app.scoped_party_id; DELETE OEM-only),
--        inventory_item_variances (dealer INSERT on own inventory_items & own physical_inventories; UPDATE/DELETE OEM-only + trigger),
--        inventory_item_details (owner_party_id = app.scoped_party_id via inventory_items INSERT; UPDATE/DELETE OEM-only + trigger),
--        party_fixed_asset_assignments (selling/custodian dealer INSERT/UPDATE on own fixed_assets in REQUESTED/ASSIGNED/RETURNED; DELETE OEM-only),
--        work_efforts (servicing_party_id = app.scoped_party_id INSERT/UPDATE; DELETE OEM-only),
--        work_effort_party_assignments (servicing dealer INSERT/UPDATE on own work_efforts; DELETE OEM-only),
--        work_effort_good_standards (servicing dealer INSERT/UPDATE on own work_efforts; DELETE OEM-only),
--        fixed_asset_maints (servicing_party_id = app.scoped_party_id INSERT/UPDATE; DELETE OEM-only),
--        communication_events (recipient-controlled UPDATE in COM_ENTERED/COM_IN_PROGRESS/COM_COMPLETE; INSERT/DELETE OEM-only).
--   *  6 Field-appendable tables: fixed_asset_meters, geo_points, fixed_asset_geo_points, work_effort_statuses,
--        time_entries (INSERT on own servicing work_efforts; UPDATE/DELETE OEM-only),
--        shipment_statuses (INSERT INPUT/PACKED/SHIPPED on own open SALES_RETURN shipment; UPDATE/DELETE OEM-only + trigger).
-- Strictly Acyclic RLS DAG:
--   parties / fixed_assets / agreements / inventory_items / product_prices / supplier_products / party_contact_mechs / lots / product_categories / product_category_members / product_features / product_feature_appls (0 subqueries)
--   agreement_product_appls -> agreement_versions -> agreements
--   contact_mechs -> facilities, facility_contact_mechs / facility_parties / facility_assocs / physical_inventories -> facilities -> fixed_assets
--   item_issuances / inventory_transfers / inventory_item_variances -> inventory_items (& facilities / physical_inventories)
--   work_efforts / fixed_asset_maints -> fixed_assets; time_entries -> work_efforts
--   cust_request_parties / cust_request_statuses / claim_* / return_headers -> warranty_claims -> fixed_assets
--   shipments -> return_headers; shipment_items / shipment_route_segments / shipment_statuses -> shipments
--   return_items / return_statuses / shipment_receipts -> return_headers
--   data_resource_blobs -> data_resources -> claim_contents -> warranty_claims

-- 8.1 Tier A (1/8): parties (zero-subquery SELECT; OEM-write-only)
ALTER TABLE parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE parties FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_parties_select ON parties FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR party_class IN ('TENANT_PRINCIPAL', 'COMPONENT_OEM')
        )
    );

-- 8.2 Tier A (2/8): party_relationships (dealer sees own relationships; OEM-write-only)
ALTER TABLE party_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE party_relationships FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_party_relationships_select ON party_relationships FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR party_id_from = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR party_id_to = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
        )
    );

-- 8.3 Tier A (3/8): fixed_assets (zero-subquery SELECT; OEM-write-only)
ALTER TABLE fixed_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE fixed_assets FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_fixed_assets_select ON fixed_assets FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
        )
    );

-- 8.4 Tier A (4/8): warranty_claims (servicing dealer R/W; selling/custodian dealer read-only)
ALTER TABLE warranty_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE warranty_claims FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_claims_select ON warranty_claims FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR EXISTS (
                SELECT 1 FROM fixed_assets fa
                WHERE fa.fixed_asset_id = warranty_claims.fixed_asset_id
                  AND (
                      fa.selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      OR fa.custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  )
            )
        )
    );

CREATE POLICY rls_claims_insert ON warranty_claims FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('DRAFT', 'SUBMITTED')
            )
        )
    );

CREATE POLICY rls_claims_update ON warranty_claims FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('DRAFT', 'SUBMITTED', 'AUTO_REJECTED', 'REJECTED')
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('DRAFT', 'SUBMITTED', 'APPEALED')
            )
        )
    );

CREATE POLICY rls_claims_delete ON warranty_claims FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id = 'DRAFT'
            )
        )
    );

-- 8.5 Tier A (5..8/8): Direct dealer-party commercial & settlement tables (agreements, annual_quotas, sales_transactions, settlement_documents)
ALTER TABLE agreements ENABLE ROW LEVEL SECURITY;
ALTER TABLE agreements FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_agreements_select ON agreements FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR party_id_to = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
        )
    );

ALTER TABLE settlement_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE settlement_documents FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_settlement_documents_select ON settlement_documents FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR party_id_to = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
        )
    );

DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY['annual_quotas', 'sales_transactions']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format(
            'CREATE POLICY rls_%s_select ON %I FOR SELECT USING (
                tenant_id = current_setting(''app.tenant_id'', true)::uuid
                AND (
                    NULLIF(current_setting(''app.scoped_party_id'', true), '''') IS NULL
                    OR channel_party_id = NULLIF(current_setting(''app.scoped_party_id'', true), '''')::uuid
                )
            )',
            tbl, tbl
        );
    END LOOP;
END $$;

-- 8.5b Tier A (9/9): inventory_items (dealer reads & updates own NON_SERIAL_INV_ITEM stock; DELETE OEM-only)
ALTER TABLE inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_items FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_inventory_items_select ON inventory_items FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
        )
    );

CREATE POLICY rls_inventory_items_insert ON inventory_items FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND inventory_item_type_id = 'NON_SERIAL_INV_ITEM'
            )
        )
    );

CREATE POLICY rls_inventory_items_update ON inventory_items FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND inventory_item_type_id = 'NON_SERIAL_INV_ITEM'
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND inventory_item_type_id = 'NON_SERIAL_INV_ITEM'
            )
        )
    );

CREATE POLICY rls_inventory_items_oem_delete ON inventory_items FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- 8.5c Tier A (10/11): fixed_asset_maints (servicing dealer R/W on own logs; selling/custodian R/O; DELETE OEM-only)
ALTER TABLE fixed_asset_maints ENABLE ROW LEVEL SECURITY;
ALTER TABLE fixed_asset_maints FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_fixed_asset_maints_select ON fixed_asset_maints FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR EXISTS (
                SELECT 1 FROM fixed_assets fa
                WHERE fa.fixed_asset_id = fixed_asset_maints.fixed_asset_id
                  AND (
                      fa.selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      OR fa.custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  )
            )
        )
    );

CREATE POLICY rls_fixed_asset_maints_insert ON fixed_asset_maints FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('FAM_CREATED', 'FAM_IN_PROCESS', 'FAM_COMPLETED')
            )
        )
    );

CREATE POLICY rls_fixed_asset_maints_update ON fixed_asset_maints FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('FAM_CREATED', 'FAM_IN_PROCESS', 'FAM_COMPLETED')
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('FAM_CREATED', 'FAM_IN_PROCESS', 'FAM_COMPLETED')
            )
        )
    );

CREATE POLICY rls_fixed_asset_maints_oem_delete ON fixed_asset_maints FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- 8.5d Tier A (11/11): communication_events (OFBiz CommunicationEvent; recipient SELECT & controlled UPDATE; INSERT/DELETE OEM-only)
ALTER TABLE communication_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE communication_events FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_comm_events_select ON communication_events FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR party_id_to = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
        )
    );

CREATE POLICY rls_comm_events_oem_insert ON communication_events FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

CREATE POLICY rls_comm_events_update ON communication_events FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR party_id_to = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                party_id_to = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('COM_ENTERED', 'COM_IN_PROGRESS', 'COM_COMPLETE')
            )
        )
    );

CREATE POLICY rls_comm_events_oem_delete ON communication_events FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- 8.5e Tier A (12/13): work_efforts (servicing dealer R/W; selling/custodian R/O via fixed_assets; DELETE OEM-only)
ALTER TABLE work_efforts ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_efforts FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_work_efforts_select ON work_efforts FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR (
                fixed_asset_id IS NOT NULL
                AND EXISTS (
                    SELECT 1 FROM fixed_assets fa
                    WHERE fa.fixed_asset_id = work_efforts.fixed_asset_id
                      AND (
                          fa.selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                          OR fa.custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      )
                )
            )
        )
    );

CREATE POLICY rls_work_efforts_insert ON work_efforts FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND current_status_id IN ('WE_SCHEDULED', 'WE_IN_PROGRESS', 'WE_COMPLETED')
            )
        )
    );

CREATE POLICY rls_work_efforts_update ON work_efforts FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND current_status_id IN ('WE_SCHEDULED', 'WE_IN_PROGRESS', 'WE_COMPLETED')
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND current_status_id IN ('WE_SCHEDULED', 'WE_IN_PROGRESS', 'WE_COMPLETED')
            )
        )
    );

CREATE POLICY rls_work_efforts_oem_delete ON work_efforts FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- 8.5f Tier A (13/13): shipments (dealer sees/edits ONLY SALES_RETURN from own party; OEM PURCHASE_RETURN subrogation strictly hidden)
ALTER TABLE shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipments FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_shipments_select ON shipments FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                shipment_type_id = 'SALES_RETURN'
                AND from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
            OR (
                shipment_type_id IN ('SALES_SHIPMENT', 'TRANSFER')
                AND (
                    from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                    OR to_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                )
            )
        )
    );

CREATE POLICY rls_shipments_insert ON shipments FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                shipment_type_id = 'SALES_RETURN'
                AND from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED')
            )
        )
    );

CREATE POLICY rls_shipments_update ON shipments FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                shipment_type_id = 'SALES_RETURN'
                AND from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED')
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                shipment_type_id = 'SALES_RETURN'
                AND from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED')
            )
        )
    );

CREATE POLICY rls_shipments_delete ON shipments FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                shipment_type_id = 'SALES_RETURN'
                AND from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id = 'SHIPMENT_INPUT'
            )
        )
    );

-- 8.6 Tier B (51 tables): Parent-scoped & resource-scoped FORCE RLS
ALTER TABLE facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE facilities FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_facilities_select ON facilities FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR facility_type_id IN ('OEM_WAREHOUSE', 'RMA_INSPECTION_CENTER')
            OR owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR EXISTS (
                SELECT 1 FROM fixed_assets fa
                WHERE fa.current_facility_id = facilities.facility_id
            )
        )
    );
ALTER TABLE party_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE party_roles FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_party_roles_select ON party_roles FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM parties p
                WHERE p.party_id = party_roles.party_id
            )
        )
    );

ALTER TABLE party_identifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE party_identifications FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_party_identifications_select ON party_identifications FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM parties p
                WHERE p.party_id = party_identifications.party_id
            )
        )
    );

ALTER TABLE inventory_item_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_item_details FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_inventory_item_details_select ON inventory_item_details FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM inventory_items ii
                WHERE ii.inventory_item_id = inventory_item_details.inventory_item_id
                  AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_inventory_item_details_insert ON inventory_item_details FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM inventory_items ii
                WHERE ii.inventory_item_id = inventory_item_details.inventory_item_id
                  AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_inventory_item_details_oem_update ON inventory_item_details FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );
CREATE POLICY rls_inventory_item_details_oem_delete ON inventory_item_details FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE user_logins ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_logins FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_user_logins_select ON user_logins FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM party_relationships pr
                WHERE pr.party_id_to = user_logins.party_id
                  AND pr.party_id_from = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND pr.status_id = 'PARTYREL_ACTIVE'
                  AND (pr.thru_date IS NULL OR pr.thru_date >= CURRENT_DATE)
            )
        )
    );

ALTER TABLE user_login_security_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_login_security_groups FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_user_login_security_groups_select ON user_login_security_groups FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR scope_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR EXISTS (
                SELECT 1 FROM user_logins ul
                JOIN party_relationships pr
                  ON pr.party_id_to = ul.party_id
                 AND pr.tenant_id = ul.tenant_id
                WHERE ul.user_login_id = user_login_security_groups.user_login_id
                  AND ul.tenant_id = user_login_security_groups.tenant_id
                  AND pr.party_id_from = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND pr.status_id = 'PARTYREL_ACTIVE'
                  AND (pr.thru_date IS NULL OR pr.thru_date >= CURRENT_DATE)
            )
        )
    );

ALTER TABLE agreement_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE agreement_versions FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_agreement_versions_select ON agreement_versions FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM agreements a
                WHERE a.agreement_id = agreement_versions.agreement_id
                  AND a.party_id_to = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );

DO $$
DECLARE
    tbl TEXT;
BEGIN
    -- Agreement-version child tables (3 tables)
    FOREACH tbl IN ARRAY ARRAY['agreement_terms', 'agreement_geographical_appls', 'rule_evaluation_logs']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format(
            'CREATE POLICY rls_%s_select ON %I FOR SELECT USING (
                tenant_id = current_setting(''app.tenant_id'', true)::uuid
                AND (
                    NULLIF(current_setting(''app.scoped_party_id'', true), '''') IS NULL
                    OR EXISTS (
                        SELECT 1 FROM agreement_versions av
                        JOIN agreements a ON a.agreement_id = av.agreement_id
                        WHERE av.version_id = %I.version_id
                          AND a.party_id_to = NULLIF(current_setting(''app.scoped_party_id'', true), '''')::uuid
                    )
                )
            )',
            tbl, tbl, tbl
        );
    END LOOP;

    -- Asset-scoped child tables (5 tables: selling/custodian AND cross-dealer servicing visibility)
    FOREACH tbl IN ARRAY ARRAY['fixed_asset_idents', 'fixed_asset_registrations', 'asset_warranty_coverages', 'fixed_asset_meters', 'fixed_asset_geo_points']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format(
            'CREATE POLICY rls_%s_select ON %I FOR SELECT USING (
                tenant_id = current_setting(''app.tenant_id'', true)::uuid
                AND (
                    NULLIF(current_setting(''app.scoped_party_id'', true), '''') IS NULL
                    OR EXISTS (
                        SELECT 1 FROM fixed_assets fa
                        WHERE fa.fixed_asset_id = %I.fixed_asset_id
                          AND (
                              fa.selling_party_id = NULLIF(current_setting(''app.scoped_party_id'', true), '''')::uuid
                              OR fa.custodian_party_id = NULLIF(current_setting(''app.scoped_party_id'', true), '''')::uuid
                          )
                    )
                    OR EXISTS (
                        SELECT 1 FROM warranty_claims wc
                        WHERE wc.fixed_asset_id = %I.fixed_asset_id
                          AND wc.servicing_party_id = NULLIF(current_setting(''app.scoped_party_id'', true), '''')::uuid
                    )
                )
            )',
            tbl, tbl, tbl, tbl
        );
    END LOOP;

    -- Claim-scoped child tables (3 tables)
    FOREACH tbl IN ARRAY ARRAY['claim_line_items', 'claim_contents', 'claim_adjudication_overrides']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format(
            'CREATE POLICY rls_%s_select ON %I FOR SELECT USING (
                tenant_id = current_setting(''app.tenant_id'', true)::uuid
                AND (
                    NULLIF(current_setting(''app.scoped_party_id'', true), '''') IS NULL
                    OR EXISTS (
                        SELECT 1 FROM warranty_claims wc
                        WHERE wc.claim_id = %I.claim_id
                    )
                )
            )',
            tbl, tbl, tbl
        );
    END LOOP;

    -- V5.4 (B1): Split claim_line_items (DRAFT/SUBMITTED only — prevents tampering with adjudicated lines during appeal)
    -- vs. claim_contents (DRAFT/SUBMITTED/APPEALED — allows servicing dealers to attach supplemental 500h PM logs on appeal)
    CREATE POLICY rls_claim_line_items_insert ON claim_line_items FOR INSERT WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = claim_line_items.claim_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND wc.status_id IN ('DRAFT', 'SUBMITTED')
            )
        )
    );
    CREATE POLICY rls_claim_line_items_update ON claim_line_items FOR UPDATE USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = claim_line_items.claim_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND wc.status_id IN ('DRAFT', 'SUBMITTED')
            )
        )
    ) WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = claim_line_items.claim_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND wc.status_id IN ('DRAFT', 'SUBMITTED')
            )
        )
    );
    CREATE POLICY rls_claim_line_items_delete ON claim_line_items FOR DELETE USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = claim_line_items.claim_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND wc.status_id IN ('DRAFT', 'SUBMITTED')
            )
        )
    );

    CREATE POLICY rls_claim_contents_insert ON claim_contents FOR INSERT WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = claim_contents.claim_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND wc.status_id IN ('DRAFT', 'SUBMITTED', 'APPEALED')
            )
        )
    );
    CREATE POLICY rls_claim_contents_update ON claim_contents FOR UPDATE USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = claim_contents.claim_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND wc.status_id IN ('DRAFT', 'SUBMITTED', 'APPEALED')
            )
        )
    ) WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = claim_contents.claim_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND wc.status_id IN ('DRAFT', 'SUBMITTED', 'APPEALED')
            )
        )
    );
    CREATE POLICY rls_claim_contents_delete ON claim_contents FOR DELETE USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = claim_contents.claim_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND wc.status_id IN ('DRAFT', 'SUBMITTED', 'APPEALED')
            )
        )
    );
END $$;

-- Tier B (continued): return_headers (dealer sees/edits ONLY CUSTOMER_RETURN; OEM VENDOR_RETURN subrogation strictly hidden)
ALTER TABLE return_headers ENABLE ROW LEVEL SECURITY;
ALTER TABLE return_headers FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_return_headers_select ON return_headers FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                return_header_type_id = 'CUSTOMER_RETURN'
                AND (
                    from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                    OR EXISTS (
                        SELECT 1 FROM warranty_claims wc
                        WHERE wc.claim_id = return_headers.claim_id
                    )
                )
            )
        )
    );

CREATE POLICY rls_return_headers_insert ON return_headers FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                return_header_type_id = 'CUSTOMER_RETURN'
                AND from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('RETURN_REQUESTED', 'RETURN_ACCEPTED')
                AND (
                    claim_id IS NULL
                    OR EXISTS (
                        SELECT 1 FROM warranty_claims wc
                        WHERE wc.claim_id = return_headers.claim_id
                          AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                    )
                )
            )
        )
    );

CREATE POLICY rls_return_headers_update ON return_headers FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                return_header_type_id = 'CUSTOMER_RETURN'
                AND from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('RETURN_REQUESTED', 'RETURN_ACCEPTED')
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                return_header_type_id = 'CUSTOMER_RETURN'
                AND from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id IN ('RETURN_REQUESTED', 'RETURN_ACCEPTED')
                AND (
                    claim_id IS NULL
                    OR EXISTS (
                        SELECT 1 FROM warranty_claims wc
                        WHERE wc.claim_id = return_headers.claim_id
                          AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                    )
                )
            )
        )
    );

CREATE POLICY rls_return_headers_delete ON return_headers FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                return_header_type_id = 'CUSTOMER_RETURN'
                AND from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND status_id = 'RETURN_REQUESTED'
            )
        )
    );

ALTER TABLE return_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE return_items FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_return_items_select ON return_items FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM return_headers rh
                WHERE rh.return_id = return_items.return_id
            )
        )
    );

-- Tier B (continued): Unified data_resources & data_resource_blobs (scope-aware SELECT; CLAIM_SCOPED dealer R/W)
ALTER TABLE data_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_resources FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_data_resources_select ON data_resources FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR resource_scope = 'CATALOG_SHARED'
            OR owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR (
                resource_scope = 'CLAIM_SCOPED'
                AND EXISTS (
                    SELECT 1 FROM claim_contents cc
                    WHERE cc.data_resource_id = data_resources.data_resource_id
                )
            )
        )
    );

CREATE POLICY rls_data_resources_insert ON data_resources FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                resource_scope = 'CLAIM_SCOPED'
                AND owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );

CREATE POLICY rls_data_resources_update ON data_resources FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                resource_scope = 'CLAIM_SCOPED'
                AND owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND NOT EXISTS (
                    SELECT 1 FROM claim_contents cc
                    JOIN warranty_claims wc ON wc.claim_id = cc.claim_id
                    WHERE cc.data_resource_id = data_resources.data_resource_id
                      AND wc.status_id NOT IN ('DRAFT', 'SUBMITTED', 'APPEALED')
                )
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                resource_scope = 'CLAIM_SCOPED'
                AND owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );

CREATE POLICY rls_data_resources_delete ON data_resources FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                resource_scope = 'CLAIM_SCOPED'
                AND owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                AND NOT EXISTS (
                    SELECT 1 FROM claim_contents cc
                    JOIN warranty_claims wc ON wc.claim_id = cc.claim_id
                    WHERE cc.data_resource_id = data_resources.data_resource_id
                      AND wc.status_id NOT IN ('DRAFT', 'SUBMITTED', 'APPEALED')
                )
            )
        )
    );

ALTER TABLE data_resource_blobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE data_resource_blobs FORCE ROW LEVEL SECURITY;

CREATE POLICY rls_data_resource_blobs_select ON data_resource_blobs FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM data_resources dr
                WHERE dr.data_resource_id = data_resource_blobs.data_resource_id
            )
        )
    );

CREATE POLICY rls_data_resource_blobs_insert ON data_resource_blobs FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM data_resources dr
                WHERE dr.data_resource_id = data_resource_blobs.data_resource_id
                  AND dr.resource_scope = 'CLAIM_SCOPED'
                  AND dr.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );

CREATE POLICY rls_data_resource_blobs_update ON data_resource_blobs FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM data_resources dr
                WHERE dr.data_resource_id = data_resource_blobs.data_resource_id
                  AND dr.resource_scope = 'CLAIM_SCOPED'
                  AND dr.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM data_resources dr
                WHERE dr.data_resource_id = data_resource_blobs.data_resource_id
                  AND dr.resource_scope = 'CLAIM_SCOPED'
                  AND dr.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );

CREATE POLICY rls_data_resource_blobs_delete ON data_resource_blobs FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM data_resources dr
                WHERE dr.data_resource_id = data_resource_blobs.data_resource_id
                  AND dr.resource_scope = 'CLAIM_SCOPED'
                  AND dr.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );

-- Field-appendable INSERT on fixed_asset_meters for selling/custodian OR active servicing dealer; UPDATE/DELETE OEM-only
CREATE POLICY rls_fixed_asset_meters_insert ON fixed_asset_meters FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM fixed_assets fa
                WHERE fa.fixed_asset_id = fixed_asset_meters.fixed_asset_id
                  AND (
                      fa.selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      OR fa.custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  )
            )
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.fixed_asset_id = fixed_asset_meters.fixed_asset_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );

CREATE POLICY rls_fixed_asset_meters_oem_update ON fixed_asset_meters FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

CREATE POLICY rls_fixed_asset_meters_oem_delete ON fixed_asset_meters FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- Field-appendable INSERT on geo_points for OEM + dealer/field (tenant-wide GPS coordinates); UPDATE/DELETE OEM-only
CREATE POLICY rls_geo_points_insert ON geo_points FOR INSERT
    WITH CHECK (tenant_id = current_setting('app.tenant_id', true)::uuid);

CREATE POLICY rls_geo_points_oem_update ON geo_points FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

CREATE POLICY rls_geo_points_oem_delete ON geo_points FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- Field-appendable INSERT on fixed_asset_geo_points when parent fixed_assets is visible; UPDATE/DELETE OEM-only
CREATE POLICY rls_fixed_asset_geo_points_insert ON fixed_asset_geo_points FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM fixed_assets fa
                WHERE fa.fixed_asset_id = fixed_asset_geo_points.fixed_asset_id
                  AND (
                      fa.selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      OR fa.custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  )
            )
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.fixed_asset_id = fixed_asset_geo_points.fixed_asset_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );

CREATE POLICY rls_fixed_asset_geo_points_oem_update ON fixed_asset_geo_points FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

CREATE POLICY rls_fixed_asset_geo_points_oem_delete ON fixed_asset_geo_points FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );


-- V4.7 + V4.8 Tier B tables (10 tables): contact_mechs, party_contact_mechs, facility_contact_mechs,
-- facility_locations, product_facilities, product_prices, supplier_products, item_issuances,
-- cust_request_statuses, return_statuses (100% unified on app.tenant_id & app.scoped_party_id; 0 FOR ALL)
ALTER TABLE facility_contact_mechs ENABLE ROW LEVEL SECURITY;
ALTER TABLE facility_contact_mechs FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_facility_contact_mechs_select ON facility_contact_mechs FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE f.facility_id = facility_contact_mechs.facility_id
                  AND f.tenant_id = facility_contact_mechs.tenant_id
            )
        )
    );

ALTER TABLE contact_mechs ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_mechs FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_contact_mechs_select ON contact_mechs FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE f.primary_contact_mech_id = contact_mechs.contact_mech_id
                  AND f.tenant_id = contact_mechs.tenant_id
            )
            OR EXISTS (
                SELECT 1 FROM facility_contact_mechs fcm
                WHERE fcm.contact_mech_id = contact_mechs.contact_mech_id
                  AND fcm.tenant_id = contact_mechs.tenant_id
            )
        )
    );

ALTER TABLE party_contact_mechs ENABLE ROW LEVEL SECURITY;
ALTER TABLE party_contact_mechs FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_party_contact_mechs_select ON party_contact_mechs FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
        )
    );

ALTER TABLE facility_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE facility_locations FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_facility_locations_select ON facility_locations FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE f.facility_id = facility_locations.facility_id
                  AND f.tenant_id = facility_locations.tenant_id
            )
        )
    );

ALTER TABLE product_facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_facilities FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_product_facilities_select ON product_facilities FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE f.facility_id = product_facilities.facility_id
                  AND f.tenant_id = product_facilities.tenant_id
            )
        )
    );

ALTER TABLE product_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_prices FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_product_prices_select ON product_prices FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR product_price_type_id IN ('LIST_PRICE', 'DEALER_NET', 'WARRANTY_REIMB')
        )
    );

ALTER TABLE supplier_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_products FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_supplier_products_select ON supplier_products FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
        )
    );

ALTER TABLE item_issuances ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_issuances FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_item_issuances_select ON item_issuances FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM inventory_items ii
                WHERE ii.inventory_item_id = item_issuances.inventory_item_id
                  AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
            OR (
                item_issuances.maint_hist_seq_id IS NOT NULL
                AND EXISTS (
                    SELECT 1 FROM fixed_asset_maints fam
                    WHERE fam.fixed_asset_id = item_issuances.fixed_asset_id
                      AND fam.maint_hist_seq_id = item_issuances.maint_hist_seq_id
                )
            )
        )
    );
CREATE POLICY rls_item_issuances_insert ON item_issuances FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM inventory_items ii
                WHERE ii.inventory_item_id = item_issuances.inventory_item_id
                  AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_item_issuances_update ON item_issuances FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM inventory_items ii
                WHERE ii.inventory_item_id = item_issuances.inventory_item_id
                  AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM inventory_items ii
                WHERE ii.inventory_item_id = item_issuances.inventory_item_id
                  AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_item_issuances_oem_delete ON item_issuances FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE cust_request_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE cust_request_statuses FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_cust_request_statuses_select ON cust_request_statuses FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = cust_request_statuses.claim_id
                  AND wc.tenant_id = cust_request_statuses.tenant_id
            )
        )
    );
CREATE POLICY rls_cust_request_statuses_insert ON cust_request_statuses FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                cust_request_statuses.status_id IN ('DRAFT', 'SUBMITTED', 'APPEALED')
                AND EXISTS (
                    SELECT 1 FROM warranty_claims wc
                    WHERE wc.claim_id = cust_request_statuses.claim_id
                      AND wc.tenant_id = cust_request_statuses.tenant_id
                      AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      AND wc.status_id IN ('DRAFT', 'SUBMITTED', 'APPEALED')
                )
            )
        )
    );
CREATE POLICY rls_cust_request_statuses_oem_update ON cust_request_statuses FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );
CREATE POLICY rls_cust_request_statuses_oem_delete ON cust_request_statuses FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE return_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE return_statuses FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_return_statuses_select ON return_statuses FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM return_headers rh
                WHERE rh.return_id = return_statuses.return_id
                  AND rh.tenant_id = return_statuses.tenant_id
            )
        )
    );
CREATE POLICY rls_return_statuses_insert ON return_statuses FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                return_statuses.status_id IN ('RETURN_REQUESTED', 'RETURN_ACCEPTED')
                AND EXISTS (
                    SELECT 1 FROM return_headers rh
                    WHERE rh.return_id = return_statuses.return_id
                      AND rh.tenant_id = return_statuses.tenant_id
                      AND rh.return_header_type_id = 'CUSTOMER_RETURN'
                      AND rh.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      AND rh.status_id IN ('RETURN_REQUESTED', 'RETURN_ACCEPTED')
                )
            )
        )
    );
CREATE POLICY rls_return_statuses_oem_update ON return_statuses FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );
CREATE POLICY rls_return_statuses_oem_delete ON return_statuses FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- V4.9 Tier B tables (4 tables): facility_parties, inventory_transfers, cust_request_parties, shipment_receipts
ALTER TABLE facility_parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE facility_parties FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_facility_parties_select ON facility_parties FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE f.facility_id = facility_parties.facility_id
                  AND f.tenant_id = facility_parties.tenant_id
            )
        )
    );

ALTER TABLE inventory_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_transfers FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_inventory_transfers_select ON inventory_transfers FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM inventory_items ii
                WHERE ii.inventory_item_id = inventory_transfers.inventory_item_id
                  AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_inventory_transfers_insert ON inventory_transfers FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                EXISTS (
                    SELECT 1 FROM inventory_items ii
                    WHERE ii.inventory_item_id = inventory_transfers.inventory_item_id
                      AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                )
                AND EXISTS (
                    SELECT 1 FROM facilities f
                    WHERE f.facility_id = inventory_transfers.facility_id
                      AND f.tenant_id = inventory_transfers.tenant_id
                )
                AND EXISTS (
                    SELECT 1 FROM facilities f2
                    WHERE f2.facility_id = inventory_transfers.facility_id_to
                      AND f2.tenant_id = inventory_transfers.tenant_id
                )
            )
        )
    );
CREATE POLICY rls_inventory_transfers_update ON inventory_transfers FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM inventory_items ii
                WHERE ii.inventory_item_id = inventory_transfers.inventory_item_id
                  AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                EXISTS (
                    SELECT 1 FROM inventory_items ii
                    WHERE ii.inventory_item_id = inventory_transfers.inventory_item_id
                      AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                )
                AND EXISTS (
                    SELECT 1 FROM facilities f
                    WHERE f.facility_id = inventory_transfers.facility_id
                      AND f.tenant_id = inventory_transfers.tenant_id
                )
                AND EXISTS (
                    SELECT 1 FROM facilities f2
                    WHERE f2.facility_id = inventory_transfers.facility_id_to
                      AND f2.tenant_id = inventory_transfers.tenant_id
                )
            )
        )
    );
CREATE POLICY rls_inventory_transfers_oem_delete ON inventory_transfers FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE cust_request_parties ENABLE ROW LEVEL SECURITY;
ALTER TABLE cust_request_parties FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_cust_request_parties_select ON cust_request_parties FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = cust_request_parties.claim_id
                  AND wc.tenant_id = cust_request_parties.tenant_id
            )
        )
    );

ALTER TABLE shipment_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipment_receipts FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_shipment_receipts_select ON shipment_receipts FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM return_headers rh
                WHERE rh.return_id = shipment_receipts.return_id
                  AND rh.tenant_id = shipment_receipts.tenant_id
            )
        )
    );

-- V5.0 Tier B tables (4 tables): agreement_product_appls, facility_assocs, physical_inventories, inventory_item_variances
ALTER TABLE agreement_product_appls ENABLE ROW LEVEL SECURITY;
ALTER TABLE agreement_product_appls FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_agreement_product_appls_select ON agreement_product_appls FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM agreement_versions av
                JOIN agreements a ON a.agreement_id = av.agreement_id
                WHERE av.version_id = agreement_product_appls.version_id
                  AND a.party_id_to = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );

ALTER TABLE facility_assocs ENABLE ROW LEVEL SECURITY;
ALTER TABLE facility_assocs FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_facility_assocs_select ON facility_assocs FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE (f.facility_id = facility_assocs.facility_id OR f.facility_id = facility_assocs.facility_id_to)
                  AND f.tenant_id = facility_assocs.tenant_id
            )
        )
    );

ALTER TABLE physical_inventories ENABLE ROW LEVEL SECURITY;
ALTER TABLE physical_inventories FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_physical_inventories_select ON physical_inventories FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE f.facility_id = physical_inventories.facility_id
                  AND f.tenant_id = physical_inventories.tenant_id
            )
        )
    );
CREATE POLICY rls_physical_inventories_insert ON physical_inventories FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE f.facility_id = physical_inventories.facility_id
                  AND f.tenant_id = physical_inventories.tenant_id
                  AND f.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_physical_inventories_update ON physical_inventories FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE f.facility_id = physical_inventories.facility_id
                  AND f.tenant_id = physical_inventories.tenant_id
                  AND f.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM facilities f
                WHERE f.facility_id = physical_inventories.facility_id
                  AND f.tenant_id = physical_inventories.tenant_id
                  AND f.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_physical_inventories_oem_delete ON physical_inventories FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE inventory_item_variances ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_item_variances FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_inventory_item_variances_select ON inventory_item_variances FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM inventory_items ii
                WHERE ii.inventory_item_id = inventory_item_variances.inventory_item_id
                  AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_inventory_item_variances_insert ON inventory_item_variances FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                EXISTS (
                    SELECT 1 FROM inventory_items ii
                    WHERE ii.inventory_item_id = inventory_item_variances.inventory_item_id
                      AND ii.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                )
                AND EXISTS (
                    SELECT 1 FROM physical_inventories pi
                    JOIN facilities f ON f.facility_id = pi.facility_id
                    WHERE pi.physical_inventory_id = inventory_item_variances.physical_inventory_id
                      AND pi.tenant_id = inventory_item_variances.tenant_id
                      AND f.owner_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                )
            )
        )
    );
CREATE POLICY rls_inventory_item_variances_oem_update ON inventory_item_variances FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );
CREATE POLICY rls_inventory_item_variances_oem_delete ON inventory_item_variances FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- V5.1 Tier B tables (4 tables): time_entries, shipment_items, shipment_route_segments, shipment_statuses
ALTER TABLE time_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE time_entries FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_time_entries_select ON time_entries FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = time_entries.work_effort_id
                  AND we.tenant_id = time_entries.tenant_id
            )
        )
    );
CREATE POLICY rls_time_entries_insert ON time_entries FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = time_entries.work_effort_id
                  AND we.tenant_id = time_entries.tenant_id
                  AND we.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_time_entries_oem_update ON time_entries FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );
CREATE POLICY rls_time_entries_oem_delete ON time_entries FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE shipment_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipment_items FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_shipment_items_select ON shipment_items FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_items.shipment_id
                  AND s.tenant_id = shipment_items.tenant_id
            )
        )
    );
CREATE POLICY rls_shipment_items_insert ON shipment_items FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_items.shipment_id
                  AND s.tenant_id = shipment_items.tenant_id
                  AND s.shipment_type_id = 'SALES_RETURN'
                  AND s.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND s.status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED')
            )
        )
    );
CREATE POLICY rls_shipment_items_update ON shipment_items FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_items.shipment_id
                  AND s.tenant_id = shipment_items.tenant_id
                  AND s.shipment_type_id = 'SALES_RETURN'
                  AND s.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND s.status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED')
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_items.shipment_id
                  AND s.tenant_id = shipment_items.tenant_id
                  AND s.shipment_type_id = 'SALES_RETURN'
                  AND s.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND s.status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED')
            )
        )
    );
CREATE POLICY rls_shipment_items_delete ON shipment_items FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_items.shipment_id
                  AND s.tenant_id = shipment_items.tenant_id
                  AND s.shipment_type_id = 'SALES_RETURN'
                  AND s.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND s.status_id = 'SHIPMENT_INPUT'
            )
        )
    );

ALTER TABLE shipment_route_segments ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipment_route_segments FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_shipment_route_segments_select ON shipment_route_segments FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_route_segments.shipment_id
                  AND s.tenant_id = shipment_route_segments.tenant_id
            )
        )
    );
CREATE POLICY rls_shipment_route_segments_insert ON shipment_route_segments FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_route_segments.shipment_id
                  AND s.tenant_id = shipment_route_segments.tenant_id
                  AND s.shipment_type_id = 'SALES_RETURN'
                  AND s.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND s.status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED')
            )
        )
    );
CREATE POLICY rls_shipment_route_segments_update ON shipment_route_segments FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_route_segments.shipment_id
                  AND s.tenant_id = shipment_route_segments.tenant_id
                  AND s.shipment_type_id = 'SALES_RETURN'
                  AND s.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND s.status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED')
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_route_segments.shipment_id
                  AND s.tenant_id = shipment_route_segments.tenant_id
                  AND s.shipment_type_id = 'SALES_RETURN'
                  AND s.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND s.status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED')
            )
        )
    );
CREATE POLICY rls_shipment_route_segments_delete ON shipment_route_segments FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_route_segments.shipment_id
                  AND s.tenant_id = shipment_route_segments.tenant_id
                  AND s.shipment_type_id = 'SALES_RETURN'
                  AND s.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  AND s.status_id = 'SHIPMENT_INPUT'
            )
        )
    );

ALTER TABLE shipment_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE shipment_statuses FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_shipment_statuses_select ON shipment_statuses FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM shipments s
                WHERE s.shipment_id = shipment_statuses.shipment_id
                  AND s.tenant_id = shipment_statuses.tenant_id
            )
        )
    );
CREATE POLICY rls_shipment_statuses_insert ON shipment_statuses FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                shipment_statuses.status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED')
                AND EXISTS (
                    SELECT 1 FROM shipments s
                    WHERE s.shipment_id = shipment_statuses.shipment_id
                      AND s.tenant_id = shipment_statuses.tenant_id
                      AND s.shipment_type_id = 'SALES_RETURN'
                      AND s.from_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      AND s.status_id IN ('SHIPMENT_INPUT', 'SHIPMENT_PACKED', 'SHIPMENT_SHIPPED')
                )
            )
        )
    );
CREATE POLICY rls_shipment_statuses_oem_update ON shipment_statuses FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );
CREATE POLICY rls_shipment_statuses_oem_delete ON shipment_statuses FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- V5.2 Tier B tables (4 tables): party_fixed_asset_assignments, work_effort_party_assignments, work_effort_statuses, work_effort_good_standards
ALTER TABLE party_fixed_asset_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE party_fixed_asset_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_party_fixed_asset_assignments_select ON party_fixed_asset_assignments FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            OR EXISTS (
                SELECT 1 FROM fixed_assets fa
                WHERE fa.fixed_asset_id = party_fixed_asset_assignments.fixed_asset_id
                  AND fa.tenant_id = party_fixed_asset_assignments.tenant_id
                  AND (
                      fa.selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      OR fa.custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  )
            )
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.fixed_asset_id = party_fixed_asset_assignments.fixed_asset_id
                  AND wc.tenant_id = party_fixed_asset_assignments.tenant_id
                  AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_party_fixed_asset_assignments_insert ON party_fixed_asset_assignments FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                status_id IN ('FA_ASGN_REQUESTED', 'FA_ASGN_ASSIGNED', 'FA_ASGN_RETURNED')
                AND EXISTS (
                    SELECT 1 FROM fixed_assets fa
                    WHERE fa.fixed_asset_id = party_fixed_asset_assignments.fixed_asset_id
                      AND fa.tenant_id = party_fixed_asset_assignments.tenant_id
                      AND (
                          fa.selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                          OR fa.custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      )
                )
            )
        )
    );
CREATE POLICY rls_party_fixed_asset_assignments_update ON party_fixed_asset_assignments FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM fixed_assets fa
                WHERE fa.fixed_asset_id = party_fixed_asset_assignments.fixed_asset_id
                  AND fa.tenant_id = party_fixed_asset_assignments.tenant_id
                  AND (
                      fa.selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      OR fa.custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  )
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                status_id IN ('FA_ASGN_REQUESTED', 'FA_ASGN_ASSIGNED', 'FA_ASGN_RETURNED')
                AND EXISTS (
                    SELECT 1 FROM fixed_assets fa
                    WHERE fa.fixed_asset_id = party_fixed_asset_assignments.fixed_asset_id
                      AND fa.tenant_id = party_fixed_asset_assignments.tenant_id
                      AND (
                          fa.selling_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                          OR fa.custodian_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      )
                )
            )
        )
    );
CREATE POLICY rls_party_fixed_asset_assignments_oem_delete ON party_fixed_asset_assignments FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE work_effort_party_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_effort_party_assignments FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_work_effort_party_assignments_select ON work_effort_party_assignments FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = work_effort_party_assignments.work_effort_id
                  AND we.tenant_id = work_effort_party_assignments.tenant_id
            )
        )
    );
CREATE POLICY rls_work_effort_party_assignments_insert ON work_effort_party_assignments FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = work_effort_party_assignments.work_effort_id
                  AND we.tenant_id = work_effort_party_assignments.tenant_id
                  AND we.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_work_effort_party_assignments_update ON work_effort_party_assignments FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = work_effort_party_assignments.work_effort_id
                  AND we.tenant_id = work_effort_party_assignments.tenant_id
                  AND we.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = work_effort_party_assignments.work_effort_id
                  AND we.tenant_id = work_effort_party_assignments.tenant_id
                  AND we.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_work_effort_party_assignments_oem_delete ON work_effort_party_assignments FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE work_effort_statuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_effort_statuses FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_work_effort_statuses_select ON work_effort_statuses FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = work_effort_statuses.work_effort_id
                  AND we.tenant_id = work_effort_statuses.tenant_id
            )
        )
    );
CREATE POLICY rls_work_effort_statuses_insert ON work_effort_statuses FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                status_id IN ('WE_SCHEDULED', 'WE_IN_PROGRESS', 'WE_COMPLETED')
                AND EXISTS (
                    SELECT 1 FROM work_efforts we
                    WHERE we.work_effort_id = work_effort_statuses.work_effort_id
                      AND we.tenant_id = work_effort_statuses.tenant_id
                      AND we.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                )
            )
        )
    );
CREATE POLICY rls_work_effort_statuses_oem_update ON work_effort_statuses FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );
CREATE POLICY rls_work_effort_statuses_oem_delete ON work_effort_statuses FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE work_effort_good_standards ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_effort_good_standards FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_work_effort_good_standards_select ON work_effort_good_standards FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = work_effort_good_standards.work_effort_id
                  AND we.tenant_id = work_effort_good_standards.tenant_id
            )
        )
    );
CREATE POLICY rls_work_effort_good_standards_insert ON work_effort_good_standards FOR INSERT
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = work_effort_good_standards.work_effort_id
                  AND we.tenant_id = work_effort_good_standards.tenant_id
                  AND we.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_work_effort_good_standards_update ON work_effort_good_standards FOR UPDATE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = work_effort_good_standards.work_effort_id
                  AND we.tenant_id = work_effort_good_standards.tenant_id
                  AND we.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    )
    WITH CHECK (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM work_efforts we
                WHERE we.work_effort_id = work_effort_good_standards.work_effort_id
                  AND we.tenant_id = work_effort_good_standards.tenant_id
                  AND we.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
            )
        )
    );
CREATE POLICY rls_work_effort_good_standards_oem_delete ON work_effort_good_standards FOR DELETE
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- V5.3 / R34 Tier B tables (4 tables): agent_runs, integration_import_batches, integration_staging_rows, erp_sync_outbox
-- (All 4 tables are OEM-write-only under Section 8.8 unified guard.)
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_agent_runs_select ON agent_runs FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR (
                subject_entity_type = 'WARRANTY_CLAIM'
                AND EXISTS (
                    SELECT 1 FROM warranty_claims wc
                    WHERE wc.claim_id = agent_runs.subject_entity_id
                      AND wc.tenant_id = agent_runs.tenant_id
                      AND wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                )
            )
        )
    );

ALTER TABLE integration_import_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_import_batches FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_integration_import_batches_select ON integration_import_batches FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE integration_staging_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_staging_rows FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_integration_staging_rows_select ON integration_staging_rows FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

ALTER TABLE erp_sync_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE erp_sync_outbox FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_erp_sync_outbox_select ON erp_sync_outbox FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
    );

-- 8.7 Tier C (17 tables): Tenant-scoped SELECT on shared geo, catalog, category, feature, lot, FX & numbering reference tables (13 + 51 + 17 = 81/81 tenant tables)
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'geos', 'geo_assocs', 'geo_points',
        'warranty_policy_templates', 'products', 'product_categories', 'product_category_members',
        'product_features', 'product_feature_appls',
        'product_maints', 'good_identifications', 'product_contents',
        'product_assocs', 'standard_repair_times', 'lots', 'uom_conversions_dated', 'document_number_generators'
    ]
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
        EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
        EXECUTE format(
            'CREATE POLICY rls_%s_select ON %I FOR SELECT USING (tenant_id = current_setting(''app.tenant_id'', true)::uuid)',
            tbl, tbl
        );
    END LOOP;
END $$;

-- 8.7b Tier B: claim_assocs (external scoped party sees only links where it is party to claim_id_from; Tenant-internal write-only)
ALTER TABLE claim_assocs ENABLE ROW LEVEL SECURITY;
ALTER TABLE claim_assocs FORCE ROW LEVEL SECURITY;
CREATE POLICY rls_claim_assocs_select ON claim_assocs FOR SELECT
    USING (
        tenant_id = current_setting('app.tenant_id', true)::uuid
        AND (
            NULLIF(current_setting('app.scoped_party_id', true), '') IS NULL
            OR EXISTS (
                SELECT 1 FROM warranty_claims wc
                WHERE wc.claim_id = claim_assocs.claim_id_from
                  AND wc.tenant_id = claim_assocs.tenant_id
                  AND (
                      wc.servicing_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                      OR wc.claimant_party_id = NULLIF(current_setting('app.scoped_party_id', true), '')::uuid
                  )
            )
        )
    );

-- 8.8 Tenant-internal-write-only guard across all 54 tenant-authoritative tables (INSERT / UPDATE / DELETE require app.scoped_party_id IS NULL)
DO $$
DECLARE
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'parties', 'party_roles', 'party_relationships', 'user_logins', 'user_login_security_groups', 'party_identifications', 'claim_assocs',
        'contact_mechs', 'party_contact_mechs',
        'geos', 'geo_assocs', 'agreements', 'agreement_versions', 'agreement_terms', 'agreement_geographical_appls', 'agreement_product_appls', 'warranty_policy_templates',
        'annual_quotas', 'sales_transactions',
        'products', 'product_categories', 'product_category_members', 'product_features', 'product_feature_appls', 'product_prices', 'supplier_products', 'product_maints', 'good_identifications', 'product_contents', 'product_assocs', 'standard_repair_times',
        'facilities', 'facility_contact_mechs', 'facility_parties', 'facility_assocs', 'facility_locations', 'product_facilities', 'lots',
        'fixed_assets', 'fixed_asset_idents', 'fixed_asset_registrations', 'asset_warranty_coverages',
        'rule_evaluation_logs', 'cust_request_parties', 'claim_adjudication_overrides', 'return_items', 'shipment_receipts',
        'uom_conversions_dated', 'document_number_generators', 'settlement_documents',
        'agent_runs', 'integration_import_batches', 'integration_staging_rows', 'erp_sync_outbox'
    ]
    LOOP
        EXECUTE format(
            'CREATE POLICY rls_%s_oem_insert ON %I FOR INSERT WITH CHECK (
                tenant_id = current_setting(''app.tenant_id'', true)::uuid
                AND NULLIF(current_setting(''app.scoped_party_id'', true), '''') IS NULL
            )',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY rls_%s_oem_update ON %I FOR UPDATE USING (
                tenant_id = current_setting(''app.tenant_id'', true)::uuid
                AND NULLIF(current_setting(''app.scoped_party_id'', true), '''') IS NULL
            ) WITH CHECK (
                tenant_id = current_setting(''app.tenant_id'', true)::uuid
                AND NULLIF(current_setting(''app.scoped_party_id'', true), '''') IS NULL
            )',
            tbl, tbl
        );
        EXECUTE format(
            'CREATE POLICY rls_%s_oem_delete ON %I FOR DELETE USING (
                tenant_id = current_setting(''app.tenant_id'', true)::uuid
                AND NULLIF(current_setting(''app.scoped_party_id'', true), '''') IS NULL
            )',
            tbl, tbl
        );
    END LOOP;
END $$;

-- ============================================================================
-- 9. Append-Only Immutability Triggers (11 Ledger Tables)
-- ============================================================================
CREATE OR REPLACE FUNCTION prevent_ledger_mutation()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'Table % is append-only; DELETE is prohibited (use reversal record)', TG_TABLE_NAME;
    END IF;
    IF TG_TABLE_NAME = 'settlement_documents' THEN
        IF (OLD.tenant_id, OLD.doc_number, OLD.doc_type, OLD.party_id_from, OLD.party_id_to,
            OLD.source_type, OLD.source_ref_id, OLD.reversed_doc_id, OLD.source_amount,
            OLD.source_currency_uom, OLD.settlement_amount, OLD.settlement_currency_uom,
            OLD.fx_rate_snapshot, OLD.fx_conversion_id, OLD.rule_eval_log_id, OLD.issued_at)
           IS DISTINCT FROM
           (NEW.tenant_id, NEW.doc_number, NEW.doc_type, NEW.party_id_from, NEW.party_id_to,
            NEW.source_type, NEW.source_ref_id, NEW.reversed_doc_id, NEW.source_amount,
            NEW.source_currency_uom, NEW.settlement_amount, NEW.settlement_currency_uom,
            NEW.fx_rate_snapshot, NEW.fx_conversion_id, NEW.rule_eval_log_id, NEW.issued_at) THEN
            RAISE EXCEPTION 'Immutable financial fields on settlement_documents cannot be modified';
        END IF;
        RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Table % is append-only; UPDATE is prohibited (use reversal record)', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_sales_tx_immutable
    BEFORE UPDATE OR DELETE ON sales_transactions
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_rule_logs_immutable
    BEFORE UPDATE OR DELETE ON rule_evaluation_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_settlement_docs_immutable
    BEFORE UPDATE OR DELETE ON settlement_documents
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_claim_overrides_immutable
    BEFORE UPDATE OR DELETE ON claim_adjudication_overrides
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_inventory_item_details_immutable
    BEFORE UPDATE OR DELETE ON inventory_item_details
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_return_statuses_append_only
    BEFORE UPDATE OR DELETE ON return_statuses
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_cust_request_statuses_append_only
    BEFORE UPDATE OR DELETE ON cust_request_statuses
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_shipment_receipts_append_only
    BEFORE UPDATE OR DELETE ON shipment_receipts
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_inventory_item_variances_append_only
    BEFORE UPDATE OR DELETE ON inventory_item_variances
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_shipment_statuses_append_only
    BEFORE UPDATE OR DELETE ON shipment_statuses
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

CREATE TRIGGER trg_work_effort_statuses_append_only
    BEFORE UPDATE OR DELETE ON work_effort_statuses
    FOR EACH ROW EXECUTE FUNCTION prevent_ledger_mutation();

-- ============================================================================
-- 10. Dealer Claim Mutation Guard Trigger (V5.4 / R35 B2 + R36 P0-1 Hardening)
--     Prevents servicing dealers from rolling back REJECTED -> DRAFT/SUBMITTED,
--     altering original claim facts during APPEALED transition, mutating
--     claims in non-dealer statuses, or tampering with OEM adjudication fields.
-- ============================================================================
CREATE OR REPLACE FUNCTION guard_warranty_claim_dealer_mutation()
RETURNS TRIGGER AS $$
BEGIN
    IF NULLIF(current_setting('app.scoped_party_id', true), '') IS NOT NULL THEN
        IF OLD.status_id IN ('AUTO_REJECTED', 'REJECTED') THEN
            IF NEW.status_id <> 'APPEALED' THEN
                RAISE EXCEPTION 'Dealer may only transition % claim to APPEALED', OLD.status_id;
            END IF;
            -- DB defense-in-depth default cap (max 1); protocol-level coverage_clock.max_appeal_count
            -- is additionally enforced by the deterministic rule engine before appeal submission.
            IF NEW.appeal_count <> OLD.appeal_count + 1 OR NEW.appeal_count > 1 THEN
                RAISE EXCEPTION 'Dealer appeal_count must increment by 1 (max 1 appeal)';
            END IF;
            IF NEW.appealed_at IS NULL THEN
                RAISE EXCEPTION 'appealed_at timestamp is required when appealing a claim';
            END IF;
            -- R36 P0-1: Freeze original claim fact columns during APPEALED transition
            IF (OLD.fixed_asset_id, OLD.agreement_id, OLD.applied_version_id, OLD.applied_coverage_id,
                OLD.servicing_party_id, OLD.work_effort_id, OLD.failure_date, OLD.repair_completed_date,
                OLD.reported_meter_value, OLD.verified_meter_value, OLD.dtc_fault_code,
                OLD.total_claimed_amount, OLD.currency_uom_id)
               IS DISTINCT FROM
               (NEW.fixed_asset_id, NEW.agreement_id, NEW.applied_version_id, NEW.applied_coverage_id,
                NEW.servicing_party_id, NEW.work_effort_id, NEW.failure_date, NEW.repair_completed_date,
                NEW.reported_meter_value, NEW.verified_meter_value, NEW.dtc_fault_code,
                NEW.total_claimed_amount, NEW.currency_uom_id) THEN
                RAISE EXCEPTION 'Dealer cannot alter original claim facts during APPEALED transition';
            END IF;
        ELSIF OLD.status_id IN ('DRAFT', 'SUBMITTED') THEN
            IF NEW.status_id NOT IN ('DRAFT', 'SUBMITTED') THEN
                RAISE EXCEPTION 'Dealer cannot directly set status_id to % from %', NEW.status_id, OLD.status_id;
            END IF;
            IF NEW.appeal_count <> OLD.appeal_count THEN
                RAISE EXCEPTION 'Dealer cannot modify appeal_count outside appeal transition';
            END IF;
        ELSE
            -- R36 P0-1: Defense-in-depth guard against mutations in any other lifecycle status
            RAISE EXCEPTION 'Dealer cannot mutate warranty_claims in status %', OLD.status_id;
        END IF;

        IF (OLD.base_approved_amount, OLD.override_delta_amount, OLD.total_approved_amount,
            OLD.latest_eval_log_id, OLD.reviewed_by_user_login_id, OLD.review_comment,
            OLD.ai_extracted_summary, OLD.ai_ocr_min_confidence)
           IS DISTINCT FROM
           (NEW.base_approved_amount, NEW.override_delta_amount, NEW.total_approved_amount,
            NEW.latest_eval_log_id, NEW.reviewed_by_user_login_id, NEW.review_comment,
            NEW.ai_extracted_summary, NEW.ai_ocr_min_confidence) THEN
            RAISE EXCEPTION 'Dealer session cannot modify OEM-authoritative adjudication or financial fields on warranty_claims';
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_guard_warranty_claim_dealer_mutation
    BEFORE UPDATE ON warranty_claims
    FOR EACH ROW EXECUTE FUNCTION guard_warranty_claim_dealer_mutation();
