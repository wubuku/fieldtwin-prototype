-- ============================================================================
-- FieldTwin Flyway V9 (Wave 10): Canonical V6 Party / Geo / Facility / Product
-- 29 canonical tables aligned with docs/architecture/04*.sql (H2/PG16 compatible)
-- ============================================================================

CREATE TABLE parties (
    party_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    party_type_id VARCHAR(24) NOT NULL,
    party_class VARCHAR(32) NOT NULL,
    party_code VARCHAR(64) NOT NULL,
    display_name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255),
    first_name VARCHAR(128),
    last_name VARCHAR(128),
    erp_external_id VARCHAR(128),
    primary_geo_id VARCHAR(64),
    preferred_currency_uom VARCHAR(8) NOT NULL,
    email VARCHAR(255),
    extra_properties TEXT,
    status_id VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_parties_tenant ON parties(tenant_id, party_code);

CREATE TABLE party_roles (
    party_role_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64) NOT NULL,
    role_type_id VARCHAR(64) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    status_id VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_party_roles_tenant ON party_roles(tenant_id, party_id);

CREATE TABLE party_relationships (
    relationship_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    party_id_from VARCHAR(64) NOT NULL,
    party_id_to VARCHAR(64) NOT NULL,
    role_type_id_from VARCHAR(64) NOT NULL,
    role_type_id_to VARCHAR(64) NOT NULL,
    party_relationship_type_id VARCHAR(64) NOT NULL,
    is_subcontractor BOOLEAN NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    status_id VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_party_rel_tenant ON party_relationships(tenant_id);

CREATE TABLE contact_mechs (
    contact_mech_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    owner_party_id VARCHAR(64),
    contact_mech_type_id VARCHAR(32) NOT NULL,
    info_string VARCHAR(255),
    ask_for_name VARCHAR(128),
    address1 VARCHAR(255),
    address2 VARCHAR(255),
    city VARCHAR(128),
    state_province_geo_id VARCHAR(64),
    postal_code VARCHAR(32),
    country_geo_id VARCHAR(64),
    geo_point_id VARCHAR(64),
    country_code VARCHAR(8),
    area_code VARCHAR(16),
    contact_number VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_contact_mechs_tenant ON contact_mechs(tenant_id);

CREATE TABLE party_contact_mechs (
    party_contact_mech_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64) NOT NULL,
    contact_mech_id VARCHAR(64) NOT NULL,
    contact_mech_purpose_type_id VARCHAR(32) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    verified BOOLEAN NOT NULL,
    allow_solicitation BOOLEAN NOT NULL,
    comments VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_party_contact_mechs_tenant ON party_contact_mechs(tenant_id, party_id);

CREATE TABLE communication_events (
    communication_event_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    communication_event_type_id VARCHAR(32) NOT NULL,
    status_id VARCHAR(32) NOT NULL,
    party_id_from VARCHAR(64),
    party_id_to VARCHAR(64),
    subject VARCHAR(255),
    content TEXT,
    related_entity_type VARCHAR(64),
    related_entity_id VARCHAR(64),
    datetime_started TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    acknowledged_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_comm_events_tenant ON communication_events(tenant_id);

CREATE TABLE geos (
    geo_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    geo_type_id VARCHAR(32) NOT NULL,
    geo_name VARCHAR(255) NOT NULL,
    geo_code VARCHAR(64) NOT NULL,
    abbreviation VARCHAR(32),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE geo_assocs (
    geo_assoc_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    geo_id VARCHAR(64) NOT NULL,
    geo_id_to VARCHAR(64) NOT NULL,
    geo_assoc_type_id VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE geo_points (
    geo_point_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    geo_point_type_enum_id VARCHAR(32) NOT NULL,
    description VARCHAR(255),
    data_source_id VARCHAR(64),
    latitude NUMERIC(10, 6) NOT NULL,
    longitude NUMERIC(10, 6) NOT NULL,
    elevation NUMERIC(10, 2),
    elevation_uom_id VARCHAR(16),
    information TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX idx_geo_points_tenant ON geo_points(tenant_id);

CREATE TABLE facilities (
    facility_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    facility_code VARCHAR(64) NOT NULL,
    facility_type_id VARCHAR(32) NOT NULL,
    owner_party_id VARCHAR(64),
    facility_name VARCHAR(255) NOT NULL,
    geo_id VARCHAR(64),
    geo_point_id VARCHAR(64),
    status_id VARCHAR(32) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    primary_contact_mech_id VARCHAR(64)
);
CREATE INDEX idx_facilities_tenant ON facilities(tenant_id);

CREATE TABLE facility_assocs (
    facility_assoc_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    facility_id VARCHAR(64) NOT NULL,
    facility_id_to VARCHAR(64) NOT NULL,
    facility_assoc_type_id VARCHAR(32) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    sequence_num INTEGER,
    reason VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE facility_contact_mechs (
    facility_contact_mech_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    facility_id VARCHAR(64) NOT NULL,
    contact_mech_id VARCHAR(64) NOT NULL,
    contact_mech_purpose_type_id VARCHAR(32) NOT NULL,
    extension VARCHAR(16),
    from_date DATE NOT NULL,
    thru_date DATE,
    comments VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE facility_locations (
    facility_location_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    facility_id VARCHAR(64) NOT NULL,
    location_seq_id INTEGER NOT NULL,
    location_type_enum_id VARCHAR(32) NOT NULL,
    area_id VARCHAR(32),
    aisle_id VARCHAR(32),
    section_id VARCHAR(32),
    level_id VARCHAR(32),
    position_id VARCHAR(32),
    geo_point_id VARCHAR(64),
    active BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE facility_parties (
    facility_party_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    facility_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64) NOT NULL,
    role_type_id VARCHAR(64) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_categories (
    product_category_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_category_code VARCHAR(64) NOT NULL,
    product_category_type_id VARCHAR(32) NOT NULL,
    primary_parent_category_id VARCHAR(64),
    category_name VARCHAR(255) NOT NULL,
    description TEXT,
    show_in_select BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_category_members (
    product_category_member_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_category_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    sequence_num INTEGER,
    quantity NUMERIC(12, 2),
    comments VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_contents (
    product_content_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    data_resource_id VARCHAR(64) NOT NULL,
    product_content_type_id VARCHAR(32) NOT NULL,
    is_primary BOOLEAN NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_facilities (
    product_facility_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    facility_id VARCHAR(64) NOT NULL,
    minimum_stock NUMERIC(12, 2) NOT NULL,
    reorder_quantity NUMERIC(12, 2) NOT NULL,
    days_to_ship INTEGER,
    replenish_method_enum_id VARCHAR(32),
    last_inventory_count DATE,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_feature_appls (
    product_feature_appl_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    product_feature_id VARCHAR(64) NOT NULL,
    product_feature_appl_type_id VARCHAR(32) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    sequence_num INTEGER,
    amount NUMERIC(14, 2),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_features (
    product_feature_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_feature_code VARCHAR(64) NOT NULL,
    product_feature_type_id VARCHAR(32) NOT NULL,
    description VARCHAR(255),
    uom_id VARCHAR(32),
    number_specified NUMERIC(14, 2),
    id_code VARCHAR(64),
    abbrev VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_maints (
    product_maint_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    product_maint_seq_id INTEGER NOT NULL,
    product_maint_type_id VARCHAR(32) NOT NULL,
    maint_name VARCHAR(255) NOT NULL,
    interval_quantity NUMERIC(12, 2) NOT NULL,
    interval_uom_id VARCHAR(32),
    interval_meter_type_id VARCHAR(32),
    repeat_count INTEGER,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE product_prices (
    product_price_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    product_price_type_id VARCHAR(32) NOT NULL,
    product_price_purpose_id VARCHAR(32),
    currency_uom_id VARCHAR(8) NOT NULL,
    product_store_group_id VARCHAR(64),
    from_date DATE NOT NULL,
    thru_date DATE,
    price NUMERIC(14, 2) NOT NULL,
    term_uom_id VARCHAR(32),
    tax_in_price BOOLEAN NOT NULL,
    created_by_user_login_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE good_identifications (
    ident_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    good_identification_type_id VARCHAR(32) NOT NULL,
    id_value VARCHAR(128) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE supplier_products (
    supplier_product_seq_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    product_id VARCHAR(64) NOT NULL,
    party_id VARCHAR(64) NOT NULL,
    available_from_date DATE,
    available_thru_date DATE,
    supplier_pref_order_id VARCHAR(64),
    minimum_order_quantity NUMERIC(12, 2),
    quantity_uom_id VARCHAR(32),
    currency_uom_id VARCHAR(8),
    last_price NUMERIC(14, 2),
    shipping_price NUMERIC(14, 2),
    standard_lead_time_days INTEGER,
    supplier_product_id VARCHAR(64),
    supplier_product_name VARCHAR(255),
    can_drop_ship BOOLEAN NOT NULL
);

CREATE TABLE lots (
    lot_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    lot_code VARCHAR(64) NOT NULL,
    product_id VARCHAR(64),
    supplier_party_id VARCHAR(64),
    quantity NUMERIC(12, 2),
    creation_date DATE,
    expiration_date DATE,
    recall_status VARCHAR(32) NOT NULL,
    notes VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE document_number_generators (
    generator_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    generator_code VARCHAR(64) NOT NULL,
    prefix VARCHAR(32) NOT NULL,
    date_format VARCHAR(64),
    time_zone_id VARCHAR(64),
    sequence_length INTEGER NOT NULL,
    last_generated_date DATE,
    current_sequence INTEGER NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE uom_conversions_dated (
    conversion_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    uom_id VARCHAR(32) NOT NULL,
    uom_id_to VARCHAR(32) NOT NULL,
    from_date DATE NOT NULL,
    thru_date DATE,
    conversion_factor NUMERIC(14, 6) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE integration_import_batches (
    batch_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    source_system VARCHAR(64) NOT NULL,
    import_domain VARCHAR(64) NOT NULL,
    source_data_resource_id VARCHAR(64),
    status_id VARCHAR(32) NOT NULL,
    total_rows INTEGER NOT NULL,
    valid_rows INTEGER NOT NULL,
    error_rows INTEGER NOT NULL,
    idempotency_key VARCHAR(128),
    created_by_user_login_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE integration_staging_rows (
    staging_row_id VARCHAR(64) PRIMARY KEY,
    tenant_id VARCHAR(64) NOT NULL,
    batch_id VARCHAR(64) NOT NULL,
    row_number INTEGER NOT NULL,
    external_row_key VARCHAR(128),
    raw_payload_json TEXT,
    normalized_payload_json TEXT,
    validation_status VARCHAR(32) NOT NULL,
    error_messages_json TEXT,
    committed_entity_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);
